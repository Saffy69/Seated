# Seated — HackTheFashion Global '26 Submission Kit

## Devpost Metadata

- **Project Name:** Seated
- **Tagline (Short Description):** Every fitting room assumes you can stand up. Ours starts seated.
- **Track:** Fashion for Everyone
- **Built With:** `next.js`, `react`, `typescript`, `tailwindcss`, `sharp`, `clothsy-ai-api`, `lucide-react`
- **License:** MIT (`LICENSE` in repo root)

---

## Devpost Story (Copy & Paste Directly)

### Inspiration

Every online clothing store—and every AI virtual try-on app—makes the same quiet assumption: **that you can stand up.**

Over 130 million people worldwide use a wheelchair, and millions more shop from a seated posture. Yet virtually every product photo shows garments hanging down vertical legs with arms at the model's sides. When you actually sit in a chair, clothing behaves completely differently: long coats drop straight into side spokes and front casters, hems ride up 4 to 6 inches across the lap, thick back seams press into the backrest for hours, and tight overhead pullovers turn getting dressed into a workout.

For the **Fashion for Everyone** track at HackTheFashion Global '26, we built **Seated**—a seated-first virtual fitting room powered by the **Clothsy AI Try-On API** so wheelchair users and seated shoppers can see how clothes actually fall on their body *before* they buy.

### What it does

- **Seated-First Virtual Fitting Room (`/`):** Upload any seated or wheelchair portrait—or try instantly with our built-in rights-cleared *Disabled And Here* (CC BY 4.0) seated model—and run live try-ons through the Clothsy AI API. The output preserves the wheelchair frame, armrests, wheels, and face without hallucinating standing legs.
- **Chair & Posture Profiles:** Switch live between **Manual Wheelchair**, **Power Wheelchair**, and **Seated / Mobility Aid** to dynamically recalculate each garment's **Seated Fit Score (0–100)**, push-rim vs. joystick sleeve clearance, lap bunching, and backrest seam bulk.
- **Interactive Seated Fit Overlay Pins:** Toggle four anatomical zone pins (*Shoulder / Push Zone*, *Sleeve / Push-Rim Clearance*, *Lap Fold & Backrest*, and *Hem & Wheel-Snag Check*) directly on top of a keyboard-accessible before/after slider.
- **Adaptive Shopper Filters:** Filter the catalog in one click by *Wheel-Safe Hems*, *No Overhead Pullover*, *Push-Rim Friendly*, or *Low Lap Bunching*.
- **Printable Tailor & Caregiver Fit Spec Card:** Every garment generates prioritized, plain-English seated alteration notes with realistic cost ranges (such as a `$25–$45` *Seated Cutaway Back Hem* for long coats, a *Push-Rim Sleeve Roll-Tab*, or a *Magnetic Snap Conversion* behind front buttons) that you can copy or print/save as a PDF to hand directly to a local tailor.
- **Standing vs. Seated Proof Page (`/why-seated`):** Side-by-side live Clothsy AI pairs comparing the exact same garments on standing vs. seated models, showing real inference timings (`19.7s – 37.3s`) and why a piece like a full-length **Crimson Wool Coat** looks sleek standing (`36/100 · High Seated Risk`) while a **Washed Indigo Denim Jacket** scores `87/100 · Seated-Ready`.

### How we built it

We built Seated with **Next.js 16 (App Router + TypeScript)**, **Tailwind CSS v4**, **`sharp`**, and the **Clothsy AI Try-On API**, going well beyond a thin API wrapper:

1. **0-Credit Client Photo Gatekeeper:** Before any request hits the server or spends an API credit, an in-browser check inspects resolution, Laplacian sharpness, and luminance in `<150ms` to catch dark, blurry, or tiny crops upfront.
2. **Seated Framing Preprocessor (`sharp`):** Standard virtual try-on pipelines center-crop vertically, which slices off wheelchair armrests and confuses body-pose models. Our server-side preprocessor detects wide wheelchair portraits (`aspect > 1.05`) and pads them cleanly into a warm-neutral 3:4 canvas (`768×1024`), lifts dim indoor exposure, and compresses uploads to ~127 KB MozJPEG in ~223ms.
3. **Server-Side Clothsy AI Integration:** `CLOTHSY_API_KEY` stays strictly on the server. We deduplicate `POST /api/v1/images` uploads for 24 hours via SHA-256 (0 credits), send garment `title` hints and `consent: true` to `POST /api/v1/tryons/sync` with polling fallback, verify output fidelity in CIELAB color space, and automatically run a single tighter-torso retry if Attempt #1 fails verification.
4. **Deterministic Seated Ergonomic Engine:** Every garment carries real adaptive construction metadata (hem length, ride-up inches, closure type, sleeve cut, back seam bulk, shoulder mobility) evaluated against the selected chair profile to drive scores, overlay pins, and tailor cards with zero hallucinated fluff.
5. **Responsible AI & WCAG-First Accessibility:** Explicit **18+ and Likeness Consent** is enforced on both the client and server (`POST /api/tryon` rejects unconsented calls with `400`). Every interactive control uses 44px+ hit targets, high-contrast focus rings, full keyboard navigation on the before/after slider (`ArrowLeft`/`ArrowRight`, `Shift+Arrow`, `Home`/`End`), `aria-live` announcements, and `prefers-reduced-motion` support.

