# TMV Labs deterministic demo videos

Three standalone browser demos and a fixed-frame renderer. Existing voiceovers and word timestamps live in `audio/`.

## Build and render

```sh
python3 demo-videos/build_demos.py
python3 demo-videos/render.py
```

Pass one or more slugs to `render.py` to render a subset. Requires Python Playwright, Chromium (`python3 -m playwright install chromium`), and ffmpeg/ffprobe in `PATH`.

Each HTML file contains its own markup, CSS, JS, and word timing data. Call `window.setDemoTime(seconds)` to seek to any frame; calls are independent of prior playback. `window.DEMO_META` provides exact duration and SFX cue times. Manual clicks on the choreographed targets seek to the matching state for standalone inspection.

The renderer drives 1920 × 1080 screenshots at 30 fps, pipes JPEG frames to H.264, mixes normalized MP3 speech with generated click/chime SFX, and writes AAC 48 kHz stereo. Four PNGs per video are saved at 2.0 s, 10.2 s, 15.8 s, and one second before the end.

The demos use illustrative ticket, price, and margin numbers supplied in the brief, not live customer data.
