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
10. Press the center shutter to save the photo and open Ear Analysis. If you have no camera or permission is blocked, use **Gallery** to choose an existing image; it is resized and converted to JPEG before analysis.
11. On Ear Analysis, inspect the simulated markers and detected-characteristic rows. The annotations are illustrative and are not generated from the photo. Toggle a row or marker to change its verification state; reload the page to confirm the setting persists.
12. Select **Retake photo** (or the top-left Back button) to return to the camera and take or choose another image. Select **Confirm & View Meridian Map** to open the Phase 6 placeholder.
13. Use **Cancel** to return to the hub. Check that the device camera indicator turns off after canceling, capturing, or leaving the camera screen. Teeth, Palm, and Foot remain informational locked cards. **View Meridian Map** opens its placeholder, and **Review previous steps** returns to Known Diagnoses.
14. Return through the hub to check that symptom and diagnosis inputs persist. Reload the page to check browser storage persistence.

The controls are designed for touch. The screens may scroll vertically on shorter devices; actions remain near the bottom while scrolling.

## Try the offline shell

1. Load the app once while online and wait briefly for the service worker to install.
2. In Developer Tools, open the Network panel and select **Offline**.
3. Reload the page. The cached app shell and implemented screens should still load. Captured photos and verification choices are kept in this browser's localStorage, not in the service-worker cache. Turn Offline off when finished.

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

There are six screen routes but four user-facing progress milestones:

| Progress step | Screen route(s) |
| --- | --- |
| 1 — Intake | `#/intake` |
| 2 — Diagnoses | `#/diagnoses` |
| 3 — Scan and analysis | `#/hub`, `#/camera`, `#/analysis` |
| 4 — Results | `#/map` |

`js/app.js` bootstraps the app, routes with the URL hash, registers the service worker, and shows a placeholder for the Meridian Map. Screen rendering lives in `js/views/`. The intake and diagnoses views send changes to `js/store.js`; the hub reads the current aggregate summary and scan choices; and `view-analysis.js` renders simulated ear annotations and persists verification. `js/data/tcm-dictionary.js` provides illustrative symptom and diagnosis records. `js/data/ear-zones.js` defines the separate simulated ear-zone data. `js/services/tcm-engine.js` resolves normalized diagnosis labels and curated aliases and aggregates organ contributions independently of the DOM.

The central state uses the `qiflow.app-state.v1` localStorage key and includes:

- `symptoms`: free text, extracted terms, and selected frequency.
- `diagnoses`: records with `id`, canonical or custom `name`, `normalizedName`, `dictionaryId` (or `null`), `mappingStatus` (`mapped` or `unmapped`), and `mappedOrgans`.
- `earScan`: compressed JPEG `imageDataUrl`, capture `sourceType` (`camera` or `gallery`), ISO `capturedAt`, selected `facingMode`, and `verifiedZoneIds` for simulated ear findings.
- `mapSettings`: zoom, thresholds, and visible channels for Phase 6.
- `activeScreen` and `currentStep`: current hash route and its milestone.

The intake persists user-entered text immediately and derives term chips after a 180 ms debounce. Removing a chip updates the stored extracted-term list. Browser storage can be unavailable or full; in that case the store warns in the console and continues in memory.

### Diagnosis mapping and organ aggregation

The diagnosis dictionary contains curated records for Insomnia, Mild Hypertension, Chronic Fatigue, Gastritis, and Chronic Migraine, plus the Chronic Fatigue and Gastritis quick-add suggestions. Matching normalizes Unicode form, case, and whitespace, then checks the exact label and explicitly curated aliases; there is no fuzzy-scoring dependency or arbitrary substring fallback. Known entries are stored with canonical names. Unknown free text remains a custom record with `mappingStatus: "unmapped"` and an empty `mappedOrgans` array; it does not contribute invented organ links.

`aggregateOrganSummary(state)` in `tcm-engine.js` processes extracted symptom terms, mapped diagnoses, and verified ear-zone findings. It counts each distinct term, diagnosis, or verified zone contribution once per organ, and returns `totalOrganCount` plus sorted organ records containing `name`, total `count`, per-source counts (`symptom`, `diagnosis`, and `earScan`), and symptom `frequencies`. Frequency is metadata rather than a weighting factor; diagnosis and ear-scan entries do not have a symptom frequency. Unmapped custom diagnoses and unverified zones do not add organ contributions.