### Challenges we ran into

- **Preserving wheelchairs without body-framing rejections:** Many try-on pipelines expect full vertical legs and either reject seated photos or hallucinate standing legs over the chair. Building the aspect-aware **Seated Framing Preprocessor** and validating live Clothsy AI outputs early proved that keeping armrests and seated proportions intact inside a 3:4 frame preserved the chair cleanly on Attempt #1.
- **Finding truly ethical, rights-cleared seated photography:** We refused to scrape personal portraits or use unconsented likenesses. Sourcing from *Disabled And Here* (Affect the Verb, CC BY 4.0)—an inclusive stock library created with explicit model consent—and pairing it with CC0 / CC BY-SA garment photography from Wikimedia Commons and The Met Open Access kept our media pipeline 100% transparent and compliant.
- **Designing adaptive guidance that feels genuinely useful, not gimmicky:** Early drafts risked sounding generic. Grounding every alert in real seated garment physics—hem ride-up in inches, push-rim tire contact on manual chairs vs. joystick drag on power chairs, backrest pressure seams, and concrete tailor specs—turned the UI into something a real shopper or caregiver can actually act on.

### Accomplishments that we're proud of

- **3/3 live Clothsy AI seated try-ons preserved the wheelchair, armrests, wheels, and face** (`19.7s – 37.3s` end-to-end) with zero hallucinated standing legs.
- **A clear visual "aha" moment on `/why-seated`:** Putting the standing and seated live Clothsy renders of the exact same *Crimson Wool Coat* side-by-side makes the problem obvious in under five seconds.
- **Real accessibility built into the product itself, not just the pitch:** Full keyboard slider control, 44px+ touch targets, high-contrast warm editorial typography, screen-reader-friendly live regions, and a print-ready Tailor Spec Card.
- **Zero wasted credits and strict privacy:** Client-side bad-photo blocking, 24-hour SHA-256 Clothsy upload caching, server-only API credentials, and hard server-side consent enforcement.

### What we learned

- **Input framing matters just as much as the underlying model.** A 223ms `sharp` preprocessing step that respects wheelchair geometry and cuts payload size to ~127 KB made the difference between fragile framing and consistent, chair-preserving try-ons.
- **Try-on images alone aren't the whole decision for adaptive shoppers.** Seeing the fabric on your torso answers *"Do I like how this looks?"*, while pairing that image with chair-specific fit alerts and a `$25` tailor alteration card answers *"Can I actually live and move in this all day?"*
- **Accessibility improvements make the app better for everyone.** Large touch targets, clear contrast, keyboard controls, and honest upfront photo feedback made the fitting room calmer and faster for every user.

### What's next for Seated

- **Retailer & Shopify Embed Widget:** Let adaptive and mainstream fashion brands drop a *"Preview Seated"* button directly onto product pages using their existing garment catalog and Clothsy AI.
- **Custom Measurements & Chair Dimensions:** Allow shoppers to save seat width, backrest height, and preferred hem clearance for even sharper alteration specs.
- **Tailor & Caregiver Sharing Links:** Generate private, expiring share links for saved try-on cards so shoppers can confirm fit with a family member, stylist, or local seamstress in one tap.
- **Expanded Adaptive Catalog & Lower-Body Seated Fits:** Add seated trousers, adaptive side-zip denim, wheelchair-length capes, and magnetic-closure outerwear as multi-garment try-on support expands.

---

## Verified Live Clothsy AI Proof Table

| Garment | Standing Live Time | Seated Live Time | Seated Fit Score (Manual Chair) | Key Seated Takeaway |
| :--- | :---: | :---: | :---: | :--- |
| **Crimson Wool Coat** | 18.5s | 19.7s | `36/100` (High Seated Risk) | Full-length hem snags in wheels; `+4.5"` front ride-up; `$25–$45` cutaway back hem spec |
| **Washed Indigo Denim Jacket** | 17.7s | 21.4s | `87/100` (Seated-Ready) | Cropped hem hits cleanly above lap crease; front buttons require no overhead lift |
| **Rose Gingham Button-Up Shirt** | 31.1s | 37.3s | `79/100` (Tailor-Friendly) | Front-opening; roll cuffs `1.5"` or add roll-tab to stay off manual push rims |

