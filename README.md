# Seated — Seated-First Virtual Fitting Room

> **Every fitting room assumes you can stand up. Ours starts seated.**

Built for **HackTheFashion Global '26** (**Track: Fashion for Everyone**) and powered by the **Clothsy AI Try-On API**.

Over 130 million people worldwide use a wheelchair—and millions more shop from a seated posture—yet every product page and virtual try-on app assumes vertical legs, hanging arms, and standing balance. **Seated** lets wheelchair users and seated shoppers preview real garments on their own seated portrait, inspect chair-aware ergonomic fit zones, and export a printable **Tailor & Adaptive Fit Spec Card**.

---

## Screenshots

### 1. Seated-First Virtual Fitting Room (`87/100 · Seated-Ready`)
![Seated Fitting Room — Washed Indigo Denim Jacket](docs/screenshots/01-fitting-room-seated.png)

### 2. High-Risk Wheel-Snag Alert & Interactive Zone Pins (`36/100 · High Seated Risk`)
![High-Risk Wheel-Snag Alert — Crimson Wool Coat](docs/screenshots/02-high-risk-wheel-snag.png)

### 3. Printable Tailor & Adaptive Fit Spec Card
![Tailor & Adaptive Fit Spec Card](docs/screenshots/03-tailor-fit-card.png)

### 4. Standing vs. Seated Live Clothsy AI Proof (`/why-seated`)
![Standing vs. Seated Comparison](docs/screenshots/04-standing-vs-seated.png)

---

## Key Features

- **Seated-First Virtual Try-On (`/`)**: Upload a seated/wheelchair portrait (or try instantly with the built-in rights-cleared *Disabled And Here* seated model) and see how garments actually drape over a seated torso—preserving the wheelchair frame, armrests, wheels, and face with zero hallucinated standing legs.
- **Chair & Posture Profiles**: Toggle live between **Manual Wheelchair**, **Power Wheelchair**, and **Seated / Mobility Aid** to dynamically recalculate Seated Fit Scores (0–100), push-rim vs. joystick sleeve clearance, lap bunching, and backrest seam bulk.
- **Interactive Seated Fit Overlay Pins**: Toggle 4 anatomical zone pins (*Shoulder / Push Zone*, *Sleeve / Push-Rim Clearance*, *Lap Fold & Backrest*, *Hem & Wheel-Snag Check*) directly over a keyboard-accessible before/after slider.
- **Adaptive Shopper Filters**: Filter the 6-piece catalog in one click by *Wheel-Safe Hems*, *No Overhead Pullover*, *Push-Rim Friendly*, or *Low Lap Bunching*.
- **Printable Tailor & Caregiver Fit Spec Card**: Copy plain-text alteration notes or print/save a clean PDF with prioritized, cost-estimated seated alterations (e.g., seated cutaway back hem, push-rim cuff roll-tab, magnetic snap conversion).
- **Standing vs. Seated Proof Page (`/why-seated`)**: Side-by-side live Clothsy AI pairs comparing the exact same garments on standing vs. seated models with real inference timings (`19.7s – 37.3s`) and ergonomic deltas.

---

## How Clothsy AI Is Integrated (Beyond a Thin Wrapper)

1. **0-Credit Client Photo Gatekeeper (`src/lib/gatekeeper.ts`)**: Checks resolution, Laplacian sharpness, and luminance locally in `<150ms` so blurry, dark, or tiny photos are caught before spending a Clothsy API credit.
2. **Seated Framing Preprocessor (`src/lib/prep.ts`)**: Standard center-crops slice off wheelchair armrests and confuse pose models. Our `sharp` preprocessor preserves chair width inside a warm-neutral 3:4 canvas (`contain` on wide portraits, head-to-lap `north` crop on vertical portraits), lifts dim indoor exposure, and compresses to ~127 KB MozJPEG in ~223ms.
3. **Server-Side Clothsy Client (`src/lib/clothsy.ts` & `src/app/api/tryon/route.ts`)**:
   - `CLOTHSY_API_KEY` is strictly server-side (never exposed to browser bundles or git).
   - SHA-256 24-hour upload deduplication against `POST /api/v1/images` (0 credits).
   - Calls `POST /api/v1/tryons/sync` with garment `title` hints, `consent: true`, and idempotency keys, with automatic polling fallback.
   - CIELAB output verification (`src/lib/verify.ts`) + automatic single retry with tighter torso framing if Attempt #1 fails verification.
4. **Responsible Image Use & WCAG Accessibility**:
   - Explicit **18+ and Likeness Consent** is required on both client and server (`POST /api/tryon` returns `400` without consent).
   - 44px+ hit targets, full keyboard navigation on the before/after slider (`ArrowLeft`/`ArrowRight`, `Shift+Arrow`, `Home`/`End`), high-contrast `:focus-visible` outlines, `aria-live` announcements, and `prefers-reduced-motion` support.

---

## Local Setup

### Prerequisites
- Node.js `20+`
- npm `10+`
- A Clothsy AI API key (optional — runs in zero-credit mock mode if omitted)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Create `.env.local` in the project root (never commit this file):

```bash
# Set to "live" to call the real Clothsy AI Try-On API, or "mock" for 0-credit local preview
CLOTHSY_MODE=live
CLOTHSY_API_KEY=your_clothsy_api_key_here
CLOTHSY_API_BASE_URL=https://api.clothsyai.fabricvton.com/api/v1
MAX_LIVE_TRYONS=85
```

### 3. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) for the Fitting Room and [http://localhost:3000/why-seated](http://localhost:3000/why-seated) for the Standing vs. Seated comparison page.

### 4. Production build
```bash
npx tsc --noEmit && npm run build && npm run start
```

---

## Rights-Cleared Media & Attribution

- **Built-in Seated Model (`public/samples/seated-model.jpg`)**: Photograph from *Disabled And Here* (Affect the Verb), licensed under **CC BY 4.0** — an inclusive stock photo library created with explicit model consent for public reuse.
- **Garment Catalog (`public/garments/*`)**: Six rights-cleared CC0 Public Domain and CC BY-SA 3.0 / 4.0 studio garment photographs sourced from Wikimedia Commons and The Metropolitan Museum of Art Open Access collection.

## License

MIT — see [LICENSE](./LICENSE).
