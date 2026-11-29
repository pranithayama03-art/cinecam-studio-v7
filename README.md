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
