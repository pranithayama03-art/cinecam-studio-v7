# CineCam Pro

Pro camera web app (PWA). Real camera access, manual sensor controls, pro monitoring, clean-feed recording.

## Run
Camera access needs **https://** or **localhost**.
- Computer: `python3 -m http.server 8080` then open http://localhost:8080
- Phone: deploy this folder to Netlify / Cloudflare Pages / GitHub Pages, open the https link, then "Add to Home screen".

## Files
- `index.html` layout · `css/app.css` design
- `js/camera.js` camera, mic, recorder, still · `js/aids.js` peaking/zebra/false color/scopes/guides
- `js/tools.js` settings registry · `js/app.js` controls UI

## Add a new feature
Open `js/tools.js` and add one line, for example:
`tg('FRAME','myflag','My option');` (toggle), `sel(...)` (dropdown), `rg(...)` (slider), `btn(...)` (button).
Value is stored in `CC.S.myflag`. To draw something on the viewfinder, read it in `js/aids.js`.
To add a manual control (new camera capability), add one object to the `P` list in `js/app.js`.

## Browser support
ISO / shutter / focus / white balance / zoom / torch appear only if the browser exposes them (Chrome on Android). Others show N/A.

## v2 extras (`js/extras.js`)
Presets (save/apply/share code), session gallery with share, slate file naming (PREFIX_S01_T03), spot meter, monitor looks,
real focus pull + zoom ramp, burst, 3-shot exposure bracket, pause/resume recording, pinch zoom, screen wake lock, haptics, clean monitor.

## v3 extras (`js/extras2.js`)
Clipping meter (HI/LO %), vectorscope with skin-tone line, 180° shutter, anti-flicker 50/60 Hz, base ISO, WB presets, auto-stop recording,
live file-size counter, microphone source picker, capture log with CSV export, keyboard shortcuts, fullscreen.
Note: recordings are buffered in memory until you stop, so use Auto-stop and a lower bitrate for very long 4K takes.

## v4 extras (`js/extras3.js`)
Sound trigger (clap = shutter), motion-triggered photos, long-press viewfinder to lock/unlock AE/AF/WB, teleprompter with auto-scroll on record,
audio limiter, selfie screen flash, peaking colors, more frame guides (3:2, 21:9, 1.85:1, 2:1), low-battery warning.

## v5 advanced tools (`js/extras4.js`)
RGB parade, focus score meter with peak hold (tap the viewfinder to reset), skin zebra (second orange band),
burn-in recording (time-of-day + run timecode, slate, monitor look, custom text; new BURN-IN tab, off by default so the feed stays clean),
shot markers while recording (◆ MARK or K key) with a CSV saved next to the clip, grey-card white balance, shutter shown as angle,
headphone monitoring with volume, dBFS peak meter, live preview fps (drops shown red), timecode display, and a CHECK tab pre-flight list.

Fixes in v5: shutter presses during the countdown no longer start a second recording; changing resolution, fps, lens or preset
while recording waits until the take ends; the torch stays on after a camera restart; an unsupported video format shows a message;
the sound trigger can be limited to photo mode.

## v6 cinema tools
**Colour & look** (`js/grade.js`, Settings → LOOK): import real `.cube` 3D LUTs (from DaVinci Resolve etc., also 1D), stored in the browser's
IndexedDB. Five built-in looks. LUT strength, before/after split, and WebGL2 lens effects: film halation, anamorphic streak flare
(blue / amber / neutral), vignette, chromatic aberration. The graded picture is recorded too ("Record with LUT & lens effects").
False colour can use stops (EL-zone style, 0 = 18% grey). Extra de-squeeze options 1.5× and 1.8×.

**Pro shooting** (`js/shoot.js`): SHOTS tab shot list (files named `PREFIX_S03_2B_T01.mp4`, CSV export). Digital clapperboard
(SLATE tab) burned into the first 2 s of each take, with a white flash and a 1 kHz beep for sync. Pre-record buffer
(CAPTURE → 2/3/5 s: keeps two recorders running so the take starts that much before you press). Rack focus queue A → B → C → D
(MOTION tab), optionally started automatically after the slate.

**Wi-Fi Director's Monitor** (`js/remote.js`, `director.html`, `js/link.js`, `js/qr.js`): Settings → REMOTE → Start director link.
The director scans the QR (or opens the link on a laptop), then the camera scans the director's QR (Chrome on Android) or the code is pasted.
The director gets the live picture plus REC / STOP, MARK, photo, tap focus, focus and zoom sliders, and the focus queue. WebRTC peer-to-peer:
no server; works best on the same Wi-Fi network. Needs the app on https (same as the camera).

Pipeline note: LUT recording, burn-in and the clapperboard re-draw each frame through a canvas, so 4K needs a recent phone.

## v7 CineCam Studio
**Phase A · Multi-camera hub** (`studio.html`, `js/studio.js`, camera side `js/studio-cam.js`, storage `js/store.js`):
open `studio.html` on the director's phone or laptop, tap **+ ADD CAM**, scan the QR with a camera phone's normal camera app
(it opens CineCam and joins), then scan the code the camera shows (Chrome on Android) or paste it. Up to 6 cameras (A–F).
- Live grid of all angles (proxy stream about 640 px / 600 kbps per camera; full quality is recorded on each phone).
- Tap a tile = program angle: that phone shows a red tally border. Keys 1–6 switch, Space = ALL REC, K = marker.
- **ALL REC / STOP ALL**: clocks are synced (round-trip pings); every phone starts at the same scheduled moment.
  Test result: within 2 ms on one computer; expect tens of ms over Wi-Fi, which the slate beep and editor audio sync correct.
