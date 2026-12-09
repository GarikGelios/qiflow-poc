# QiFlow PoC — Mobile PWA Architecture & Iterative Development Plan

**Target Platform:** Mobile-First Progressive Web App (GitHub Pages / HTTPS)  
**Stack:** Vanilla HTML5, CSS3 (`100dvh`, CSS Custom Properties, Glassmorphism), Vanilla JS (ES6 Modules)  
**Developer Tooling:** VS Code + GitHub Copilot  
**Design System:** Cream (`#F5F3EC`), Deep Forest Sage (`#1B4D3E`), Muted Sage (`#8FA89B`), Warm Amber (`#E08E55`), Non-Advisory Self-Analysis Flow

---

## 1. System Architecture Schema

Because **QiFlow PoC** is hosted statically on GitHub Pages with zero backend servers, all state persistence, NLP keyword matching, camera stream handling, image frame capture, and meridian graph calculations execute entirely client-side inside the mobile browser's secure HTTPS context.

### High-Level Client-Side Architecture

```text
+-----------------------------------------------------------------------------------+
|                        MOBILE BROWSER (HTTPS / GitHub Pages)                      |
|                                                                                   |
|  +---------------------------+      +------------------------------------------+  |
|  |   Service Worker (sw.js)  |      |        Web App Manifest (manifest.json)   |  |
|  |  - App Shell Cache        |      |  - display: standalone                   |  |
|  |  - Offline Static Assets  |      |  - theme_color: #F5F3EC                  |  |
|  +-------------+-------------+      +--------------------+---------------------+  |
|                |                                         |                        |
|                v                                         v                        |
|  +-----------------------------------------------------------------------------+  |
|  |                       APP ENTRY & HASH ROUTER (app.js)                      |  |
|  |   Routes: #/intake -> #/diagnoses -> #/hub -> #/camera -> #/analysis -> #/map |
|  +--------------------------------------+--------------------------------------+  |
|                                         |                                         |
|         +-------------------------------+-------------------------------+         |
|         |                               |                               |         |
|         v                               v                               v         |
|  +--------------------+      +--------------------+      +---------------------+  |
|  |   UI VIEW LAYER    |      |   CENTRAL STORE    |      |   HARDWARE & MEDIA  |  |
|  |  (ES6 View Modules)|<---->|    (store.js)      |      |     (camera.js)     |  |
|  |                    |      |                    |      |                     |  |
|  | - view-intake.js   |      | - Reactive Pub/Sub |      | - getUserMedia()    |  |
|  | - view-diagnoses.js|      | - sessionStorage / |      | - facingMode toggle |  |
|  | - view-hub.js      |      |   localStorage sync|      | - <canvas> frame    |  |
|  | - view-camera.js   |      | - Captured Blob/   |      |   snapshot to       |  |
|  | - view-analysis.js |      |   DataURL (Memory) |      |   DataURL           |  |
|  | - view-map.js      |      |                    |      | - <input type=file> |  |
|  +---------+----------+      +---------+----------+      +----------+----------+  |
|            |                           |                            |             |
|            +---------------------------+----------------------------+             |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                  DOMAIN ENGINE & DICTIONARIES (tcm-engine.js)               |  |
|  |  - Symptom Keyword -> Organ Mapper (NLP Dictionary Lookup)                  |  |
|  |  - Known Diagnosis -> Organ Mapper                                          |  |
|  |  - Auricular Zone Coordinates (CO10, CO12, CO15, CO4, CO14) -> Organ Map    |  |
|  |  - Meridian Channel Aggregator & Dual-Axis Priority Filter (KI, LV, HT...)  |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

### Data & Camera Pipeline Flow

```mermaid
flowchart TD
    A[Screen 1: Symptom Intake] -->|Free Text + Frequency| B(tcm-engine: Keyword Extractor)
    B -->|Mapped Organs + Freq Weight| S[(store.js: AppState)]
    
    C[Screen 2: Known Diagnoses] -->|Selected Chips / Input| D(tcm-engine: Diagnosis Mapper)
    D -->|Mapped Organs| S
    
    S -->|Aggregated Organ Count| E[Screen 3: Body-Part Scan Hub]
    E -->|Select Active 'Ear' Card| F{Media Capture Mode}
    
    F -->|Live Stream| G[navigator.mediaDevices.getUserMedia]
    F -->|Fallback Upload| H[HTMLInputElement type='file']
    
    G -->|Video Frame| I[Offscreen HTMLCanvasElement]
    H -->|FileReader API| I
    I -->|Compressed JPEG DataURL| S
    
    S -->|Photo + Overlay Coordinates| J[Screen 5: Ear Characteristic Verification]
    J -->|User Toggles Verified Zones| S
    
    S -->|Final Organ Weights & Channels| K[Screen 6: Body Meridian Map]
    K -->|Zoom / Toggle Channel Visibility| L[Interactive SVG Silhouette]
