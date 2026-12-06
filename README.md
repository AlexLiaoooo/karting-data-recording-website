# Kart Data

[![CI](https://github.com/AlexLiaoooo/karting-data-recording-website/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AlexLiaoooo/karting-data-recording-website/actions/workflows/ci.yml)

A mobile-first, local-first web application for recording competition karting tyre data, chassis setup, performance and driver feedback at the circuit.

**Live website:** [Open Kart Data](https://karting-data-recording-website.vercel.app)

## User guide

- [中文用户操作手册](USER_GUIDE.zh-CN.md)

## Design notes

- [`DESIGN.md`](DESIGN.md) is the living design document for the whole app, with a change log.
- [`PROJECT_REVIEW.md`](PROJECT_REVIEW.md) records the 4 October 2026 review, local fixes, remaining findings and verification limits.
- [karting-tools-notes](https://github.com/AlexLiaoooo/karting-tools-notes) holds the design history: the original Track Map Notebook architecture note, the wider karting tools idea backlog, and dated UI screenshots. Where it and `DESIGN.md` disagree, `DESIGN.md` is current.

## Current features

- Event → Session → Run record hierarchy.
- Cold/hot tyre pressure and temperature for all four corners.
- Before Run shows cold tyres and chassis setup; After Run puts hot tyres first, followed by
  lap times and driver feedback. The selected view is saved with the Run and survives reopening.
- The Session list shows each Run's phase and offers a direct hot-reading shortcut for the
  latest unfinished Run. Switching views preserves both sets of readings; hot inputs show
  their cold references and calculated gains.
- Kart setup guide in **Track tools** and inside each Run. It covers 12 driver symptoms and
  track conditions in English and Simplified Chinese, with checks, a single test to consider,
  what to compare next, and links to the relevant chassis, tyre, and racing references.
  [Open the Simplified Chinese guide directly](https://karting-data-recording-website.vercel.app/zh/setup-guide).
- Setup experiment journal: link a baseline Run, record what changed and what you expected
  before going out, then add the outcome on return. Search past experiments from Home,
  reopen either Run, or compare the linked pair with both sets of conditions beside the result.
- JSON backups retain experiment notes and baseline links. CSV appends Run IDs, baseline IDs
  and all three notes to the existing Run table. Copies start with no inherited experiment.
- Session timeline and charts: follow fastest/average laps, each tyre's pressure gain, cold/hot
  temperatures and gearing across successive Runs. A chronological timeline highlights recorded
  setup/cold-pressure changes and lets you open a Run or compare it with the previous one.
- Charts show missing readings as gaps, preserve genuine zero/negative temperature or gain
  readings, and offer a values table. Longer Sessions scroll horizontally within the chart.
- Returning-to-track briefing from an Event or Session: the previous visit's last recorded
  setup and tyre pressures, Event/Session/track notes, surface-specific reference notes, and
  condition-specific gearing and pressure history together. Uses the exact saved Layout;
  excludes current/future Events, labels unfinished records, and works with saved data offline.
- Kart-specific chassis setup fields.
- Tyre-set history from Home: name each set, record its compound/model and starting usage,
  assign it to Runs, and follow completed laps and explicitly recorded heat cycles across Events.
  Retiring preserves history; Run comparisons show the recorded tyre age before each outing.
- Mechanic handover card from any Run: preview and download local PNG images containing
  conditions, tyre age/readings, setup, performance, recorded changes and feedback. Long cards
  continue on additional pages, with device file sharing offered where supported.
- Fast driver debrief from any Run: record a short voice note offline, listen before saving,
  then replay or download the original audio. Each Run holds one note of up to one minute / 2 MB.
  Replacement drafts preserve the previous note until saved; removal requires confirmation.
  Unsaved recordings stay clearly marked and prevent accidental in-app navigation. No transcription.
- Data-logger photo capture from any Run: take or choose a JPEG/PNG/WebP photo, preserve its
  original bytes, and read labelled fastest lap, lap count and peak RPM on the device. All
  suggestions start unchecked; saving applies only readings explicitly selected after review.
  Conflicting/unlabelled values stay blank, with manual entry, cancellation and safe replacement.
- Component-life notebook from Home: name engines, chains, sprockets and brakes, assign installed
  parts to Runs, and track completed laps plus starting usage. Record/edit service history at a
  lifetime lap counter, choose your own lap interval, and see near-due/due or incomplete counters.
  Retirement preserves history; Run corrections/deletions recalculate usage without rewriting services.
  Open component/service forms show Not saved and protect Back, source-Run navigation and
  refresh/close. Save or explicitly cancel every open form before leaving; changing records
  cannot silently replace an unfinished draft.
- Performance and driver feedback recording, including the maximum RPM seen on the data logger.
- Gear ratio derived from the two sprockets rather than stored, so it cannot disagree with them. It updates live under the fields in the Run editor and appears in the comparison, the saved setup templates and the CSV. A comparison reports the change as a percentage and in words — "-7.7% longer" — since which way 6.67 to 6.15 went is the only reason to show it.
- Lap times in either notation: 52.400 or 1:02.500. Both are read wherever a lap is counted, and a lap the app cannot read says so beneath the field rather than being dropped in silence.
- Runs can be named from the run heading, edited in place, and the name follows the run through the session list, the comparison pickers and saved setup templates.
- Create a blank Run, duplicate the previous Run, or copy any historical Run's values. Cold tyre readings and chassis setup carry across; hot readings, lap times, RPM and feedback start blank, so nothing is inherited as though it had been measured.
- Compare any two Runs on record, from different Sessions and different Events, across every performance, tyre, setup and feedback field with differences highlighted. Each column names the Event and Session it came from, because two Runs from different Events are both "Run 01". The table opens with what each Run ran in, and a comparison between a dry Run and a wet one is flagged as not like for like beside the lap delta, since that delta says little about the setup.
- Before Run's Cold tyres section opens with what pressures have done at this circuit in today's condition: each axle's past gain and the one Run nearest today's track temperature. Marked as not a recommendation, and it never offers the Run being edited as its own comparison.
- Automatic IndexedDB saving without an account. Pending writes are flushed when the app is backgrounded, so an edit made just before the phone is pocketed is not lost to a debounce timer that never fires.
- One editing tab per browser origin. Other tabs wait and retry automatically; every save and
  restore checks ownership in the same transaction as its record changes. A resumed stale tab
  pauses, retains its open forms and offers export of its in-memory records before reloading.
- App updates wait while current sessions remain open. Each worker reads its own build cache;
  a notice asks you to finish saving, save/cancel forms, then close all Kart Data tabs and reopen.
  An update never forces a reload of an open form or recording.
- Versioned JSON backup/restore with confirmation, including tyre sets and Run assignments.
  Saved debrief audio and logger source photos are embedded with their Run; components and
  service history survive the same atomic restore.
  Excel-ready CSV exports contain Events/Sessions/Runs, Track reference markers, Session track
  observations, and an additional tyre-set inventory when sets exist. The Run table includes
  assignment, heat-cycle status and recorded usage before each Run.
  Audio columns describe recording time, duration, type and size; audio bytes stay in JSON.
  Photo columns contain metadata, and installed-component columns retain IDs/names. When parts
  exist, CSV adds component inventory and service-history tables. Image bytes stay in JSON.
- CSV prefixes formula-like names, notes, IDs and other text with an apostrophe inside the
  quoted field, including leading whitespace/control characters and full-width formula
  prefixes. Valid finite signed decimals in measurement/count columns keep their original
  precision: a temperature of `-4.50` stays numeric, while a name of `-5` is protected as text.
  Stored records and full JSON backups keep the original text. Some spreadsheet imports may
  display the apostrophe; removing it or saving/reopening CSV may change interpretation.
  This follows the text-prefix approach described by [OWASP](https://community.owasp.org/attacks/CSV_Injection),
  which explains that no CSV convention works universally across spreadsheet applications.
- Backup validation checks nested records, unique IDs, map coordinates and image metadata while supporting older backups.
- Failed startup reads pause editing and autosaving, with retry and validated-backup recovery. Restore commits all records and images together before reporting success.
- Optional language/theme storage failures fall back to choices kept for the current page;
  settings errors do not block recording or either theme control.
- Run lap counts use the same nonnegative whole-number rules as tyre/component usage.
  Invalid text stays saved for correction, with an input warning, and cannot distort Session
  totals. Missing counts and totals above the safe integer range are clearly flagged.
- Save failures remain visible on every screen, with retry and full export of the current in-memory records. Pending saves cannot overwrite a newer restore.
- Full-backup reminders after the first records and every seven days after export, with a 24-hour dismissal and export history in settings.
- Reusable chassis setup templates.
- Explicit confirmation for cascading Event, Session and Run deletion.
- Shared keyboard-accessible dialogs for recording forms, Run copying, setup templates,
  Track Library and confirmations. Native modality blocks background interaction; Tab and
  Shift+Tab stay inside, Escape cancels, and focus returns to the opener or the new toolbar.
  Delete/restore prompts begin on Cancel. A running restore cannot be dismissed.
- Editable Event and Session details. A Session can record its own track condition and temperatures where it ran in something different from the rest of the Event, such as a wet heat on a dry day; left blank, it inherits the Event's. The Session's condition decides which reference note a map marker shows trackside, and it is what the CSV exports for that Session.
- One-tap ambient temperature lookup using the device location and Open-Meteo, with manual entry retained as a fallback.
- Light and dark display modes with system-theme detection and a locally remembered manual toggle. The built-in maps carry no theme of their own, so they follow the toggle rather than the device setting.
- English and Simplified Chinese, switched from a button in every top bar and remembered in the browser. Dates follow the chosen language. Record values stay in English so data does not change with the interface.
- Integrated Track Map Notebook with reusable Tracks and Layouts, uploaded map images, pinch/ctrl-scroll zoom and pan, permanent In/Mid/Out/Brake/Gas/Others marker notes, general notes per Layout, and Session-specific observations.
- Uploaded maps retain the encoder's actual PNG/WebP/JPEG type. Legacy PNG maps with an
  incorrect WebP/JPEG label recover on startup or backup restore while retaining bytes and notes.
- Numbered corner labels on every built-in circuit map, in lap order. A marker can be placed on a corner by name instead of aiming at the map, and can still be tapped anywhere for anything between corners.
- A marker placed on a corner stores the corner rather than a copy of its label, so renumbering a circuit renames every marker on it. A name typed by hand takes precedence and is never overwritten.
- Optional saved Track Layout selection on each Event and direct Track notes access from its Sessions.
- Each circuit Layout lists the gearing run there before, assembled from past Runs rather than typed again: every sprocket pair with its ratio, the Runs on it, the best lap and highest RPM seen, the conditions, and when it was last used. Matched on the Event's saved Layout only, never its track name, so a Run is never attributed to a Layout it was not run on.
- Each circuit Layout also shows what its tyre pressures have done: each axle's cold-to-hot gain as a range and a mean, grouped by the condition the Session actually ran in, with every Run listed by track temperature. It describes what happened and says on screen that it does not recommend a pressure.
- Full JSON backup/restore includes Track Maps, markers, Session observations and embedded map images.
- Built-in circuits added from a picker in the Track Library: PF International, Whilton Mill International, Kart Silverstone Grand Prix, Buckmore Park and Clay Pigeon Raceway. Each map is a generated schematic based on OpenStreetMap raceway geometry with ODbL attribution in the UI. The start/finish line and the direction arrow are each drawn only where that detail is actually known: Kart Silverstone's lap is a reconstruction with an owner-supplied anti-clockwise direction and no start line recorded anywhere, so it shows the direction, omits the start, and says so in the track note.
- Installable iPhone/PWA shell with Apple touch icons, in-app instructions and offline caching in production.
- Static production output suitable for Vercel.

## Local development

Use Node.js 24, as recorded in `.nvmrc` and used by the GitHub checks.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Development and production builds first prepare same-origin OCR files under `public/ocr/`
from the pinned Tesseract.js engine and English model. This generated folder is ignored by Git;
the build includes it in the offline cache. Licenses are copied alongside it. Recognition adds
worker/model files to the initial cache download, so let the app load online before a circuit day.

## Preview the production build locally

After `npm ci`, stop the development server and run:

```bash
npm run build
npm start
```

Open the local address printed in the terminal, normally [http://localhost:3000](http://localhost:3000).
This serves the generated `out/` website, including its service worker and offline OCR assets.
The launcher reports missing or incomplete output with instructions to build first. It skips
the preview server's online update check, so an existing build can be previewed without internet.

To choose a separate local address:

```bash
npm start -- --listen tcp://127.0.0.1:4197
```

If a port is already occupied, the server may choose another; use its printed address.
Browser records belong to an exact origin: changing `localhost` to `127.0.0.1` or changing
the port gives you a separate local data store. Keep the same address for your test records,
or transfer them using a full JSON backup. The live website has its own browser storage too.

This preview serves an existing build and does not watch source edits. After editing, rebuild
and reload. Use `npm run dev` for development with live updates.

## Verification

```bash
npm run lint
npm test
npm run build
```

GitHub runs these checks after a clean `npm ci --no-audit --no-fund` installation on
pushes to `main` and pull requests targeting `main`. The workflow uses Ubuntu 24.04 and
Node.js 24; the production build also checks TypeScript and prepares the offline OCR files
and generated service worker. Only npm's download cache is reused, so installed dependencies
still come from the committed lockfile on every run.

Open [CI in GitHub Actions](https://github.com/AlexLiaoooo/karting-data-recording-website/actions/workflows/ci.yml)
to see results, inspect a failed step, or start a manual run with **Run workflow**.
New commits cancel older runs for the same branch or pull request. This workflow reports
check results; requiring a successful check before merging is a separate repository setting.

`npm test` runs Vitest against the data layer and recovery controls — the parts where a silent bug costs recorded
data rather than looking wrong:

- **Backup round-trip** (`lib/track-map/backup.test.ts`) — events, tracks, layouts, markers
  and visits restore unchanged, map image bytes survive exactly, backups predating Track
  Maps still restore, and malformed files are rejected instead of partially applied.
- **CSV export** (`lib/csv.test.ts`, `lib/csv-cell.test.ts`) — the three core tables, optional tyre-set/component inventories
  and component service history, correct column counts, computed
  pressure/temperature gains left blank wherever the app's screens show none (a mistyped 0
  pressure included), the UTF-8 BOM, and escaping of quotes, commas and line breaks in
  free-text notes. Formula-like text is protected across every section, signed decimal
  measurements retain precision, malformed measurement expressions stay text, and original
  records/JSON round trips remain unchanged. A settings-button integration check in
  `lib/storage-ui.test.ts` inspects the downloaded Blob, filename and unchanged backup history.
- **Storage** (`lib/database.test.ts`) — the version 1 to 2 schema upgrade preserves existing
  records while adding the Track Map stores, deletions do not reappear on reload, and app
  data stays separate from Track Map data. Corrupt reads fail safely, and forced clone errors
  or transaction aborts roll back all five stores during restore.
- **Save ordering** (`lib/save-queue.test.ts`) — serialized writes, errors that persist until
  the failed collection is saved successfully, and no premature Saved status during debounces.
- **Editing ownership** (`lib/writer-session.test.ts`, `lib/storage-ui.test.ts`) — simultaneous
  claims, expiry/takeover, stale app/map/restore rejection with original image bytes preserved,
  save/takeover races, draft retention, local-copy backup, fresh loading after retry, Strict Mode
  cleanup and release only after exit saves complete.
- **App updates** (`lib/service-worker.test.ts`, `lib/service-worker-updates.test.ts`) — complete
  precaching without forced activation, reads scoped to the worker's own build, cached HTML
  during rollout/offline use, waiting-update notices and registration/listener cleanup.
- **Recovery controls** (`lib/storage-ui.test.ts`) — blocked startup, retry, save-error notices,
  atomic restore timing, recovery from blocked startup, and backup export/reminder controls.
- **Dialogs** (`lib/modal.test.ts`, `lib/track-map/dialogs.test.ts`, `lib/storage-ui.test.ts`) —
  field/safe-action focus, both Tab boundaries, Escape cancellation, disabled controls during
  restore, focus restoration after screen changes and Strict Mode replay. jsdom models native
  open/close calls; production-browser checks verify real modality and background inertness.
- **Run recording** (`lib/run-recording.test.ts`, `lib/storage-ui.test.ts`) — old records infer
  their view without changing measurements; explicit phases survive backup round-trip; switching
  views preserves tyres, setup and results; Session shortcuts target the latest unfinished Run;
  completed/copy workflows keep their correct status and blank new results; strict lap totals,
  incomplete/overflow reporting and accessible input warnings preserve legacy text and valid zero.
- **Preferences** (`lib/preferences.test.ts`, `lib/language-preferences.test.ts`,
  `lib/theme-preferences.test.ts`) — denied reads/writes, unavailable APIs, startup, language
  notifications, both theme controls and manual choices across system appearance changes.
- **Map image formats** (`lib/track-map/image-processing.test.ts`, `lib/database.test.ts`,
  `lib/track-map/backup.test.ts`) — actual PNG/WebP/JPEG encoder output, null/invalid output,
  recovery of legacy PNG fallback labels, byte-preserving backups and persisted repairs.
- **Backup reminders** (`lib/backup-reminder.test.ts`) — weekly timing, one-day dismissal,
  corrupt preferences and unavailable preference storage.
- **Setup experiments** (`lib/experiments.test.ts`, `lib/storage-ui.test.ts`) — validated notes
  and baseline links, backup/CSV preservation, Session condition overrides, missing baselines,
  phase switching, journal search, linked comparisons and cross-Event navigation.
- **Session timeline** (`lib/session-timeline.test.ts`, `lib/storage-ui.test.ts`) — minute lap
  times, chart gaps, valid zero/negative readings, finite chart scales, deleted Run numbers,
  recorded changes, chart selection through edits/comparison, completion, and 24-Run Sessions.
- **Track briefing** (`lib/track-briefing.test.ts`, `lib/storage-ui.test.ts`) — exact Layout
  matching, date ordering, current/future exclusions, blank/incomplete setups, Session condition
  overrides, separated dry/wet histories, reference notes, missing Layouts, and return navigation.
- **Tyre sets** (`lib/tyre-sets.test.ts`, `lib/storage-ui.test.ts`) — legacy migration, validated
  assignments and starting usage, backup/CSV preservation, completed-only totals, incomplete lap
  history, chronological age before each Run, retirement, copies and comparison context.
- **Mechanic handover** (`lib/handover.test.ts`, `lib/storage-ui.test.ts`) — complete snapshots,
  named baseline selection, condition warnings, Unicode/long-note pagination, downloads,
  share cancellation/failure, image-generation recovery and retained accessible text.
- **Driver debrief** (`lib/driver-debrief.test.ts`, `lib/driver-recorder.test.ts`,
  `lib/debrief-playback.test.ts`, `lib/driver-debrief-ui.test.ts`, `lib/storage-ui.test.ts`) —
  exact audio backup bytes, malformed/oversized payload rejection, codec selection, microphone
  permission and release, late cancellation, background/time limits, draft review, replacement,
  removal, navigation guards, playback fallback, save retry and copies without inherited audio.
- **Logger photos** (`lib/logger-photo.test.ts`, `lib/logger-readings.test.ts`,
  `lib/logger-ocr.test.ts`, `lib/logger-photo-ui.test.ts`, `lib/photo-source.test.ts`,
  `lib/ocr-assets.test.ts`) — native image storage and portable backup bytes, legacy photo migration,
  preview URL allocation/release, bounded media validation, conservative labelled suggestions, no live/average
  values promoted to fastest/peak results, same-origin assets, cancellation, manual fallback,
  explicit selection and replacement/removal. Run integration also checks draft navigation and copies.
- **Component life** (`lib/component-records.test.ts`, `lib/component-life.test.ts`,
  `lib/component-life-ui.test.ts`, `lib/storage-ui.test.ts`) — migration, service/assignment
  validation, completed-only counters, interval boundaries, missing laps, overflow/inconsistent
  service counters, retirement, service editing/removal, metadata edits preserving new service
  history, backup reminders and source-Run return navigation; component/service draft guards,
  multiple simultaneous forms, explicit cancellation and guard release after saving.
- **Built-in maps** (`lib/track-map/built-in-maps.test.ts`) — corrected artwork replaces the
  copy already stored on a device, a map the user uploaded is never overwritten, marker
  positions survive the swap, and the asset size is read from the file's own viewBox. Also that
  every circuit in the registry is uniquely keyed, numbers its corners consecutively in lap
  order, keeps them inside the map and apart from each other, and points at a map file that
  exists and credits OpenStreetMap.
- **Markers and corners** (`lib/track-map/marker-corners.test.ts`) — a marker on a corner is
  named from the current corner list rather than from stored text, so it follows a renumbered
  circuit; a name typed by hand wins; and records written before corner numbers existed are
  matched back to their corner by position, never by the label, which after a renumber names a
  corner the marker is no longer on.
- **Generated maps** (`lib/track-map/generated-maps.test.ts`) — runs every circuit generator
  against its committed OpenStreetMap extract and asserts that the corner list it prints is still
  the one the registry ships, and that no built-in layout is left unchecked. Comparing the artwork
  would not catch this: a change to corner detection renumbers a circuit while leaving every SVG
  byte identical, because the numbers live in the registry rather than in the drawing.
- **Gearing** (`lib/gearing.test.ts`) — the ratio from free-text sprockets, including a zero front refused rather than divided by; which way a change is called shorter or longer; and grouping past Runs by sprocket pair, where 12/80 and 6/40 stay separate rows despite the identical ratio.
- **Lap times** (`lib/lap-time.test.ts`) — both notations read and written back, a seconds part of sixty or more refused as a mistyped clock reading, and a round trip through parse and format.
- **New Runs** (`lib/types.test.ts`) — a duplicated Run carries the cold tyre readings and leaves every hot field blank, copies rather than shares them, and inherits no lap time, RPM or feedback.
- **Session conditions** (`lib/conditions.test.ts`) — a Session with nothing of its own inherits everything from its Event, its own condition and each temperature override independently, and a blank or whitespace-only temperature counts as not recorded rather than as an empty reading.
- **Pressure gain** (`lib/pressure.test.ts`) — gain per corner and per axle, a zero pressure refused but a negative gain kept, a tyre temperature at or below zero accepted, dry and wet Runs kept apart, Runs ordered by track temperature, and a mean that is genuinely on the half rounded upwards despite binary arithmetic, reproduced from the same subtraction the app does.
- **Counted nouns** (`lib/format.test.ts`) — "1 layout" rather than "1 layouts", including zero,
  multi-word nouns and nouns that do not simply take an s.
- **Translations** (`lib/i18n.test.ts`) — reads the components and asserts that every string
  passed to `t()` has a Chinese translation, that placeholders survive translation, and that
  values written into records (`Full Layout`, `PF International`) are never translated.
- **Offline workers** (`lib/service-worker.test.ts`) — both the fallback and generated
  production worker preserve unrelated caches, use the saved shell on network/server failure,
  avoid caching error pages, and finish cache writes before their event ends.

The database tests use Node's cloneable Blob because jsdom's Blob does not survive
`fake-indexeddb` cloning. Backup tests use browser FileReader; real-browser checks verify
IndexedDB image bytes, late restore failure rollback, and startup/save recovery.

## Data ownership

Records are stored in IndexedDB in the current browser. There is no account or cloud synchronization in the first version. Export a JSON backup regularly, because clearing site data or losing the device/browser can remove the only copy.

Keep the downloaded JSON file outside the browser. The last-export timestamp records that
a download was started; the app cannot verify where you retained the file.

Only one tab can edit a given browser origin at a time. Waiting tabs open fresh records once
editing becomes free. Normal exits flush saves before releasing editing; a crashed or suspended
tab's claim expires after 20 seconds without renewal. If another tab takes over, the old tab
pauses and can export its own loaded in-memory records as a `kart-data-local-copy-…json` file.
This separate copy does not reset the backup reminder for newer records. Open form, photo and recording drafts remain
mounted but are not part of that backup; reloading discards those drafts. There is no automatic
merge or forced takeover. Separate browsers/devices still hold separate copies.

When an update is ready, finish saving and save or cancel open forms, then close every Kart Data
tab/window (including the installed app) and reopen. The current build remains available until
those sessions close; a simple refresh may keep the current build while a worker still controls
an open client. **For the first upgrade to these protections, finish/save and close all older
tabs once.** Already-running older code cannot gain the new ownership checks retroactively.
Real-browser checks covered two tabs, a frozen-tab takeover and two builds on the same local
origin; physical iPhone lifecycle behavior and a live production rollout remain unverified.

Audio notes remain local and are included in full JSON backups, which grow with saved recordings.
The app requests the microphone only after Record is pressed and releases it on stop, cancel,
backgrounding or view disposal. Recording requires a supported browser on HTTPS (or localhost
for development); existing notes remain downloadable if playback is unsupported. There is no
audio upload or transcription service. Real browser verification uses a synthetic microphone;
physical iPhone microphone/format behavior still needs device testing.

Logger photos are also local, with one original image per Run (up to 6 MB / 24 megapixels).
Images are stored as native Blobs, avoiding repeated copies of encoded image text during Run
edits. JSON exports encode the original bytes for portability; older inline photos migrate on
load. Preview URLs are released when their view closes.
Recognition uses English/numeric labels such as BEST/FASTEST, LAPS and MAX/PEAK RPM, and never
uploads a photo. Recognition can fail or misread a display: review against the image and select
each desired value before applying it. JSON keeps the source evidence; photo drafts need Save.
Browser checks use a synthetic logger image; real camera capture and actual display accuracy
still need field testing. Component reminders describe recorded laps against the interval you
enter; the notebook does not supply manufacturer intervals or estimate unrecorded use.

## Project workflow

The owner has authorized committing and pushing each small, self-contained change after its
relevant checks pass. This standing project preference is recorded in `AGENTS.md`. New features
outside an approved task still require approval.

## Deployment

The project is configured as a static Next.js export. The production build also generates a versioned service worker that precaches the exported application files. Connect the GitHub repository to Vercel and use the default Next.js build settings.