The hub reads this summary without adding persisted hub-specific state. `view-hub.js` formats the count and returned organ names as `N Organs (Name, ...)`, uses `1 Organ` for a single item, and shows `0 Organs (No mapped inputs yet)` when the list is empty. The engine’s descending contribution order is retained for display. The Ear action routes to `#/camera`; successful capture routes to the implemented `#/analysis` screen, and confirmation routes to the `#/map` placeholder.

### Camera and image capture pipeline

The Ear card’s user action opens `#/camera`, where `view-camera.js` requests video-only access with an ideal `environment` or `user` facing mode. The file input has no `capture` attribute, so it remains an existing-photo picker on mobile and desktop. Unsupported, insecure, denied, busy, or missing cameras show an accessible status/fallback card while keeping Gallery available.

`camera-service.js` owns the media stream and canvas/image conversion. Camera frames and selected images are normalized to JPEG with a maximum longest edge of 1280 pixels and quality 0.85. `store.js` saves the data URL with source and capture-time metadata. Browser storage failures leave the image available in memory for the current route and show a warning that reload may lose it. Successful capture and Gallery selection route to `#/analysis`.

The router stores the active view’s cleanup callback and calls it before rendering the next route. The camera view also stops all stream tracks on Cancel, route exit, page hide, and camera switch; switching stops the current stream before requesting the other facing mode. Camera access requires HTTPS or localhost.

### Ear analysis and verification

`ear-zones.js` is a static, DOM-independent PoC dataset for five illustrative findings (`CO10`, `CO12`, `CO15`, `CO4`, and `CO14`), including zone labels, example characteristics, organ mappings, and normalized marker positions. These are simulated annotations, not image-derived computer-vision results or medical findings. The view positions markers relative to the rendered photo while preserving its aspect ratio.

A newly captured or selected image initializes `earScan.verifiedZoneIds` with all five zone IDs to match the prototype mockup. `setEarZoneVerified()` validates IDs and persists toggle changes. The view exposes marker and row controls as keyboard-accessible `aria-pressed` buttons; either control updates the same stored verification. Unverified zones do not contribute to `aggregateOrganSummary()`. Analysis is milestone 3 of 4; Meridian Map is milestone 4.

## PWA and GitHub Pages deployment

1. Publish the project root through GitHub Pages (for a project site, the URL is typically `https://<username>.github.io/qiflow-poc/`).
2. Keep manifest, script, stylesheet, icon, and service-worker URLs relative to the project root. Do not hard-code `/qiflow-poc/`; that breaks custom-domain/root hosting.
3. Serve over HTTPS. The manifest requests standalone display and portrait orientation. `viewport-fit=cover`, safe-area CSS variables, a `100vh` fallback followed by `100dvh`, and in-flow/sticky actions support mobile browser chrome and device insets.
4. `sw.js` precaches the current same-origin app shell. Navigation is network-first with the cached `index.html` as an offline fallback; other same-origin GET assets are cache-first and added to the cache when fetched.
5. The current service-worker cache is `qiflow-shell-v7`. Its app shell includes `js/data/ear-zones.js` and `js/views/view-analysis.js` alongside the camera modules. When changing the precached shell, increment `CACHE_VERSION` in `sw.js` and include new modules/assets in `APP_SHELL`. Activation removes older caches with the `qiflow-shell-` prefix. Do not add user state or captured media to the service-worker cache.

## Extension points for Phases 2–6

- **Phase 2 — Diagnoses:** implemented in `js/views/view-diagnoses.js` and `js/services/tcm-engine.js`; curated matching, custom unmapped diagnoses, organ aggregation, duplicate prevention, and back-navigation persistence are available.
- **Phase 3 — Scan hub:** implemented in `js/views/view-hub.js`; displays the aggregate input summary and separates the available ear scan from static, locked future modalities.
- **Phase 4 — Ear camera:** implemented in `js/services/camera-service.js` and `js/views/view-camera.js`; supports live capture, gallery fallback, JPEG normalization, capture metadata, and explicit stream cleanup.
- **Phase 5 — Ear analysis:** implemented in `js/views/view-analysis.js` and `js/data/ear-zones.js`; displays simulated annotations, persists verification toggles, and contributes verified mappings to organ aggregation.
- **Phase 6 — Meridian map:** add `js/views/view-map.js`; connect verified input to the interactive SVG map and finalize the offline asset list.

Keep the domain matching logic separate from view rendering, keep routes and assets relative, and update the app-shell cache list when a new module or asset must be available offline.