```

### State Schema (`store.js`)
```javascript
export const initialState = {
  currentStep: 1,
  symptoms: {
    rawText: "",
    extractedTerms: [], // e.g., [{ id: 't1', label: 'Lower Back Pain', organs: ['Kidney', 'Back'] }]
    frequency: "Daily"  // 'First time' | 'Daily' | 'Weekly' | 'Monthly' | 'Annually'
  },
  diagnoses: [
    // e.g., { id: 'd1', name: 'Insomnia', mappedOrgans: ['Heart', 'Kidney'] }
  ],
  earScan: {
    imageDataUrl: null, // Base64 DataURL from Canvas capture or Gallery upload
    facingMode: "environment",
    detectedZones: [
      { code: "CO10", anatomy: "Cymba Conchae", trait: "Vascular mark", organ: "Kidney", x: 48, y: 34, verified: true },
      { code: "CO12", anatomy: "Posterior Concha", trait: "Texture shift", organ: "Liver", x: 35, y: 43, verified: true },
      { code: "CO15", anatomy: "Cavum Conchae", trait: "Mild erythema", organ: "Heart", x: 52, y: 52, verified: true },
      { code: "CO4",  anatomy: "Helix Crus", trait: "Spot", organ: "Spine", x: 39, y: 60, verified: true },
      { code: "CO14", anatomy: "Lower Concha", trait: "Tone shift", organ: "Lung", x: 53, y: 67, verified: false }
    ]
  },
  mapSettings: {
    zoomLevel: 1.0,
    minOrgansThreshold: 1,
    minFrequencyThreshold: 1,
    visibleChannels: ["KI", "LV"] // Channel IDs toggled active on the body map
  }
};
```

---

## 2. GitHub Pages Folder Structure

All paths use relative URLs (`./`) so the application works identically whether hosted at a root custom domain or a GitHub Pages subpath (`https://<username>.github.io/qiflow-poc/`).

```text
qiflow-poc/
├── index.html                  # Single-page entry shell with safe-area viewport & mount root
├── manifest.json               # PWA metadata (standalone mode, icons, theme colors)
├── sw.js                       # Service Worker for offline shell caching
├── README.md                   # Setup, local HTTPS testing instructions & PoC scope
│
├── assets/
│   ├── icons/
│   │   ├── icon-192.png        # PWA home screen icon (192x192)
│   │   ├── icon-512.png        # PWA splash icon (512x512)
│   │   └── logo-mark.svg       # QiFlow Yin-Yang leaf emblem
│   └── svg/
│       ├── ear-guide.svg       # Dashed auricular contour + corner framing brackets
│       └── body-meridians.svg  # 3/4 front-and-side anatomical silhouette + KI/LV/HT paths
│
├── css/
│   ├── tokens.css              # Color palette, typography scale, spacing, safe-area vars
│   ├── base.css                # Reset, 100dvh mobile container, header, stepper, bottom CTAs
│   ├── components.css          # Pill tags, cards, glassmorphic docks, toggle checkboxes
│   └── screens.css             # Screen-specific layouts (camera viewfinder, ear pins, map zoom)
│
└── js/
    ├── app.js                  # App bootstrap, hash router, global header/back navigation
    ├── store.js                # Reactive state store + localStorage persistence helpers
    ├── data/
    │   └── tcm-dictionary.js   # Symptom keywords, diagnosis mappings, meridian channel metadata
    ├── services/
    │   ├── tcm-engine.js       # Organ aggregation, frequency scoring & channel filtering logic
    │   └── camera-service.js   # WebRTC getUserMedia, stream cleanup, canvas snapshot & file input
    └── views/
        ├── view-intake.js      # Screen 1: Symptom Intake
        ├── view-diagnoses.js   # Screen 2: Known Diagnoses
        ├── view-hub.js         # Screen 3: Body-Part Scan Hub
        ├── view-camera.js      # Screen 4: Ear Scan Camera View
        ├── view-analysis.js    # Screen 5: Ear Analysis & Characteristic Verification
        └── view-map.js         # Screen 6: Interactive Body Meridian Map
```

---

## 3. Iterative Development Plan (Phase 1 to Phase 6)

