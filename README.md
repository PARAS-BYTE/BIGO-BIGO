# Starlight Birthday Orbit

A personal eight-chapter birthday story for Tammana. Open a moonlit gate, fly through a field of stars, send a wish to the sky, share a cake and turn six flowers into a constellation. The last pages hold the original photos, a letter and the keepsake diary.

[Visual comparison and QA](docs/QA.md) · [Artwork and credits](docs/ASSETS.md) · [Silent Chrome walkthrough](docs/walkthrough.mp4)

## Run locally

Use a current Node.js 22 LTS release and npm. The install flags match the existing Vercel configuration.

```sh
npm ci --legacy-peer-deps
npm run dev -- --host 127.0.0.1
```

Visit [localhost on port 3000](http://127.0.0.1:3000). Open the story with the existing date-based invitation. The first gesture enables audio. The top controls pause playback, mute the mix or open settings. English narration is opt-in and requires a local device voice. The system reduced-motion preference is honored on entry.

- Click or tap the guide to continue. The opening and flight have skip controls. The circled asteroid holds a memory.
- The wish can be left blank. A typed wish appears in Tammana’s gift and the floating lantern. Reloading or replaying clears it.
- Turn on the lights. Choose **Tap to blow** or **Use microphone**. Microphone access requires localhost or HTTPS. The site only measures signal amplitude and closes the input on pause, lights off, a successful blow or chapter exit.
- Drag down to slice the cake, press Enter on the cut control or choose **Cut for me**. Open all six gifts. In the garden, release the lantern and visit each flower. Try the moon five times.
- Open the hanging photographs, visit the shared selfie and read the letter. In full-motion WebGL mode, click the sky for extra fireworks. **Seal & Replay** returns to the gate.

## Personalize and maintain

| File | Responsibility |
| --- | --- |
| [src/config.ts](src/config.ts) | Names, captions, notes, flower messages, secret, letter, dates and soundtrack |
| [src/engine/storyLogic.ts](src/engine/storyLogic.ts) | Chapter order, date validation, opening beats, quality presets and firework patterns |
| [src/engine/chapterManager.ts](src/engine/chapterManager.ts) | Single animation clock, phase changes, pause, selected notes and microphone lifetime |
| [src/engine/cinema.ts](src/engine/cinema.ts) and [stage.ts](src/engine/stage.ts) | WebGL resources, preloading, compositing, camera, light rig, picking and accessible screen targets |
| [src/chapters](src/chapters) | Chapter-specific geometry, camera shots and choreography |
| [src/engine/audioManager.ts](src/engine/audioManager.ts) and [voiceEngine.ts](src/engine/voiceEngine.ts) | Ambient score, local recording, synthesized effects, analysis and local speech |
| [src/engine/diary.ts](src/engine/diary.ts) and [src/ui](src/ui) | Keepsake copy and accessible React controls shared by WebGL and illustrated modes |

The staging is authored for five friends plus Tammana, one Ajay gag, six reasons and five prints plus the shared photo. When replacing portraits, keep the lowercase name and uppercase `.PNG` extension. Update the validation rule separately if changing the birthday. For review, the existing `?chapter=N` bookmark accepts 0 through 7 after normal entry. The sequence is gate, opening, universe, wish, cake, gifts, garden and memories. The previously skipped story slot now holds the wish, so old numeric bookmarks from the cake onward move up one.

## Checks

```sh
npm run lint
npm test
npm run build
npm run test:browser -- --motion
npm run test:browser -- --mobile
npm run test:browser -- --fallback
```

The browser suite uses Playwright Core, installed Chrome and a local Vite preview of the last build. Set `CHROME_PATH` for a nonstandard executable. Run the tours one at a time. Add `--microphone` to exercise a synthetic audio signal and track release, or `--measure` to sample animation frame intervals at the cake. The default test simulates permission denial. The test browser substitutes purple swatches for all personal photo requests and saves screenshots under ignored `qa/screens/`. The website itself always references the real images.

## Delivery and privacy

`npm run build` produces `dist/` for the existing [Vercel configuration](vercel.json). Serve from the site root. No backend, API key, remote font service or runtime CDN is needed. The password screen is part of the invitation. It stores the date and unlock flag in session storage and **does not protect the files in a hosted build**. Anyone able to access a public deployment can request those files directly. Keep distribution private and use hosting access controls if confidentiality matters.
