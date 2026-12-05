# Accessibility

The interface targets [WCAG 2.2 Level AA](https://www.w3.org/WAI/WCAG22/quickref/).
These changes and automated tests are not a certification of full conformance.

## Implemented safeguards

- Skip link, named navigation, main landmark, route titles and focus management (2.4.1–2.4.3).
- Native modal dialogs isolate background content, keep keyboard focus inside, close with Escape,
  and return focus to the opener. Confirmation dialogs initially focus Cancel (2.1.1, 2.1.2, 2.4.3).
- High-contrast text and control boundaries, visible focus, 44px control targets, narrow-screen
  reflow, reduced motion and forced-colors support (1.4.3, 1.4.10, 1.4.11, 2.4.7, 2.5.8).
- Labelled form fields, personal-data autocomplete, linked instructions, accessible password
  visibility controls and announced/focused errors and status messages (1.3.5, 3.3.1, 3.3.2, 4.1.3).
- Explicit pagination and normal keyboard-accessible video actions. Cropping supports directional
  buttons as an alternative to dragging (2.1.1, 2.5.7).
- Creator-supplied WebVTT captions, descriptive transcripts and audio-described video links.
  Existing video records remain readable without a database migration.

## Video content review required

In the dashboard, expand **Accessibility details** below each uploaded video. Paste synchronized
WebVTT captions, choose the language code, add a descriptive transcript, and link an HTTPS
version with audio description if the main audio does not convey meaningful visual information.
Save and preview the public video before publishing. Review accuracy, timing, speaker identification,
important sounds, visual descriptions, player usability and flashing content. A transcript does not
replace synchronized captions or the audio description required at Level AA. Existing recordings
must be reviewed and supplemented by their owners; code changes cannot supply accurate captions.
The legacy featured-video slot is separate from uploaded-video records and also needs content review.

## Verification

Use Node 24 (`nvm use`), .NET 10, and Python 3:

```sh
npm ci --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
python3 -m unittest discover -s backend/tests -v
DOTNET_CLI_HOME=/tmp dotnet build Seminar.Web/Seminar.Web.csproj
```

The frontend suite uses axe-core for WCAG-tagged semantic rules and interaction tests for forms,
dialogs, route focus, pagination, caption tracks and transcripts. jsdom cannot evaluate visual
contrast/layout or native browser focus containment; those require browser review. Test actual
media with captions enabled, keyboard-only operation, VoiceOver/Safari and NVDA/Firefox, 200% text
zoom, 400% page zoom / 320 CSS-pixel reflow, user text spacing, reduced motion and forced colors.

For an isolated local mock preview, run the .NET backend with `Backend__ApiBaseUrl=''` and
`Backend__UseMockFallback=true`, and set `DEV_API_TARGET=http://127.0.0.1:5098` for Vite.
Do not use mock authentication in production.