Each phase delivers a runnable, testable mobile screen increment. Do not advance to the next phase until the current phase passes its Mobile UX Testing Checklist.

---

### Phase 1: App Shell, Design System & Screen 1 (Symptom Intake)
**Goal:** Establish the responsive mobile frame (`100dvh`), PWA manifest, design tokens, reactive state store, and interactive symptom keyword extraction.

* **Files to Create / Edit:**
  * `index.html`, `manifest.json`, `sw.js`
  * `css/tokens.css`, `css/base.css`, `css/components.css`
  * `js/app.js`, `js/store.js`, `js/data/tcm-dictionary.js`, `js/views/view-intake.js`
* **Core Features & Mock Logic:**
  * **Header & Stepper Component:** Render top bar (`QiFlow PoC`, logo mark, `Step 1 of 4` progress bar with active concentric ring).
  * **Live Keyword Extraction:** Attach a debounced `input` listener to the symptom `<textarea>`. Match substrings against `tcm-dictionary.js` (e.g., `"lower back"`, `"ache"`, `"dry eyes"`, `"tired"`, `"headache"`) to dynamically render removable pill chips (`×`).
  * **Frequency Selector:** Render the 5 pill buttons (`First time`, `Daily`, `Weekly`, `Monthly`, `Annually`) with single-select active state (`#1B4D3E` fill).
  * **Navigation Guard:** Disable `"Continue to Known Diagnoses →"` unless at least 1 symptom term is extracted or text is entered.
* **GitHub Copilot Prompt Tips:**
  * *In `css/tokens.css`:* `"Create CSS custom properties for a warm cream (#F5F3EC) and deep forest green (#1B4D3E) mobile UI with warm amber (#E08E55) accents, safe-area-inset padding variables, and 100dvh viewport layout."`
  * *In `js/views/view-intake.js`:* `"Write an ES6 view module that renders a symptom textarea, matches input text against a dictionary array on keyup, renders removable pill tags with alternating sage and amber backgrounds, and updates store.symptoms."`
* **Mobile UX Testing Checklist:**
  * [ ] Layout fits inside `375x812` and `390x844` viewports with zero horizontal overflow.
  * [ ] Virtual mobile keyboard opening does not permanently break bottom CTA positioning (`100dvh`).
  * [ ] Tapping `×` on an extracted pill removes it cleanly from both DOM and `store.js`.
  * [ ] Touch targets for frequency pills and primary CTA are at least `44px × 44px`.

---

### Phase 2: Screen 2 (Known Diagnoses) & Organ Mapping Engine
**Goal:** Enable users to add existing conditions via free-text or quick-add chips and compute unified TCM organ mappings across Steps 1 and 2.

* **Files to Create / Edit:**
  * `js/services/tcm-engine.js`
  * `js/views/view-diagnoses.js`
  * `css/components.css` (add diagnosis card & chip styles)
* **Core Features & Mock Logic:**
  * **Back Navigation:** Wire the top-left `←` button to return to `#/intake` while preserving user text and pills.
  * **Input + Quick-Add Chips:** Build an input container with an inline `+ Add` pill button and quick-suggestion chips (`Chronic Fatigue +`, `Gastritis +`). Tapping a chip immediately adds it to the active list and hides/disables the chip.
  * **Mapped Organ Cards:** Each added diagnosis renders a rounded card displaying a terracotta/amber pill (`Insomnia ×`) and subtitle (`Mapped: Heart, Kidney`).
  * **Dual Exit Paths:** Primary CTA `"Continue to Scan Options →"` saves diagnoses; `"Skip this step"` clears diagnoses and routes directly to `#/hub`.
* **GitHub Copilot Prompt Tips:**
  * *In `js/services/tcm-engine.js`:* `"Write pure helper functions to aggregate unique TCM organs from symptoms and known diagnoses, calculating occurrence counts (e.g., Heart: 2x, Liver: 3x) and preserving frequency metadata."`
  * *In `js/views/view-diagnoses.js`:* `"Build a diagnosis list component with an inline '+ Add' button, quick-add chips that remove themselves when selected, and cards showing mapped TCM organs with a delete button."`
* **Mobile UX Testing Checklist:**
  * [ ] Submitting via mobile keyboard `Enter` key triggers `+ Add` smoothly without page reload.
  * [ ] Navigating back to Step 1 and returning to Step 2 preserves all added diagnoses.
  * [ ] Tapping `"Skip this step"` advances to Step 3 without blocking validation.

---

