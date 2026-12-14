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

Do not open `index.html` directly as a file. The app uses JavaScript modules and a service worker, which need a web server. `localhost` is treated as a secure context for local development; camera access on a hosted site requires HTTPS.

If the starting message remains on screen, check your connection and reload. The message cannot appear if the website itself returns an empty page.

## Test on a phone-sized screen

In Chrome or Edge:

1. Open the site and open Developer Tools (`F12`).
2. Turn on the device toolbar (`Ctrl+Shift+M`).
3. Try a viewport such as **375 × 812** or **390 × 844**.
4. Type a sentence containing words such as “lower back,” “dry eyes,” or “tired.” Matching terms appear after a short pause.
5. Remove a term with its `×` button, choose a frequency, and continue to Known Diagnoses.
6. On Step 2, type a diagnosis such as **Chronic Migraine** and press `Enter` or select **Add**. The card shows the curated organ mapping. Try **Chronic Fatigue** or **Gastritis** using the quick-add buttons, remove an entry with `×`, and try adding the same diagnosis twice to see duplicate prevention.
7. An unrecognized name is retained as **Unmapped (Custom)** and does not receive guessed organs. **Continue to Scan Options** and **Skip this step** both open the Scan Options hub; Skip preserves any diagnoses already added.
8. On Step 3, check **Mapped from your inputs**. It combines mapped symptoms and diagnoses; when nothing maps yet, it shows **0 Organs (No mapped inputs yet)**. After confirming ear characteristics, the hub summary also includes verified ear-zone mappings.
9. From the hub, select **Start camera** on Ear. Allow camera access when prompted, then align an ear inside the on-screen guide. Use **Camera Swap** to switch between rear/front cameras when available.
10. Press the center shutter to save the photo and open Ear Analysis. If you have no camera or permission is blocked, use **Gallery** to choose an existing image, or **Use sample photo** to load the bundled test image. Both are normalized to JPEG before analysis. The camera asks the browser for a best-effort portrait lock; if that is unavailable, keep the device upright. The guide stays vertical and the control dock remains at the bottom.
11. On Ear Analysis, the photo fills a **612:800 portrait frame** and the reflexology zone SVG overlays it directly from `assets/svg/ear-auricular-reflexology-zones-svg.svg`. The photo covers the frame edge to edge, so a square image is cropped at the sides. Five different regions are selected at random for each new camera, Gallery, or sample image. Their title callouts stay visible even when unchecked; hover over another map region to reveal its title. Use the region picker and **Add to highlights**, or tap an unselected map region, to add it as unverified. Toggle its list row to verify it. Reload to confirm the selection and verification persist; loading another image creates a new random selection.
12. Select **Retake photo** (or the top-left Back button) to return to the camera and take or choose another image. Select **Confirm & View Meridian Map** to open the Phase 6 placeholder.
13. Use **Cancel** to return to the hub. Check that the device camera indicator turns off after canceling, capturing, or leaving the camera screen. Teeth, Palm, and Foot remain informational locked cards. **View Meridian Map** opens its placeholder, and **Review previous steps** returns to Known Diagnoses.
14. Return through the hub to check that symptom and diagnosis inputs persist. Reload the page to check browser storage persistence.

The controls are designed for touch. The screens may scroll vertically on shorter devices; actions remain near the bottom while scrolling.

## Try the offline shell

1. Load the app while online, wait briefly for the service worker to install, and reload once online so the worker controls the page.
2. In Developer Tools, open the Network panel and select **Offline**.
3. Reload the page. The cached app shell and implemented screens should still load. Captured photos and verification choices are kept in this browser's localStorage, not in the service-worker cache. Turn Offline off when finished.

### Refresh an outdated overlay

Reconnect to the internet and reload the app to check for an update. A new version waits until all open QiFlow tabs and installed app windows are closed; then reopen the app online. This helps keep an open screen from mixing files from different versions.

If the old overlay remains, first check that the online site and the SVG file load correctly. As a last resort in Chrome or Edge, open Developer Tools → **Application** → **Service Workers**, select **Unregister** for this site, and under **Cache Storage** delete only caches named `qiflow-shell-*`. This removes the offline copy, so do not do it while the online site is returning empty or broken files. Reload the page online. Do not clear Local Storage if you want to keep saved photos and selections.

## Stored demo data

