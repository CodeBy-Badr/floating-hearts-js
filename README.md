# Cosmic Crystal Heart — Interactive 3D Experience

An interactive, full-screen 3D single-page experience built with **Three.js (WebGL)**, **HTML5 Canvas**, **HTML**, and **CSS**.

## Features

- **Deep Cosmic Backdrop & Volumetric Lighting** — Layered cosmic nebula background, rotating pink/magenta/gold volumetric god-rays, distant twinkling starfield, and drifting golden bokeh stardust.
- **3D Crystal-Glass Heart** — Procedurally sculpted diamond-cut faceted heart using `THREE.MeshPhysicalMaterial` (iridescence, clearcoat, luminous facet edges, and a GPU-baked procedural studio environment map — zero external HDR assets) pulsing with a realistic `lub-dub` heartbeat.
- **Suspended Liquid-Gold "A"** — Extruded, beveled 3D classical serif **"A"** glowing inside the crystal heart cavity with warm internal caustic bounce lighting and independent mouse-hover parallax depth.
- **Romantic Typography** — *"I love you"* rendered in hand-lettered metallic silver calligraphy (`Great Vibes` with an animated specular sheen) above *"and I still love you"* in clean, glowing minimalist serif (`Cormorant Garamond`), fading in sequentially.
- **Interactive Trails & Heart Bursts** — Moving your mouse or dragging your finger creates glowing gold/pink sparkle light trails; clicking or tapping anywhere triggers an expanding neon ripple ring, a burst of glowing mini hearts, and an extra heartbeat pulse.

## Run Locally

Just double-click **`index.html`** to open it directly in any modern browser—no build step or bundler required!

(Optional) Serve over HTTP with:

```bash
npx serve .
```

## Files

- `index.html` — Page structure, Google Fonts, and Three.js r147 script loader
- `style.css` — Cosmic nebula styling, metallic silver calligraphy sheen, sequential fade-in animations, and responsive layout
- `script.js` — Three.js 3D crystal heart, extruded liquid-gold `"A"`, procedural studio reflection map, bokeh stardust, parallax, and interactive 2D particle burst overlay
- `crystal-heart-A.jpg` — Generated static concept artwork reference
