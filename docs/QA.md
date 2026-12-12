# Birthday story review

[Watch the silent walkthrough](walkthrough.mp4) · [Desktop stills](after/desktop) · [Phone stills](after/mobile) · [Credits](ASSETS.md)

## What changed

The original site ran seven chapters. The unregistered third chapter was a “Coming Soon” screen with replay controls. Its replacement lets Tammana send a wish before the candles, read it again in her own gift and release it over the garden. Replay still lives at the end of the diary.

The audit found a sparse starfield at the entrance, independently managed chapter animations and resource loading, and a dependency on remote scripts. The new version uses the same React, TypeScript and Vite project. One clock drives the eight stages. WebGL renders active objects in front of illustrated scenery, with camera paths, light changes and directional reveals that reuse the previous frame. The foreground, interaction and camera all run in the browser. The review movie is separate from the application.

| Moment | Original Chrome capture | Revised Chrome capture |
| --- | --- | --- |
| Invitation | ![Original dark invitation](before/00-lock.jpg) | ![New illuminated gate](after/desktop/00-invitation.jpg) |
| Welcome | ![Original welcome](before/0a.jpg) | ![Welcome over the lake](after/desktop/01-gate.jpg) |

The original build was opened in Chrome and its seven active chapters visited. Only the two safe comparison frames above are included. Automated review replaces portrait and memory requests with solid swatches. This keeps personal photographs out of the evidence files. It checks layout and navigation while leaving the actual face framing unreviewed.

| Story beat | Desktop | Phone |
| --- | --- | --- |
| Gate and opening | [Opening lines](after/desktop/02-opening.jpg) | [Entrance](after/mobile/00-invitation.jpg) |
| Flight and constellation | [Flight](after/desktop/03-flight.jpg) · [Name in stars](after/desktop/03-universe.jpg) | [Universe](after/mobile/03-universe.jpg) |
| Wish | [Writing](after/desktop/04-wish.jpg) | [Writing](after/mobile/04-wish.jpg) |
| Ceremony | [Candles](after/desktop/05-candles.jpg) · [Celebration](after/desktop/05-celebration.jpg) · [Slice](after/desktop/05-sliced.jpg) | [Candles](after/mobile/05-candles.jpg) |
| Gifts | [Six notes](after/desktop/06-gifts.jpg) | [Two columns](after/mobile/06-gifts.jpg) |
| Garden | [Lantern](after/desktop/07-wish.jpg) · [Flowers](after/desktop/07-flowers.jpg) · [Stars](after/desktop/07-stars.jpg) | [Lantern](after/mobile/07-wish.jpg) · [Flowers](after/mobile/07-flowers.jpg) · [Stars](after/mobile/07-stars.jpg) |
| Keepsakes | [Prints](after/desktop/08-photos.jpg) · [Fireworks](after/desktop/08-finale.jpg) · [Diary](after/desktop/08-diary.jpg) | [Prints](after/mobile/08-photos.jpg) · [Finale](after/mobile/08-finale.jpg) |

Browser review led to changes in the cake exposure and cut trim, caption clearance, gift hit targets, lantern placement, density of the meadow, flower arrangement and strings above the photographs. Stills show different motion and graphics presets. The 46-second video is a time-compressed, silent edit of a local Chrome screencast with some frames held for readability. The tour advances the opening and uses Skip to exercise those controls. It does not show every line at its authored pace.

## Verification

- **Build and tests** — TypeScript and the Vite production build passed. All 22 original tests and six new tests passed. Checks include exact filename case and byte equality of the 13 served personal photographs against the project originals.
- **Desktop Chrome** — The production walkthrough used a 960 × 600 viewport, full motion and Low after entering settings. It covered wrong and valid invitation input, pause and resume, mute and unmute, next and skip, the asteroid and Escape, wish entry and recall, switching lights, mouse drag to cut and interactive fireworks.
- **Touch emulation** — Chrome at 390 × 844 completed the journey in reduced motion using both Low and Medium, and in full motion on Low. The browser test uses real touch events on the controls, including the assisted cut.
- **WebGL disabled** — Completed the illustrated route from entry to replay. Each capture asserted that fallback mode remained active, including the [gift controls](after/fallback/06-gifts.jpg) and [garden](after/fallback/07-flowers.jpg).
- **Microphone** — One run simulated a refusal and continued manually. Another passed an oscillator stream through the browser’s audio analysis and confirmed that the test track ended. No physical microphone was activated.
- **Personal content** — Completed the six gift messages and Ajay sequence, lantern, five moon taps, six flower messages, all five full-size views, shared photo, finale, letter, five diary pages and replay. The hero gift and lantern were checked against the submitted wish.
- **Error checks** — Successful tours reported no page exceptions, console errors or HTTP responses at or above 400. Chrome logged a shader precision warning during environment initialization. The application stayed in WebGL mode on the WebGL tours.

## Cost and limitations

The production entry script is about 84 kB gzip. The dynamically imported Three.js and scene bundle is about 205 kB gzip, 783 kB minified. Vite flags that chunk at its default 500 kB limit. The seven environment files total about 2.36 MB. The app chooses the relevant aspect ratio and warms upcoming scenes and photographs.

An instrumented 36-interval sample at the candle scene measured about 60 animation callbacks per second on this host at 960 pixels of render width with Low selected. It does not measure sustained GPU throughput or frame pacing across all chapters. Automatic quality considers software rendering, CPU count and pointer type. Each preset limits pixel ratio, particle count and shadow resolution. Render resolution also responds to frame time. Reduced motion holds settled frames, and hidden tabs suspend playback.

The distant buildings, trees, haze and lake reflections are baked into the artwork. Foreground meshes are procedural. The reflection probe uses Three.js RoomEnvironment. There is no imported Blender world, full volumetric simulation, screen-space ambient occlusion or live water simulation. Fireworks use CPU motion and a single GPU point buffer. Sound cues are synthesized, and the fireworks respond to music energy alongside a timed sequence.

Physical phones, Safari, real breath sensitivity, installed speech voices, speaker mix, repeated long-session memory usage and sustained performance on different GPUs remain unverified. Read the [privacy and deployment notes](../README.md#delivery-and-privacy) before sharing a build. No deployment was performed.