Symptoms, selections, and a compressed ear photo are saved in this browser's `localStorage` so the prototype can retain them between screens and reloads. This data is not encrypted or sent to a server. Avoid entering sensitive details or using personal photos on a shared device. If the browser refuses to save a photo because storage is full, the app warns that the photo is only available for the current session. To clear saved data, open Developer Tools → **Application** → **Local Storage** → this site and delete the `qiflow.app-state.v1` entry, then reload.

---

# Part 2 — Advanced Developer & Architect Guide

## Scope and stack

- Static GitHub Pages site; no backend and no third-party runtime dependencies.
- Vanilla HTML, CSS, and ES modules.
- Relative `./` paths support both a custom root domain and a GitHub Pages project subpath.
- Phases 1–5 are implemented: symptom intake, diagnosis entry and organ aggregation, the body-part scan hub, guided ear capture with gallery fallback, and simulated ear analysis with verification. Meridian Map remains a placeholder.

## Project layout

```text
index.html
manifest.json
sw.js
sw.test.cjs
css/
  tokens.css
  base.css
  components.css
  screens.css
js/
  app.js
  store.js
  data/
    ear-zones.js
    ear-zones-index.json
    tcm-dictionary.js
  services/
    camera-service.js
    tcm-engine.js
  views/
    view-intake.js
    view-diagnoses.js
    view-hub.js
    view-camera.js
    view-analysis.js
assets/
  ear-meridians-map.jpg
  ear-meridians-zones-map.jpg
  ear-photo-placeholder-istockphoto-353x457.jpg
  icons/
    icon-192.png
    icon-512.png
    icon-192.svg
    icon-512.svg
    logo-mark.svg
  svg/
    ear-guide.svg
    body-meridians.svg
    ear-auricular-reflexology-zones-svg.svg
    ear-medium-light-skin-tone-svgrepo-com.svg
    human-teeth-svgrepo-com.svg
    hand-svgrepo-com.svg
    human-foot-svgrepo-com.svg
```

The PNG and SVG app icons, logo mark, ear guide, and body map are placeholders. The PNG icons are 192×192 and 512×512 pixels; the ear guide SVG uses a 320×420 viewBox, and the body map SVG uses a 360×640 viewBox. The SVG source files include placeholder labels and dimensions. Replace these assets with reviewed artwork while preserving their paths, or update the manifest and references together.

The supplied Ear/Teeth/Palm/Foot SVGs are used on the Scan Hub. The sample ear JPEG is used only by the explicit camera-screen **Use sample photo** test action. The 66-region reflexology SVG is loaded by Ear Analysis; the two `ear-meridians-*.jpg` overview files remain available but are not currently used by the app shell.

## Screen and state flow

There are six screen routes but four user-facing progress milestones:

| Progress step | Screen route(s) |
| --- | --- |
| 1 — Intake | `#/intake` |
| 2 — Diagnoses | `#/diagnoses` |
| 3 — Scan and analysis | `#/hub`, `#/camera`, `#/analysis` |
| 4 — Results | `#/map` |

`js/app.js` bootstraps the app, routes with the URL hash, registers the service worker, and shows a placeholder for the Meridian Map. Screen rendering lives in `js/views/`. The intake and diagnoses views send changes to `js/store.js`; the hub reads the current aggregate summary and scan choices; and `view-analysis.js` renders simulated ear annotations and persists verification. `js/data/tcm-dictionary.js` provides illustrative symptom and diagnosis records. `js/data/ear-zones.js` defines the separate simulated ear-zone data. `js/services/tcm-engine.js` resolves normalized diagnosis labels and curated aliases and aggregates organ contributions independently of the DOM.

The app validates `ear-zones-index.json` against the known SVG IDs during startup. The index supplies canonical point titles and explicit organ mappings; entries without an established mapping have an empty `organs` list.

The central state uses the `qiflow.app-state.v1` localStorage key and includes:

- `symptoms`: free text, extracted terms, and selected frequency.
- `diagnoses`: records with `id`, canonical or custom `name`, `normalizedName`, `dictionaryId` (or `null`), `mappingStatus` (`mapped` or `unmapped`), and `mappedOrgans`.
- `earScan`: compressed JPEG `imageDataUrl`, capture `sourceType` (`camera`, `gallery`, or `sample`), ISO `capturedAt`, selected `facingMode`, five random initial `selectedZoneIds` plus any manually added regions, and the verified subset in `verifiedZoneIds`.
- `mapSettings`: zoom, thresholds, and visible channels for Phase 6.
- `activeScreen` and `currentStep`: current hash route and its milestone.

