# APEX DROP — Viral 9:16 3D Scene & 60fps Video Pipeline

A self-contained **Three.js + WebGL** vertical (9:16, `1080×1920`) 3D marble race designed for high retention and comment engagement on YouTube Shorts, TikTok, and Instagram Reels — rendered deterministically frame-by-frame at **60 fps** and combined with FFmpeg into an H.264/AAC MP4.

## Scene Highlights (12.0s @ 60 fps = 720 frames)

- **Instant Frame-0 Hook (`0.0s–2.35s`)**: `PICK ONE COLOR` (`RUBY` / `CYAN` / `GOLD`) as the brass launch bar snaps open and all three jewel marbles burst into a sculpted S-curve chute with sweeping comet ribbons.
- **Banked S-Curve Slalom (`0.14s–4.20s`)**: Upright illuminated speed arches pulse as the pack races underneath, with live standings (`1 / 2 / 3`) updating dynamically.
- **Brass Pendulum Hammer Gate (`4.20s–6.25s`)**: Twin swinging champagne-brass hammers threaten the pack; **RUBY** threads the needle while **CYAN** gets clipped at `5.18s` with flying sparks, an impact ring, micro camera shake, and a metallic clang.
- **Luminous Peg Matrix (`6.25s–8.48s`)**: 27 brass/crystal pegs light up in the hitting marble's color with expanding ripple rings and stereo-panned pentatonic marimba chimes as **GOLD** surges from behind.
- **Bullet-Time Photo Finish (`9.05s–10.18s`)**: Curved brass launch scoop catapults all three marbles side-by-side through the air in **`0.34×` slow motion** toward the glowing Finish Halo.
- **Comeback Victory & Confetti (`10.18s–12.00s`)**: **GOLD** punches through the center bullseye ahead of Ruby and Cyan, triggering shockwave rings, a 210-piece tumbling metallic confetti burst, stepped glowing podiums, and the comment-driving CTA **`DID YOU PICK RIGHT?`**.

## Deterministic `renderAtTime(t)` API

The web page exposes a global pure-time renderer (implemented in [scene.js](./src/scene.js) and exposed in [main.js](./src/main.js)):

```js
// Renders the 3D scene, particles, trails, camera, lighting, and HUD at exact time t (seconds).
// Returns { time, stage, leader, progress }.
window.renderAtTime(5.18);
```

All motion, physics, peg flashes, sparks, confetti, dust motes, camera shake, time dilation, and HUD overlays are derived purely from `t` using [timeline.js](./src/timeline.js), so calling `window.renderAtTime(t)` sequentially or out of order always yields identical frames.

## Project Structure

```text
short-studio/
├── index.html                  # Interactive 9:16 stage & ?render=1 headless capture mode
├── package.json                # npm scripts + local deps (three, playwright-core)
├── src/
│   ├── styles.css              # Studio framing, Shorts safe-zone HUD typography & controls
│   ├── timeline.js             # Single source of truth: splines, physics, events, camera, HUD
│   ├── scene.js                # Three.js scene, procedural PBR textures, bloom, renderAtTime(t)
│   └── main.js                 # Live 60fps preview loop, scrubber & window.renderAtTime(t)
├── scripts/
│   ├── serve.mjs               # Zero-dependency local HTTP server
│   ├── generate-audio.mjs      # Pure-Node 48 kHz stereo WAV synth synced to src/timeline.js
│   └── render.mjs              # Headless Chromium capture -> frames/*.png -> FFmpeg MP4
├── frames/                     # Saved PNG frames (frame_00000.png .. frame_00719.png)
└── output/
    ├── audio.wav               # Synced procedural soundtrack & ASMR foley
    ├── preview/                # Keyframe check PNGs from `npm run render:preview`
    └── apex_drop_1080x1920_60fps.mp4
```

## Commands

```powershell
# Live interactive preview in your browser (Play/Pause, Restart, Scrubber, Space/R)
npm run dev

# Fast 9-keyframe visual inspection -> output/preview/
npm run render:preview

# Full deterministic render: 720 PNG frames + synced WAV + H.264/AAC 1080x1920 60fps MP4
npm run render

# Regenerate procedural stereo audio only -> output/audio.wav
npm run audio
```

Optional flags for `node scripts/render.mjs`:

- `--preview` — renders 9 representative keyframes to `output/preview/`
- `--frames=N` — renders only the first `N` frames (video-only quick test)
- `--no-audio` — skips synthesizing/muxing `output/audio.wav`
- `--clean` — clears `frames/` before capturing
- `--format=jpeg` — captures high-quality JPEG (`q=96`) frames instead of lossless PNG (`optimizeForSpeed: true`) for faster drafts
- `--software` — forces SwiftShader software WebGL instead of hardware D3D11 GPU

## What Was Installed (Strictly Inside This Folder)

Nothing outside `c:\Railan\short-studio` was installed or modified (even npm's cache was redirected inside the folder during install and removed afterward, and Chromium's temporary profile lives in `.tmp-render/` and is deleted on exit).

Installed via `npm install --ignore-scripts --no-audit --no-fund` into `c:\Railan\short-studio\node_modules`:

- `three` `0.175.0` (dependency)
- `playwright-core` `1.66.1` (devDependency — no browser binaries downloaded)

Already present on the machine and reused without modification:

- Node.js `v22.16.0` / npm `11.21.3`
- FFmpeg `9.1-full_build` (for H.264 + AAC encoding and `ffprobe` verification)
- Existing cached Playwright Chromium binary (`ms-playwright\chromium-1260\chrome-win64\chrome.exe`)