- Files are named `PREFIX_S04_3C_T02_CAMB.mp4` on every phone; the live cut list and markers are saved per take.
- Clips transfer automatically to the hub after each take (WebRTC data channel) and are stored in the browser (IndexedDB).

**Phase B · Editor** (`editor.html`, `js/editor.js`, `css/editor.css`):
- Opens a studio take (angles placed by timestamps, live cuts as the first edit) or your own video files (up to 6 angles).
- **Sync angles by audio** (waveform cross-correlation, 5 ms steps; refuses when there is no clear match) and ±1 frame nudges.
- Multi-cam cutting: press A–F / 1–6 while playing to cut to that angle. Split, trim start/end, delete, undo, speed 0.25×–2×,
  transitions (cut, cross dissolve, dip to black), J/L audio offsets (with "audio follows the picture").
- Colour: exposure, contrast, saturation, temperature, 3D .cube LUT with strength.
- Audio: one master mic or audio-follows-angle, level, low-cut, 5-band EQ, compressor, noise gate, music track with
  ducking under dialogue, sound effects at the playhead.
- Export 16:9 or 9:16 (auto-centre on motion, or manual reframe per clip), 720p / 1080p, MP4 where the browser supports it.
  Export renders in real time (a 5-minute film takes 5 minutes); keep the screen on.
- Notes: needs WebGL2. Phones decode several angles at once, so 3–4 angles at 1080p is realistic on a phone; turn off
  "Play all angles" for long timelines. Noise reduction is a gate + low-cut, not an AI model.

## v8 · Easy to use, cinema looks, safe recording
**What changed for users**
- **Easy / Pro modes** (top bar). Easy shows only the essentials; Pro shows everything (ISO, shutter, scopes, slate, shot list…).
- **Telugu or English** (Settings → APP). Every option has a one-line explanation of what it does. A guide (`?`) opens on first use.
- **One-tap LOOKS** under the viewfinder: Natural, Cinema, Blockbuster, 5D portrait, Wedding, Vintage film, Moody, Golden hour,
  Vivid, Night clean, Black & white, with a Strength slider. Looks are applied to the preview, the recorded video and photos.
- **Quality badge** (top left, e.g. "4K · 30 fps"): Best / 4K / 1080p / 720p, 24/25/30/60 fps, auto bitrate, and what the phone really offers.
- **Speed check**: if the phone cannot render the chosen look at 4K fast enough, a banner offers 1080p before you record.

**Look engine** (`js/grade.js`, presets and colour in `js/looks.js`): WebGL2 multi-pass. Night noise reduction (temporal, motion-safe),
background blur (AI person mask via MediaPipe loaded from the internet the first time, else a lens-style blur around the focus point),
HDR-style local tone mapping with highlight roll-off, clarity, pro-mist glow, 3D LUT, contrast/saturation/warmth, film halation,
anamorphic streak flare, vignette, chromatic aberration, film grain and recorded cinema bars (1.85 / 2 / 2.39 / 2.76).
24 fps is output as true 24p even when the camera delivers 30.

**Recording safety** (`js/disk.js`): recordings are written piece by piece to the browser's private storage (OPFS) from a worker,
so long 4K takes do not run out of memory; one keyframe per second so data reaches storage every second. If the app is closed or
crashes during a take, the part recorded so far is offered in the gallery next time ("RECOVERED_…", kept 24 h).
Photos use the full photo resolution the browser offers (ImageCapture), then the active look.

**Editor**: the same looks (colour, HDR-style, grain, vignette, sharpness, cinema bars) and 4K export (upscaled with sharpening).

**Limits (browser apps)**: true HDR (10-bit), RAW and the phone camera app's own night / cinematic modes are not available to
browsers; 4K is used only when the phone gives it to the browser. The AI blur needs internet once (then it is cached).

## v9 · Slow motion, timelapse, stabilization, face tracking, dual camera, Log & colour wheels
**Modes** (strip above the shutter): PHOTO · VIDEO · SLOW-MO · TIMELAPSE (`js/modes.js`).
- **Slow motion**: switches the camera to its highest frame rate (60, or 120 where the browser offers it), records, then plays the
  take back 2× / 4× slower into a new `_SLOWMO` file at about 30 fps, keeping every captured frame. Sound is not kept in the slow file;
  the normal-speed file (with sound) is kept too unless turned off. Tested: 192 frames at 60 fps → 6.4 s slow file with the same 192 frames.
- **Timelapse**: one frame every 0.5–30 s (with the active look, at full quality), stored on disk, then turned into a 30 fps video.
- **Dual camera**: opens the second camera if the phone allows two at once (many phones do not; the app says so and turns it off),
  shows it in a corner (tap to move) and records it into the file.

**Stabilization** (`js/grade.js`): image-based digital stabilization. Each frame is matched against the previous one at 96×54
(±8 px search, sub-pixel), the camera path is smoothed and the shake is removed inside a 12% crop. Handles up/down/left/right shake,
not rotation. Tested on a synthetic shaky video: frame-to-frame shake 7.99 / 6.94 px → 0.87 / 0.77 px.

**Face tracking** (`js/face.js`): MediaPipe face detector (internet needed once, then cached) or the browser's FaceDetector.
A box follows the face; the camera's focus/exposure point (pointsOfInterest, where supported), the lens blur and the subject light
follow it. Manual focus is never overridden.

**Colour**: CineCam **Log** look (flat, for grading) with an exact inverse (**Log → Rec.709**) in the editor and as a downloadable
`.cube` for DaVinci Resolve / Premiere. **Colour wheels** (lift / gamma / gain, drag a dot; Pro mode) in the camera and the editor.
**Skin tone protection** keeps faces natural under strong looks. **Subject light** brightens and warms the person (AI mask, face box
or focus area) and slightly darkens the surroundings.