The intake persists user-entered text immediately and derives term chips after a 180 ms debounce. Removing a chip updates the stored extracted-term list. Browser storage can be unavailable or full; in that case the store warns in the console and continues in memory.

### Diagnosis mapping and organ aggregation

The diagnosis dictionary contains curated records for Insomnia, Mild Hypertension, Chronic Fatigue, Gastritis, and Chronic Migraine, plus the Chronic Fatigue and Gastritis quick-add suggestions. Matching normalizes Unicode form, case, and whitespace, then checks the exact label and explicitly curated aliases; there is no fuzzy-scoring dependency or arbitrary substring fallback. Known entries are stored with canonical names. Unknown free text remains a custom record with `mappingStatus: "unmapped"` and an empty `mappedOrgans` array; it does not contribute invented organ links.

`aggregateOrganSummary(state)` in `tcm-engine.js` processes extracted symptom terms, mapped diagnoses, and verified ear-zone findings. It counts each distinct term, diagnosis, or verified mapped zone contribution once per organ, and returns `totalOrganCount` plus sorted organ records containing `name`, total `count`, per-source counts (`symptom`, `diagnosis`, and `earScan`), and symptom `frequencies`. Frequency is metadata rather than a weighting factor; diagnosis and ear-scan entries do not have a symptom frequency. Organ mappings are loaded from `ear-zones-index.json`; unmapped custom diagnoses, visual-only zones, and unverified zones do not add organ contributions.

The hub reads this summary without adding persisted hub-specific state. `view-hub.js` formats the count and returned organ names as `N Organs (Name, ...)`, uses `1 Organ` for a single item, and shows `0 Organs (No mapped inputs yet)` when the list is empty. The engine’s descending contribution order is retained for display. The Ear action routes to `#/camera`; successful capture routes to the implemented `#/analysis` screen, and confirmation routes to the `#/map` placeholder.

### Camera and image capture pipeline

The Ear card’s user action opens `#/camera`, where `view-camera.js` requests video-only access with an ideal `environment` or `user` facing mode. The file input has no `capture` attribute, so it remains an existing-photo picker on mobile and desktop. Unsupported, insecure, denied, busy, or missing cameras show an accessible status/fallback card while keeping Gallery available.

`camera-service.js` owns the media stream and canvas/image conversion. Camera frames and selected images are normalized to JPEG with a maximum longest edge of 1280 pixels and quality 0.85. The camera view requests a best-effort portrait orientation lock when the browser supports it; it never CSS-rotates the preview or captured frame. The guide stays upright, the dock is bottom-anchored, and landscape styles preserve those rules if the browser cannot lock orientation. The **Use sample photo** action fetches the bundled test JPEG and uses the same normalization/capture pipeline while recording `sourceType: "sample"`. `store.js` saves the image data URL with source and capture-time metadata. Browser storage failures leave the image available in memory for the current route and show a warning that reload may lose it. Successful capture, Gallery selection, and sample loading route to `#/analysis`.

The router stores the active view’s cleanup callback and calls it before rendering the next route. The camera view also stops all stream tracks on Cancel, route exit, page hide, and camera switch; switching stops the current stream before requesting the other facing mode. Camera access requires HTTPS or localhost.

### Ear analysis and verification

`ear-zones.js` owns the stable 66 SVG IDs and selects five distinct initial regions per new capture. At startup it loads `ear-zones-index.json`, validates every ID, and exposes the point names and explicit organ mappings to the view and aggregation engine. All five random selections start verified. `earScan.selectedZoneIds` persists those five plus any manually added regions; `earScan.verifiedZoneIds` persists only verified selected IDs. A manual addition starts unverified. Toggling a callout changes verification without changing selection. Older saved scans without IDs are migrated once and persisted when browser storage permits.