### Phase 3: Screen 3 (Body-Part Scan Hub)
**Goal:** Display aggregated organ insights from prior steps and present the 2×2 body-part selection grid with active **Ear** scanning and locked future modalities.

* **Files to Create / Edit:**
  * `js/views/view-hub.js`
  * `css/screens.css` (2×2 CSS Grid layout & locked card overlays)
* **Core Features & Mock Logic:**
  * **Aggregated Organs Banner:** Read `tcm-engine.js` output to render `"MAPPED FROM YOUR INPUTS: 5 Organs (Kidney, Heart, Liver, Eyes, Back)"`.
  * **2×2 Modality Grid:**
    * **Card 1 (Ear):** Highlighted border (`2px solid #1B4D3E`), ear illustration, `"READY FOR SCAN"` dark pill badge, and `"Start camera →"` button routing to `#/camera`.
    * **Cards 2–4 (Teeth, Palm, Foot):** Muted gray surface (`#E5E4DF`), lock icon, `"Coming Soon"`, `"Future Version"` watermark, and `aria-disabled="true"`.
  * **Bypass & Review Actions:** `"View Meridian Map →"` allows jumping straight to Step 4 using symptom/diagnosis data only; `"Review previous steps"` returns to Step 1.
* **GitHub Copilot Prompt Tips:**
  * *In `js/views/view-hub.js`:* `"Create a responsive 2x2 CSS grid for body-part selection where the 'Ear' card is interactive with a 'Start camera' button, and 'Teeth', 'Palm', and 'Foot' cards are visually locked with 'Coming Soon' badges."`
* **Mobile UX Testing Checklist:**
  * [ ] 2×2 grid maintains balanced aspect ratios on narrow screens (`360px` width) without text truncation.
  * [ ] Tapping locked cards (`Teeth`, `Palm`, `Foot`) gives subtle tactile feedback or tooltip without navigating.
  * [ ] Organ count badge dynamically updates if the user goes back and edits symptoms/diagnoses.

---

### Phase 4: Screen 4 (Ear Scan Camera View & Gallery Fallback)
**Goal:** Implement full-screen WebRTC live camera capture with an SVG auricular alignment overlay, camera flip toggle, and file-upload fallback for desktop/iOS testing.

* **Files to Create / Edit:**
  * `assets/svg/ear-guide.svg`
  * `js/services/camera-service.js`
  * `js/views/view-camera.js`
  * `css/screens.css` (full-bleed video viewfinder & glassmorphic dock)
* **Core Features & Mock Logic:**
  * **Live Stream Lifecycle:** Call `navigator.mediaDevices.getUserMedia({ video: { facingMode } })` on mount, bind to `<video autoplay playsinline muted>`, and **explicitly stop all media tracks** (`stream.getTracks().forEach(t => t.stop())`) on route exit or capture.
  * **SVG Alignment HUD:** Center a right-ear dashed contour guide (`ear-guide.svg`) with four corner brackets and instructional pill (`"Keep ear fully visible • Ensure adequate lighting"`).
  * **Glassmorphic Bottom Dock:**
    * **Left (`Gallery`):** Triggers hidden `<input type="file" accept="image/*">` and converts image via `FileReader` to DataURL.
    * **Center (`Shutter`):** Draws current `<video>` frame onto an offscreen `<canvas>`, exports `canvas.toDataURL('image/jpeg', 0.85)`, saves to `store.earScan.imageDataUrl`, and navigates to `#/analysis`.
    * **Right (`Camera Swap`):** Toggles `facingMode` between `'environment'` and `'user'` (mirroring video horizontally when `'user'` is active).
* **GitHub Copilot Prompt Tips:**
  * *In `js/services/camera-service.js`:* `"Write a clean ES6 camera manager class supporting startCamera(videoEl, facingMode), stopCamera(), switchCamera(), captureFrameToDataUrl(videoEl), and handleFileUpload(fileInput) with graceful permission error handling."`
* **Mobile UX Testing Checklist:**
  * [ ] `playsinline` attribute prevents iOS Safari from launching native fullscreen video player.
  * [ ] Camera LED/indicator turns off immediately when clicking `← Cancel` or capturing a photo.
  * [ ] Gallery upload fallback works seamlessly if camera permissions are denied or tested on a laptop without a rear camera.
  * [ ] Bottom dock respects `env(safe-area-inset-bottom)` above the iOS home bar.

---

### Phase 5: Screen 5 (Ear Analysis & Characteristic Verification)
**Goal:** Display the captured/uploaded ear photo with interactive glowing auricular zone markers (`CO10`, `CO12`, `CO15`, `CO4`, `CO14`) and a scrollable verification drawer.