- **Seated Framing Prep Overhead:** `~223ms` (`768×1024`, `127 KB` MozJPEG)
- **Live Clothsy Credits Remaining:** `5` credits untouched for live demo & judge testing

---

## 2-Minute Demo Video Script (YouTube / Vimeo, 1–3 min max)

> **Rule reminder:** Keep under 3 minutes, show the app running live in the browser, explain how the Clothsy AI API is used, and avoid copyrighted music or third-party trademarks.

- **0:00 – 0:15 | The Hook (Open on `/why-seated` — Crimson Wool Coat pair)**
  > "Every fashion store—and every AI try-on app on earth—assumes you can stand up. For over 130 million wheelchair users, standing product photos hide real problems: long coats snag in side wheels, hems ride up 4 to 6 inches, and heavy wool bunches behind your lower back. That's why we built Seated."

- **0:15 – 0:45 | Live Fitting Room Walkthrough (`/`)**
  - Click **Try With Built-In Seated Model** (*Disabled And Here*, CC BY 4.0) — mention the mandatory 18+ consent gate and `<150ms` client photo gatekeeper.
  - Drag (or arrow-key) the before/after slider on **Washed Indigo Denim Jacket** (`87/100 · Seated-Ready`), pointing out that Clothsy AI preserved the wheelchair, armrests, wheels, and face with zero hallucinated standing legs.
  - Click through the **4 Seated Fit Overlay Pins** on the image.

- **0:45 – 1:15 | Chair Profiles, Adaptive Filters & Tailor Fit Card**
  - Switch Chair Profile from **Manual Wheelchair** → **Power Wheelchair** and show the Seated Fit Score and sleeve clearance notes update live.
  - Click **Crimson Wool Coat** (`36/100 · High Seated Risk`) to show the wheel-snag warning, `+4.5"` ride-up, and backrest bulk alert.
  - Click **Open Tailor Fit Card** → show the `$25–$45` *Seated Cutaway Back Hem* alteration spec, **Copy Notes for Tailor**, and **Print / Save PDF**.

- **1:15 – 1:45 | How We Used the Clothsy AI API (`/why-seated`)**
  - Scroll through the 3 real **Standing vs. Seated** live Clothsy AI pairs (`19.7s – 37.3s`).
  - Explain the 4-stage pipeline:
    1. 0-credit client photo gatekeeper (`<150ms`)
    2. Server-side `sharp` Seated Framing Preprocessor (`~223ms`, preserves armrests & seated width)
    3. Server-only Clothsy AI integration (`POST /images` SHA-256 24h cache + `POST /tryons/sync` + CIELAB verifier + 1x retry)
    4. Strict client + server 18+ consent enforcement (`400` without consent)

- **1:45 – 2:00 | Close**
  > "Seated turns virtual try-on from a standing-only novelty into an adaptive shopping tool anyone can actually use—powered by Clothsy AI."

---

## Screenshots to Capture for Devpost

1. **Hero & Seated Fitting Room (`/`):** Built-in seated model wearing **Washed Indigo Denim Jacket** with before/after slider at 50% and Seated Fit Overlay Pins visible.
2. **High-Risk Alert (`/`):** **Crimson Wool Coat** (`36/100 · High Seated Risk`) with wheel-snag alert and Chair Profile switcher visible.
3. **Tailor & Adaptive Fit Spec Card Modal (`/`):** Open modal showing the prioritized alterations (`Seated Cutaway Back Hem`, `$25–$45`), Copy Notes, and Print/PDF buttons.
4. **Standing vs. Seated Proof Page (`/why-seated`):** Side-by-side live Clothsy AI pair of the **Crimson Wool Coat** (standing vs. seated).
5. **0-Credit Gatekeeper (`/`):** Clicking **Dark & Blurry** sample to show instant local rejection before spending any Clothsy API credit.

---

## Pre-Submission Checklist

- [ ] Code repository pushed (public with MIT `LICENSE`, or private shared with `hackthefashion@fabricvton.com`)
- [ ] Confirmed `.env.local` is gitignored and `CLOTHSY_API_KEY` is NOT in git history
- [ ] Live hosted link deployed (e.g., Vercel) with `CLOTHSY_MODE=live` and `CLOTHSY_API_KEY` set in server env vars (5 live credits remaining)
- [ ] 5 screenshots uploaded to Devpost
- [ ] 1–3 minute demo video uploaded publicly to YouTube or Vimeo (no copyrighted music)
- [ ] Devpost story pasted from above & track set to **Fashion for Everyone**
- [ ] Submitted before **December 31, 2026**