`view-analysis.js` fetches `assets/svg/ear-auricular-reflexology-zones-svg.svg` directly, parses it, removes its embedded style block, and overlays its current 600×940 viewBox on the photo stage while preserving the SVG's proportions. The SVG is the source of the path geometry and viewBox; `ear-zones-index.json` must agree with its zone IDs and names. `#analysis-photo-stage` uses `aspect-ratio: 612 / 800`; `#analysis-photo` fills it with `width: 100%`, `height: 100%`, and `object-fit: cover`, so a square source is cropped at its sides to eliminate gaps. The overlay's five selected point-title callouts are positioned within the stage and remain visible when unchecked; their checkmarks appear inside each title callout. Hovering a map region reveals its title. A map tap or the accessible region picker can add another zone to the highlights list, initially unverified; the list's `aria-pressed` buttons are the verification controls and have keyboard-focus highlighting. The SVG/photo alignment is illustrative, not anatomical. Only verified selections with explicit organ mappings contribute to `aggregateOrganSummary()`. Analysis is milestone 3 of 4; Meridian Map is milestone 4.

## PWA and GitHub Pages deployment

1. Publish the project root through GitHub Pages (for a project site, the URL is typically `https://<username>.github.io/qiflow-poc/`).
2. Keep manifest, script, stylesheet, icon, and service-worker URLs relative to the project root. Do not hard-code `/qiflow-poc/`; that breaks custom-domain/root hosting.
3. Serve over HTTPS. The manifest requests standalone display and portrait orientation. `viewport-fit=cover`, safe-area CSS variables, a `100vh` fallback followed by `100dvh`, and in-flow/sticky actions support mobile browser chrome and device insets.
4. `sw.js` validates all precache responses before installing: it requires HTTP 200, an expected content type, a nonempty body, valid JSON where applicable, and basic HTML/SVG structure. Failed installation leaves the existing worker in place. These checks do not prove JavaScript syntax, image integrity, or that a nonempty response belongs to the intended release.
5. The current cache is `qiflow-shell-v11`. App-shell requests use validated entries from that version only; other requests are not cached by the worker. Navigation tries the network but uses the cached `index.html` if the response fails validation or differs from the active shell, reducing the risk of mixed shell versions. A missing or invalid active cache entry is an explicit failure, not a network fallback to an unverified version.
6. Installation requests fresh shell resources rather than reusing the HTTP cache. A new worker waits until existing controlled pages close; it does not force activation or claim open clients. Activation removes older `qiflow-shell-*` caches. When changing a precached resource, increment `CACHE_VERSION` in `sw.js` and include new modules/assets in `APP_SHELL`. The shell includes the ear-zone index JSON, analysis modules, hub SVGs, the reflexology map, and the bundled sample JPEG. Do not add user state or user-captured media to it.
7. An empty initial HTML response cannot show the startup message, and an empty or missing `sw.js` prevents this worker's protections from running. Fix the hosting response rather than relying on a version bump or cache deletion. The recovery steps in Part 1 preserve localStorage.

Run the focused service-worker tests with `node --test sw.test.cjs` (Node.js is needed only for these tests, not to run the app).

## Extension points for Phases 2–6

- **Phase 2 — Diagnoses:** implemented in `js/views/view-diagnoses.js` and `js/services/tcm-engine.js`; curated matching, custom unmapped diagnoses, organ aggregation, duplicate prevention, and back-navigation persistence are available.
- **Phase 3 — Scan hub:** implemented in `js/views/view-hub.js`; displays the aggregate input summary and separates the available ear scan from static, locked future modalities.
- **Phase 4 — Ear camera:** implemented in `js/services/camera-service.js` and `js/views/view-camera.js`; supports live capture, gallery fallback, JPEG normalization, capture metadata, and explicit stream cleanup.
- **Phase 5 — Ear analysis:** implemented in `js/views/view-analysis.js`, `js/data/ear-zones.js`, and `js/data/ear-zones-index.json`; overlays the zone map on the 612/800 full-bleed photo stage, supports verification and manual region additions, and contributes verified mapped zones to organ aggregation.
- **Phase 6 — Meridian map:** add `js/views/view-map.js`; connect verified input to the interactive SVG map and finalize the offline asset list.

Keep the domain matching logic separate from view rendering, keep routes and assets relative, and update the app-shell cache list when a new module or asset must be available offline.

### Future ear recognition and image processing

The PoC does not add ML-specific state or runtime dependencies. Future automatic ear recognition can provide optional bounding-box, landmark, or zone-alignment metadata through a separate detection service; the analysis view should consume normalized geometry without depending on a particular model. `camera-service.js` currently normalizes images to JPEG with a maximum longest edge of 1280 pixels and quality 0.85. A later phase can introduce a versioned target-size/crop policy before storage or detection, keeping normalization in the camera service and recognition metadata separate from the current `earScan` capture and verification fields.
