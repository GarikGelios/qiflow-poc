const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const scope = "https://example.test/qiflow-poc/";
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

function createWorker() {
  const handlers = new Map();
  const stores = new Map();
  const calls = { skipWaiting: 0, claim: 0 };
  const caches = {
    async open(name) {
      if (!stores.has(name)) {
        const entries = new Map();
        stores.set(name, {
          entries,
          async match(request) {
            const response = entries.get(typeof request === "string" ? request : request.url);
            return response && response.clone();
          },
          async put(request, response) {
            entries.set(typeof request === "string" ? request : request.url, response.clone());
          }
        });
      }
      return stores.get(name);
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name) {
      return stores.delete(name);
    }
  };
  let fetchResponse = async (request) => {
    const url = new URL(request.url);
    const relative = url.pathname.slice(new URL(scope).pathname.length) || "index.html";
    const filename = path.join(__dirname, ...relative.split("/"));
    return new Response(fs.readFileSync(filename), {
      headers: { "content-type": types[path.extname(filename)] }
    });
  };
  const self = {
    registration: { scope },
    location: new URL(scope),
    clients: { claim() { calls.claim += 1; } },
    skipWaiting() { calls.skipWaiting += 1; },
    addEventListener(name, handler) { handlers.set(name, handler); }
  };
  const context = vm.createContext({
    self, caches, Request, Response, URL, TextDecoder,
    fetch: (request) => fetchResponse(request),
    console: { warn() {}, error() {} }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "sw.js"), "utf8"), context);

  return {
    caches,
    calls,
    setFetch(fn) { fetchResponse = fn; },
    async lifecycle(name) {
      let promise;
      handlers.get(name)({ waitUntil(value) { promise = value; } });
      assert.ok(promise, `${name} must extend the event lifetime`);
      return promise;
    },
    dispatchFetch(url, options = {}) {
      let promise;
      handlers.get("fetch")({
        request: { url, method: "GET", mode: "cors", ...options },
        respondWith(value) { promise = value; }
      });
      return promise;
    }
  };
}

test("installs all shell assets and waits before replacing existing clients", async () => {
  const worker = createWorker();
  await worker.caches.open("qiflow-shell-v10");
  await worker.caches.open("unrelated-cache");

  await worker.lifecycle("install");
  assert.equal((await worker.caches.open("qiflow-shell-v11")).entries.size, 32);
  assert.ok((await worker.caches.keys()).includes("qiflow-shell-v10"));
  assert.deepEqual(worker.calls, { skipWaiting: 0, claim: 0 });

  await worker.lifecycle("activate");
  assert.deepEqual(await worker.caches.keys(), ["unrelated-cache", "qiflow-shell-v11"]);
});

test("invalid install responses do not replace the previous cache", async (t) => {
  const cases = [
    ["empty JavaScript", "js/app.js", "", "application/javascript", 200],
    ["wrong JavaScript type", "js/app.js", "<html></html>", "text/html", 200],
    ["invalid JSON", "js/data/ear-zones-index.json", "{", "application/json", 200],
    ["invalid SVG", "assets/svg/ear-guide.svg", "<svg>", "image/svg+xml", 200],
    ["missing HTML", "index.html", "missing", "text/html", 404]
  ];

  for (const [label, target, body, contentType, status] of cases) {
    await t.test(label, async () => {
      const worker = createWorker();
      await worker.caches.open("qiflow-shell-v10");
      worker.setFetch(async (request) => {
        const relative = new URL(request.url).pathname.slice(new URL(scope).pathname.length);
        if (relative === target) {
          return new Response(body, { status, headers: { "content-type": contentType } });
        }
        const filename = path.join(__dirname, ...(relative || "index.html").split("/"));
        return new Response(fs.readFileSync(filename), {
          headers: { "content-type": types[path.extname(filename)] }
        });
      });
      await assert.rejects(worker.lifecycle("install"));
      assert.deepEqual(await worker.caches.keys(), ["qiflow-shell-v10"]);
      assert.deepEqual(worker.calls, { skipWaiting: 0, claim: 0 });
    });
  }
});

test("navigation falls back to the validated active shell for offline, empty or changed responses", async () => {
  const worker = createWorker();
  await worker.lifecycle("install");
  const cache = await worker.caches.open("qiflow-shell-v11");
  const expected = await (await cache.match(`${scope}index.html`)).text();
  const navigation = () => worker.dispatchFetch(scope, { mode: "navigate" });

  for (const fetchResponse of [
    async () => { throw new TypeError("offline"); },
    async () => new Response("", { headers: { "content-type": "text/html" } }),
    async () => new Response("<html>new version</html>", { headers: { "content-type": "text/html" } }),
    async () => new Response("error", { status: 503, headers: { "content-type": "text/html" } })
  ]) {
    worker.setFetch(fetchResponse);
    assert.equal(await (await navigation()).text(), expected);
  }

  worker.setFetch(async () => new Response(expected, {
    headers: { "content-type": "text/html", "x-test-network": "yes" }
  }));
  assert.equal((await navigation()).headers.get("x-test-network"), "yes");
});

test("shell requests use only valid active-version entries and ignore unrelated requests", async () => {
  const worker = createWorker();
  await worker.lifecycle("install");
  const cache = await worker.caches.open("qiflow-shell-v11");
  const url = `${scope}js/app.js`;
  worker.setFetch(async () => { throw new Error("unexpected network request"); });
  assert.ok((await (await worker.dispatchFetch(url)).text()).length > 0);

  await cache.put(url, new Response("", { headers: { "content-type": "application/javascript" } }));
  await assert.rejects(worker.dispatchFetch(url), /Empty app-shell response/);
  cache.entries.delete(url);
  await assert.rejects(worker.dispatchFetch(url), /missing from qiflow-shell-v11/);
  assert.equal(worker.dispatchFetch(`${scope}user-photo.jpg`), undefined);
  assert.equal(worker.dispatchFetch(url, { method: "POST" }), undefined);
  assert.equal(worker.dispatchFetch("https://another.test/script.js"), undefined);
});