* **Files to Create / Edit:**
  * `js/views/view-analysis.js`
  * `css/screens.css` (pulsing radial hotspot markers, callout badges & scrollable bottom sheet)
* **Core Features & Mock Logic:**
  * **Photo + Coordinate Overlay:** Render `store.earScan.imageDataUrl` inside an aspect-locked container overlaid with the dashed ear guide and 5 positioned glowing circles (`radial-gradient` warm coral/amber) plus white pill callouts (`CO10`, `CO12`, `CO15`, `CO4`, `CO14`).
  * **Bidirectional Highlighting:** Tapping a zone pin on the ear highlights its corresponding row in the drawer, and vice versa.
  * **Scrollable Verification List:** Render `"DETECTED CHARACTERISTICS & ORGANS (TAP TO VERIFY)"` with a visible custom scrollbar showing 3+ rows (e.g., `CO10 • Cymba Conchae — Vascular mark • Mapped: Kidney`) and toggleable dark-green checkmark buttons (`✓`).
  * **Confirmation & Retake:** `"Confirm & View Meridian Map →"` commits verified ear zones to `tcm-engine.js` and navigates to `#/map`; `"Retake photo"` clears the image and returns to `#/camera`.
* **GitHub Copilot Prompt Tips:**
  * *In `js/views/view-analysis.js`:* `"Create an interactive image annotation view where percentage-based (x, y) hotspot markers render glowing circles with callout labels over a captured photo, synced with a scrollable checklist of toggleable verification rows."`
* **Mobile UX Testing Checklist:**
  * [ ] Hotspot pins stay accurately aligned over the ear guide across different mobile screen aspect ratios (`16:9` vs `19.5:9`).
  * [ ] Scrollbar is clearly visible when more than 3 characteristics are listed, and scrolling does not accidentally trigger page bounce.
  * [ ] Unchecking a characteristic row dims its corresponding marker on the ear photo in real time.

---

### Phase 6: Screen 6 (Body Meridian Map) & Offline PWA Polish
**Goal:** Render the full-screen interactive 2D/SVG human body silhouette with zoom controls, pulsing organ anchors, meridian pathways, channel visibility toggles, and Service Worker caching.

* **Files to Create / Edit:**
  * `assets/svg/body-meridians.svg`
  * `js/views/view-map.js`
  * `sw.js` (finalize cache manifest for all CSS/JS/SVG assets)
* **Core Features & Mock Logic:**
  * **Full-Screen Anatomical Canvas:** Render the three-quarter front/side body SVG (`body-meridians.svg`) with color-coded meridian paths (`KI` green, `LV` indigo, `HT` coral) and floating organ anchor badges (`Liver • 3x • Daily` in amber halo, `Heart • 2x` in sage).
  * **Zoom & Filter Controls:**
    * Left-side `+` / `-` floating pill buttons smoothly scale the SVG viewport (`transform: scale()` between `1.0x` and `2.0x`).
    * Top-right gear icon (`⚙`) toggles a compact popover for dual-axis filtering (`Min Organs / Meridian` and `Min Frequency` steppers + `Reset Filters`).
  * **Scrollable Channel Drawer:** Bottom glassmorphic sheet displaying 5 meridian channels (4 visible at once with scrollbar). Checking/unchecking a channel row (`Kidney Channel (KI) • Yin`, `Liver Channel (LV) • Yin`) immediately toggles the `opacity` of that `<path>` group in the SVG.
  * **Reset Flow:** `"Start New Assessment"` resets `store.js` to `initialState` and routes cleanly back to `#/intake`.
* **GitHub Copilot Prompt Tips:**
  * *In `js/views/view-map.js`:* `"Build an interactive SVG body map viewer with +/- zoom controls, a settings popover for filtering meridians by minimum organ count, and a scrollable bottom checklist that toggles SVG path visibility by channel ID."`
  * *In `sw.js`:* `"Write a cache-first Service Worker for a static GitHub Pages PWA that caches index.html, CSS, ES6 JS modules, and SVG assets for offline use."`
* **Mobile UX Testing Checklist:**
  * [ ] Toggling checkboxes in the bottom meridian list updates SVG pathway lines with zero flicker.
  * [ ] Zooming in (`+`) keeps organ labels legible without clipping off-screen.
  * [ ] Enabling Airplane Mode after initial load allows full navigation through all 6 screens using Gallery upload.
  * [ ] `"Start New Assessment"` resets all state cleanly for a second user walkthrough.