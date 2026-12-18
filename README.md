# Floating Hearts JS

A smooth, responsive, interactive neon rose-pink heart animation built with vanilla HTML, CSS, and the HTML5 Canvas API.

## Features

- **Pitch-black neon rose theme** (`#050505` with `#ff0a78`, `#ff4d94`, `#ff80b3`, `#ffb3d1` glows)
- **3D-styled centerpiece heart** with glossy specular highlights, a glowing calligraphic **"A"**, a realistic rhythmic `lub-dub` heartbeat, and synchronized expanding heart-shaped energy waves
- **Sequential typography** beneath the heart: *"I love you"* fades in smoothly, followed by a 2.3-second pause before revealing *"and i still love you"*
- **60fps Canvas particle system** using cached offscreen glow sprites for floating mini hearts, twinkling stardust, cursor/touch sparkle trails, and click/tap heart bursts
- **Background music integration** ready for a local `music.mp3` clip (e.g., the chorus of Kylie Minogue's *"Can't Get You Out of My Head"*), triggered on the first click/tap anywhere with smooth fade-in, a floating mute/unmute button, and subtle audio-reactive glow
- **Responsive & accessible** across desktop and mobile with `prefers-reduced-motion` support and keyboard-accessible controls

## Adding the Music

Place your local audio clip in the project root and name it `music.mp3`:

```text
floating-hearts-js/
├── index.html
├── style.css
├── script.js
├── music.mp3   <-- add your chorus clip here
└── README.md
```

> **Tip:** To enable live frequency-based audio reactivity via the Web Audio API (instead of the built-in rhythmic fallback used on `file://` URLs), serve the folder over HTTP—for example using VS Code Live Server, GitHub Pages, or:
>
> ```bash
> npx serve .
> ```

## License

Free to customize and share.
