# Part 1 — Entry-Level Developer Guide

QiFlow PoC is a small mobile-first website prototype. It is a non-advisory demonstration: its keyword matches are illustrative and are not medical guidance or a diagnosis.

## Open and run the project

1. Open the `qiflow-poc` folder in Visual Studio Code.
2. Open a terminal in that folder.
3. Start a local web server:

   ```powershell
   python -m http.server 8000
   ```

   If `python` is not recognized, try `py -m http.server 8000`.
4. Open [http://localhost:8000](http://localhost:8000) in a browser. Keep the terminal open while testing.
5. To stop the server, focus the terminal and press `Ctrl+C`.

Do not open `index.html` directly as a file. The app uses JavaScript modules and a service worker, which need a web server. `localhost` is treated as a secure context for local development; camera features planned for a later phase will also need HTTPS when hosted.

## Test on a phone-sized screen

In Chrome or Edge:

1. Open the site and open Developer Tools (`F12`).
2. Turn on the device toolbar (`Ctrl+Shift+M`).
3. Try a viewport such as **375 × 812** or **390 × 844**.
4. Type a sentence containing words such as “lower back,” “dry eyes,” or “tired.” Matching terms appear after a short pause.
5. Remove a term with its `×` button, choose a frequency, and continue to Known Diagnoses.
6. On Step 2, type a diagnosis such as **Chronic Migraine** and press `Enter` or select **Add**. The card shows the curated organ mapping. Try **Chronic Fatigue** or **Gastritis** using the quick-add buttons, remove an entry with `×`, and try adding the same diagnosis twice to see duplicate prevention.
7. An unrecognized name is retained as **Unmapped (Custom)** and does not receive guessed organs. **Continue to Scan Options** and **Skip this step** both open the planned Scan Options placeholder; Skip preserves any diagnoses already added.
8. Use the back button to return to intake, then continue again to check that Step 1 text and Step 2 diagnoses persist. Reload the page to check browser storage persistence.

The controls are designed for touch. The screens may scroll vertically on shorter devices; actions remain near the bottom while scrolling.

## Try the offline shell

1. Load the app once while online and wait briefly for the service worker to install.
2. In Developer Tools, open the Network panel and select **Offline**.
3. Reload the page. The intake and diagnoses screens should still open. Turn Offline off when finished.

## Stored demo data

Symptoms and selections are saved in this browser's `localStorage` so the prototype can retain them between screens and reloads. This data is not encrypted or sent to a server. Avoid entering sensitive details, especially on a shared device. To clear it, open Developer Tools → **Application** → **Local Storage** → this site and delete the `qiflow.app-state.v1` entry, then reload.

---

# Part 2 — Advanced Developer & Architect Guide

## Scope and stack

- Static GitHub Pages site; no backend and no third-party runtime dependencies.
- Vanilla HTML, CSS, and ES modules.
- Relative `./` paths support both a custom root domain and a GitHub Pages project subpath.
- Phases 1 and 2 are implemented: symptom intake, diagnosis entry, and organ aggregation. Routes for Scan Options, Ear Scan, Ear Analysis, and Meridian Map remain placeholders.

## Project layout

```text
index.html
manifest.json
sw.js
css/
  tokens.css
  base.css
  components.css
  screens.css
js/
  app.js
  store.js
  data/
    tcm-dictionary.js
  services/
    tcm-engine.js
  views/
    view-intake.js
    view-diagnoses.js
assets/
  icons/
    icon-192.png
    icon-512.png
    icon-192.svg
    icon-512.svg
    logo-mark.svg
  svg/
    ear-guide.svg
    body-meridians.svg
```

The PNG and SVG app icons, logo mark, ear guide, and body map are placeholders. The PNG icons are 192×192 and 512×512 pixels; the ear guide SVG uses a 320×420 viewBox, and the body map SVG uses a 360×640 viewBox. The SVG source files include placeholder labels and dimensions. Replace these assets with reviewed artwork while preserving their paths, or update the manifest and references together.

## Screen and state flow

There are six screen routes but four user-facing progress milestones, as shown on the intake:

| Progress step | Screen route(s) |
| --- | --- |
| 1 — Intake | `#/intake` |
| 2 — Diagnoses | `#/diagnoses` |
| 3 — Scan | `#/hub`, `#/camera` |
| 4 — Results | `#/analysis`, `#/map` |

`js/app.js` bootstraps the app, routes with the URL hash, registers the service worker, and shows placeholders for routes not implemented yet. Screen rendering lives in `js/views/`. The intake view sends changes to `js/store.js`; `js/data/tcm-dictionary.js` provides illustrative symptom and diagnosis records. `js/services/tcm-engine.js` resolves normalized diagnosis labels and curated aliases and aggregates organ contributions independently of the DOM.

The central state uses the `qiflow.app-state.v1` localStorage key and includes:

- `symptoms`: free text, extracted terms, and selected frequency.
- `diagnoses`: records with `id`, canonical or custom `name`, `normalizedName`, `dictionaryId` (or `null`), `mappingStatus` (`mapped` or `unmapped`), and `mappedOrgans`.
- `earScan`: image data, camera mode, and verified zones for later scan screens.
- `mapSettings`: zoom, thresholds, and visible channels for Phase 6.
- `activeScreen` and `currentStep`: current hash route and its milestone.

The intake persists user-entered text immediately and derives term chips after a 180 ms debounce. Removing a chip updates the stored extracted-term list. Browser storage can be unavailable or full; in that case the store warns in the console and continues in memory.

### Diagnosis mapping and organ aggregation

The diagnosis dictionary contains curated records for Insomnia, Mild Hypertension, Chronic Fatigue, Gastritis, and Chronic Migraine, plus the Chronic Fatigue and Gastritis quick-add suggestions. Matching normalizes Unicode form, case, and whitespace, then checks the exact label and explicitly curated aliases; there is no fuzzy-scoring dependency or arbitrary substring fallback. Known entries are stored with canonical names. Unknown free text remains a custom record with `mappingStatus: "unmapped"` and an empty `mappedOrgans` array; it does not contribute invented organ links.

`aggregateOrganSummary(state)` in `tcm-engine.js` processes extracted symptom terms and mapped diagnoses. It counts each distinct term or diagnosis at most once per organ, and returns `totalOrganCount` plus sorted organ records containing `name`, total `count`, per-source counts (`symptom` and `diagnosis`), and symptom `frequencies`. Frequency is metadata rather than a weighting factor; diagnosis entries do not have a symptom frequency. Unmapped custom diagnoses do not add organ contributions.

## PWA and GitHub Pages deployment

1. Publish the project root through GitHub Pages (for a project site, the URL is typically `https://<username>.github.io/qiflow-poc/`).
2. Keep manifest, script, stylesheet, icon, and service-worker URLs relative to the project root. Do not hard-code `/qiflow-poc/`; that breaks custom-domain/root hosting.
3. Serve over HTTPS. The manifest requests standalone display and portrait orientation. `viewport-fit=cover`, safe-area CSS variables, a `100vh` fallback followed by `100dvh`, and in-flow/sticky actions support mobile browser chrome and device insets.
4. `sw.js` precaches the current same-origin app shell. Navigation is network-first with the cached `index.html` as an offline fallback; other same-origin GET assets are cache-first and added to the cache when fetched.
5. The current service-worker cache is `qiflow-shell-v4`. When changing the precached shell, increment `CACHE_VERSION` in `sw.js` and include new modules/assets in `APP_SHELL`. Activation removes older caches with the `qiflow-shell-` prefix. Do not add user state or captured media to the service-worker cache.

Camera capture in a future phase must request permission only in response to a user action, handle denial and upload fallback explicitly, and stop all media tracks when leaving the camera route.

## Extension points for Phases 2–6

- **Phase 2 — Diagnoses:** implemented in `js/views/view-diagnoses.js` and `js/services/tcm-engine.js`; curated matching, custom unmapped diagnoses, organ aggregation, duplicate prevention, and back-navigation persistence are available.
- **Phase 3 — Scan hub:** add `js/views/view-hub.js`; display the aggregate input summary and distinguish the available ear scan from future modalities.
- **Phase 4 — Ear camera:** add `js/services/camera-service.js` and `js/views/view-camera.js`; support live capture plus a gallery fallback, with explicit stream cleanup.
- **Phase 5 — Ear analysis:** add `js/views/view-analysis.js`; render user-verifiable annotations over the captured image.
- **Phase 6 — Meridian map:** add `js/views/view-map.js`; connect verified input to the interactive SVG map and finalize the offline asset list.

Keep the domain matching logic separate from view rendering, keep routes and assets relative, and update the app-shell cache list when a new module or asset must be available offline.
