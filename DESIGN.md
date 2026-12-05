# Karting Data Recording Website — Design Document

**Document status:** Implemented prototype v1.37 (committed and pushed to GitHub)
**Last updated:** 2026-12-06
**Deployment target:** Vercel
**Primary device:** Mobile phone  
**Initial storage model:** Local to the current browser/device, without user accounts

## 1. Purpose

Build a fast, trackside-first web application for recording competition karting data during practice and race events. The application should minimize the time and number of taps required to record tyre pressures, tyre temperatures, chassis setup, performance, and driver feedback.

The first version will be deliberately small and reliable. It will work without an account, preserve data on the current device, and remain usable when the internet connection at the circuit is poor or unavailable.

## 2. Product goals

- Open quickly on a phone and allow recording to begin immediately.
- Organize records using the hierarchy `Event → Session → Run`.
- Make it easy to add a new Run and reuse the previous Run's setup.
- Record tyre, chassis, performance, and subjective feedback data.
- Save edits automatically without requiring a manual Save button.
- Work offline after the application has been loaded or installed.
- Allow the user to export and restore their data without an account.
- Keep the source code portable and under the owner's control.
- Leave room for later cloud synchronization, team sharing, and analysis.
- Build reusable visual circuit knowledge with permanent map markers and Session-specific observations.

## 3. First-version non-goals

The initial release will not include:

- User registration or login.
- Automatic synchronization between devices.
- Shared team or mechanic access.
- Cloud database storage.
- Live timing integration.
- Automatic weather integration.
- AI-generated setup recommendations.
- Payment or subscription features.

These may be considered after the local-first workflow has been tested at real events.

## 4. Record hierarchy

The confirmed hierarchy is:

```text
Event
└── Session
    └── Run
```

Example:

```text
Event: Whilton Mill — 12 August 2026
├── Practice 1
│   ├── Run 1
│   ├── Run 2
│   └── Run 3
├── Qualifying
│   └── Run 1
└── Final
    └── Run 1
```

### Event

An Event represents a race meeting or testing/practice day at one circuit on one date or date range.

### Session

A Session represents an official or logical part of the Event, such as Practice 1, Practice 2, Qualifying, Heat 1, or Final.

### Run

A Run represents one outing on track within a Session. Setup changes and before/after tyre measurements are recorded at Run level.

## 5. Proposed first-version fields

The following fields are provisional defaults. They will be refined after the first real-world trial.

### 5.1 Event fields

- Event name.
- Circuit/track name.
- Start date.
- End date, when applicable.
- Event type: Practice, Test, Race, or Other.
- Weather summary.
- Ambient temperature in °C.
- Track temperature in °C.
- Track condition: Dry, Damp, Wet, or Mixed.
- Event-level notes.

### 5.2 Session fields

- Session name, for example Practice 1 or Heat 2.
- Session type: Practice, Qualifying, Heat, Pre-final, Final, or Other.
- Scheduled or actual start time.
- Track condition, ambient temperature and track temperature. Each is optional and inherits the
  Event's value when left blank, so they are only filled in for a Session that ran in something
  different, such as a wet heat on a dry day.
- Session notes.

### 5.3 Run identification

- Automatically generated Run number.
- Start time or recorded time.
- Number of laps.
- Optional run label.
- Option to duplicate the previous Run.

### 5.4 Tyre data

Tyres are displayed according to their physical position on the kart:

```text
Front Left (FL)     Front Right (FR)
Rear Left (RL)      Rear Right (RR)
```

For each tyre, the first version should support:

- Cold pressure.
- Hot pressure.
- Cold temperature.
- Hot temperature.

The first version will not divide tyre temperature into inner, middle, or outer readings. Each tyre has one cold temperature and one hot temperature.

Proposed initial units:

- Pressure: PSI.
- Temperature: °C.

Units should be treated as a configurable product decision, even if the first version initially defaults to PSI and °C.

Each reusable tyre set has an ID, name, compound/model, notes, starting laps and heat cycles,
retirement status and timestamps. Runs optionally reference a set and explicitly mark a recorded
heat cycle. Old Runs retain no assignment rather than inferring one from their measurements.

Starting usage describes use before the first Run recorded here. Derived totals add only completed
assigned Runs; unknown/invalid lap counts produce an incomplete-history warning. Heat cycles are
explicit records, never inferred from temperature or pressure. Editing/deleting a Run recalculates
usage. Copies keep the set identity, clear the cycle flag and begin with blank results.

### 5.5 Chassis setup

Proposed initial setup fields:

- Front track width or spacer configuration.
- Rear track width.
- Front ride height.
- Rear ride height.
- Front toe.
- Front camber.
- Caster.
- Axle type.
- Rear hub configuration.
- Front torsion bar setting.
- Seat stay configuration.
- Front sprocket/engine sprocket.
- Rear sprocket.
- Calculated or entered gear ratio.
- Wheel/rim type.
- Free-form setup notes.

These fields are deliberately provisional because no existing paper or spreadsheet setup sheet is available. The first track test will determine which fields are useful, missing, or unnecessary.

The following chassis fields are explicitly excluded from the first version because they are not applicable or not required for this kart:

- Rear camber.
- Rear toe.
- Seat position.
- Steering wheel settings.
- Stiffness setting.
- Rear anti-roll bar.
- Brake bias.

### 5.6 Performance data

- Fastest lap time.
- Average lap time, when available.
- Finishing position, when applicable.
- Number of laps.
- Optional result notes.

### 5.7 Driver feedback

The first version should allow quick structured feedback plus free text:

- Balance: Understeer, Neutral, or Oversteer.
- Grip level: Low, Medium, or High.
- Braking: Poor, Acceptable, or Good.
- Corner entry notes.
- Mid-corner notes.
- Corner exit/traction notes.
- General driver comments.

The exact labels and rating style will be adjusted after practical use.

## 6. Intended user flow

### 6.1 Opening the application

The home screen should prioritize immediate action:

- Resume the most recent active Event.
- Create a new Event.
- Open a recent Event.

### 6.2 Recording at the circuit

```text
Open or resume Event
→ Open the current Session
→ Tap “+ Run”
→ Optionally duplicate the previous Run
→ Enter pre-run tyre pressure and setup
→ Go on track
→ Enter hot pressure, tyre temperature, lap time, and feedback
→ Data auto-saves
→ Add the next Run
```

### 6.3 Reviewing data

The user should be able to:

- View all Sessions in an Event.
- Expand a Session to see its Runs.
- Open and edit any previous Run.
- Compare two Runs side by side.
- Identify what changed between the compared Runs.
- Export Event data for backup or later analysis.

## 7. Proposed screens

### Home

- Resume current Event.
- New Event button.
- Recent Events list.
- Backup/import access.

### Event view

- Event conditions and notes.
- Session list.
- Prominent `+ Session` action.
- Event options menu with a Delete Event action.
- Deleting an Event also deletes every Session and Run contained within it.

### Session view

- Session information.
- Run list with summary values.
- Each Run shows Before Run, After Run or Completed. A direct hot-reading action opens the
  latest unfinished Run in the After Run view, even if it was last left in preparation.
- Prominent `+ Run` action.
- Duplicate-last-Run option.
- Session options menu with a Delete Session action.
- Deleting a Session also deletes every Run contained within it.

### Session timeline and charts

- A Session action opens its charts and chronological Run timeline. The circuit and resolved
  Session condition/temperatures lead the page. Only Runs from that Session contribute.
- Chart controls select fastest/average lap times, four-corner pressure gain, four-corner
  tyre temperatures (hot or cold), or gear ratio derived from the recorded sprockets.
- Runs are ordered by their recorded number, oldest first, without inserting deleted numbers.
  The x-axis represents successive recorded Runs, not elapsed time. Missing/invalid readings
  have no point and break a line; isolated measured points remain visible. Unfinished Runs may
  contribute measurements and retain their recording status in the timeline.
- A values table exposes chart readings and links to the Run editor. Zero and winter tyre
  temperatures, zero/negative pressure gains and both lap-time notations remain valid.
- SVG charts use labelled axes, units, colour/dash legends and an accessible description/table.
  Longer Sessions scroll inside their own chart/table regions without widening the page.
- Timeline cards show lap summaries, gearing/RPM, feedback and experiment change/outcome notes.
  Expandable differences show setup/cold-pressure fields relative to the previous surviving
  Run, including newly filled or cleared fields. They describe the saved records, not causation.
- Users can open a Run or compare with its predecessor. Returning from editing, completion or
  comparison restores the timeline's in-memory chart/temperature selection and latest values.
- Everything is derived from existing records; no schema, backup/export or dependency changes.

### Returning-to-track briefing

- Event and Session actions open a read-only briefing for the Event's exact saved Layout ID.
  An absent/deleted Layout or invalid current start date explains what to correct. Free-text
  track names never substitute for Layout links; matching unlinked names are counted as a hint.
- Earlier Events are ordered by start date, then creation timestamp for same-day visits.
  Current/future Events, invalid dates and equal-time same-day ambiguities are excluded.
- The previous Event remains explicit even if it contains no Runs. Its last nonblank setup or
  cold-pressure record is chosen in Session creation order, then Run-number order; blank Runs
  are skipped. Source Session/Run, surface and recording status accompany all displayed values.
- Event and Session notes, Run comments and saved TrackVisit summaries/observations from the
  previous Event appear with their source context. Orphaned Session visits are ignored;
  missing Markers retain their observation text with an unavailable label. Corner labels resolve
  from the current Layout, with manually entered names retaining precedence.
- Reference notes follow the view's selected condition. Dry/Wet show their corresponding
  notes; Damp/Mixed show both, alongside general Track/Layout/Marker notes and instructions.
- Gearing and pressure summaries use only earlier Runs in the selected resolved Session
  condition. Counts, original readings, dates, lap/RPM context and nearest track temperature
  keep the history assessable. Unfinished records contribute saved values with clear labels.
- The view initially uses Event or Session conditions according to its entry point. Switching
  conditions does not write records; Back returns to that Event or Session. Data and notes
  remain available offline. No new storage schema, dependencies or recommendation model.

### Run editor

- Two large controls select Before Run and After Run; the selected view persists with the Run.
- Before Run contains cold pressures/temperatures and chassis setup, including templates and
  gearing. Past gains at the circuit appear here, marked as not a recommendation.
- After Run contains hot pressures/temperatures first, then performance and driver feedback.
  Each hot input shows its original cold reading and valid cold-to-hot gain.
- Tyres remain in the physical FL/FR/RL/RR layout, with 48px inputs and separate unit labels.
- Users can switch back to correct cold readings/setup without erasing hot readings or results.
- Completion remains separate from the recording view, with every measurement optional.
- Visible auto-save status and global save-error recovery remain active in both views.

An optional `recordingPhase: "before" | "after"` field uses the existing version 2 Run
schema. Older Runs infer After Run from completion, hot readings or results, and Before Run
otherwise; no measurements are rewritten. New blank and copied Runs always start Before Run.
JSON backups preserve the view. CSV measurements/comparisons retain their existing format.

### Setup experiment journal

- Home's Track tools includes a searchable journal of Runs with a baseline link or experiment
  notes, ordered by Run recording time, newest first. Empty entries do not create journal cards.
- A collapsible Setup experiment section is available in both Run views. Before Run records
  the baseline, what changed and what was expected; After Run adds what happened. Both views
  allow corrections to the preparation notes and preserve the outcome through switches.
- A baseline can come from any other Run, across Sessions and Events. Pickers identify the
  Event, Session, date, Run label, condition and circuit. A Run cannot link to itself.
- The journal shows baseline/test circuit, date, Session-resolved condition/temperatures and
  fastest lap. Its direction describes the recorded lap difference; it does not infer
  that a setup change caused it. Missing or invalid laps produce no numerical delta.
- Different conditions, circuits/layouts, or missing circuit names are flagged beside the
  result. Users can open either linked Run or enter the existing full comparison with the
  baseline first and test second. Back returns to the originating editor or journal.
- The optional version 2 Run field `experiment` contains `baselineRunId: string | null` and
  string fields `change`, `expectation`, `outcome`. Legacy Runs require no migration. A deleted
  baseline leaves the test's notes intact; a replacement can be selected or the link cleared.
- JSON backups preserve notes and links. CSV appends Run ID, Baseline Run ID and the three
  notes after existing measurement columns. New and copied Runs have no inherited experiment.

### Tyre-set history

Home's Track tools opens a library with add/edit, retire/reactivate and source-Run history.
Retired sets remain in historical records and appear in the Run selector only when already assigned.
Both recording phases expose the assignment and cycle checkbox. Usage before each Run is
derived in Event date order, then Session creation order and Run number; completed Runs alone
advance the counters. The library totals, Run context, comparison and CSV share this calculation.
Counters describe recorded usage, including starting usage, rather than estimating unrecorded use.

### Mechanic handover card

Every Run opens a read-only snapshot with Event/Session/Run identity and completion status,
resolved conditions, tyre set and age before this Run, all four tyre readings/gains, recorded
setup and ratio, performance, changes/experiment notes and driver feedback. Changes name their
source: an explicit experiment baseline, otherwise the previous Run in the same Session. A
missing explicit baseline stays missing; differing conditions/circuits carry a context warning.

Canvas creates PNG pages locally with no external rendering service. Text wraps at measured
width, including CJK and long words, and pages are bounded to 54 body lines. Each repeats the
Run/Session reference and page number. Individual page downloads remain available alongside
the all-pages button. Native file sharing appears only when supported; cancellation is normal,
and failure offers manual downloads. A readable text snapshot and image retry remain available
if rendering fails. Blob URLs are released when the snapshot changes or the view closes.

### Fast driver debrief

A Run's Fast driver debrief action opens a dedicated screen and returns to the same Run/view.
The driver can record for up to 60 seconds, review the take, then save or discard it. One saved
note belongs to each Run; replacement recording leaves it intact until Save is pressed. Saved
audio plays in both the debrief screen and the Run editor, is marked in the Session list, can
be downloaded in its original format, and is removed only after confirmation. Run measurements,
written feedback, completion and before/after phase are preserved. Copies begin without audio.

MediaRecorder captures audio only after an explicit request. Supported audio containers are
chosen at runtime (WebM, MP4, Ogg); stored MIME metadata excludes codec parameters. The controller
releases microphone tracks on stop/cancel/error/disposal, stops when backgrounded or at the
one-minute deadline, and rejects captures over 2 MB. Generation checks suppress late permission
grants and canceled conversion results. Denial/unavailable-device errors allow retry or text feedback.

Drafts are not persisted until Save. In-app Back stays on the screen during permission requests,
recording, processing or draft review; beforeunload requests a browser warning. The header says
Not saved for active/draft audio, and local-save errors retain their existing visible retry/export
controls. Backgrounding stops capture into a review draft; that draft must still be saved.

The optional Run field stores timestamp, duration, MIME type, byte count and a bounded base64
data URL. This deliberately uses the existing app save queue and atomic backup transaction,
with no new database version or separate orphaned assets. Validation checks metadata, base64
shape and decoded size before startup/restore. Full JSON includes original audio; CSV appends
only metadata. No network audio storage, speech recognition or suggested corner notes are added.

### Data-logger photo capture

Each Run opens a dedicated camera/file-picker screen. Accepted JPEG/PNG/WebP photos are bounded
to 6 MB, 24 megapixels and 12,000 pixels per edge. Native decoding verifies dimensions before
attachment. Source name, attachment timestamp, MIME type, dimensions, byte size and original
image Blob remain on that Run; copies start without evidence. Replacing a photo keeps the
previous one until Save, and confirmed removal leaves the Run's measured values intact.
Native Blob storage avoids repeated encoded-text copies during ordinary Run edits. JSON export
converts bytes to the compatible base64 photo representation; import and legacy startup migrate
it back to a Blob. Preview subscriptions allocate one local URL and revoke it on disposal;
image dimensions reserve the preview's aspect ratio before its source loads.

Recognition is requested explicitly and uses Tesseract.js 7.0.0 with its English model entirely
on the device. Build preparation copies the installed worker, all three LSTM device variants,
language data and license notices to same-origin public files included in the production cache.
No photo is uploaded. The job has cancellation, a one-minute watchdog and worker termination;
unavailable/failed recognition retains manual review. The original image is never replaced by OCR.

The parser accepts explicit BEST/FASTEST lap, completed-lap count and MAX/PEAK RPM labels.
Unlabelled, conflicting, average, last/current or minimum readings are not promoted to fastest
or peak fields. Every suggestion starts unchecked and is editable. Saving merges only checked,
validated fields with the source photo in one Run update; measurements, feedback and phase
otherwise remain intact. Photo-only saves are supported. Active/draft state is marked Not saved,
guards in-app Back, and requests beforeunload protection; slow photo loading can be canceled.

### Component-life notebook

Home opens reusable Engine/Chain/Sprocket/Brake records with name, notes, starting laps, optional
lap-based service interval, retirement and service history. The Run editor's collapsed Installed
components panel holds explicit component IDs. Copies carry these identities in a new array;
only completed assigned Runs add valid whole laps. Missing counts remain incomplete, and edits,
deletion or reassignment recalculate usage. No hours or unrecorded usage are estimated.

Service entries retain their ID, date, description and lifetime lap counter. The highest recorded
service counter is the maintenance baseline, regardless of entry order. Laps since service use
the current known lifetime total minus that counter. A counter above current usage or numeric
overflow is flagged instead of showing a fresh interval. Known usage at/above the interval is
due; otherwise missing lap history is incomplete. Due soon means remaining laps at/below 10%
of the interval (at least one lap). An empty interval disables interval reminders.

The notebook supports metadata changes, retirement/reactivation, service recording/editing and
confirmed service removal, plus links to source Runs returning to the notebook. Metadata saves
retain newly added service records and current retirement state. Retired parts remain in history
and the Run selector only when already assigned. Reminder intervals are entered by the owner.

The components collection defaults to empty for legacy data; optional Run links reference known,
unique IDs. Existing app/database/backup versions are unchanged. JSON retains every record and
photo; CSV appends photo metadata and installed IDs/names and adds inventory/service tables.
Restore confirmation reports component/photo counts; component-only records trigger reminders.

### Compare view

- Select any two Runs on record, from any Session or Event, grouped by Event and Session.
- Show what each ran in first: track condition, track temperature and ambient temperature.
- Show tyre measurements, setup and feedback side by side, highlighting what changed.
- Show the lap-time change and the gearing change as single figures, and flag a comparison between
  a dry Run and a wet one as not like for like.

### Data and settings

- Export all data.
- Export one Event.
- Import a backup.
- Unit preferences.
- Theme preference.
- Data deletion with explicit confirmation.
- Track Library management.

### Track Map Notebook

- Reusable Tracks and multiple Layouts.
- Built-in circuits, added from a picker in the Track Library: PF International (Full Layout),
  Whilton Mill (International), Kart Silverstone (Grand Prix), Buckmore Park and Clay Pigeon
  Raceway (Full Circuit). Each ships a generated OpenStreetMap-based schematic with lap-ordered
  corner labels; any other Layout can use a user-supplied, locally optimised map image.
- A built-in circuit already in the library is listed as added and cannot be added twice.
- Built-in Layouts are stamped with a key and an artwork version. Records without a map are
  backfilled on app startup and out-of-date artwork is replaced; a map the user uploaded is
  never overwritten.
- Built-in map attribution and the ODbL licence link are shown beneath the map.
- Zoom and pan on mobile and desktop: pinch to zoom on touch, ctrl or cmd with the wheel on a
  pointer device, plus the on-screen zoom controls. The point under the fingers or cursor
  stays put as the zoom changes.
- In, Mid, Out, Brake, Gas and Others markers: the phases of a corner, the two pedal inputs,
  and a catch-all for anything that is neither.
- Permanent general/dry/wet reference notes, and general notes for the Layout as a whole.
- Optional saved Layout on each Event.
- Session-specific observations that never overwrite permanent notes.
- Gearing used at the Layout: each sprocket pair with its ratio, the Runs on it, best lap, highest
  RPM, conditions and when last used, assembled from past Runs.
- Pressure gain at the Layout: each axle's cold-to-hot gain as a range and a mean, grouped by the
  condition the Session ran in, with every Run listed by track temperature. It describes what
  happened and does not recommend a pressure.
- Both histories count only Events that chose this Layout; Events naming the track without one are
  counted and explained rather than attributed to a Layout they may not have run on.

## 8. Interaction and visual principles

- Mobile-first and portrait-first.
- Large touch targets suitable for use at the circuit.
- High contrast for outdoor sunlight.
- Use the selected **Option B: daylight engineering notebook** visual direction.
- Use a warm white or very light grey background with restrained blue accents.
- Use dark, highly legible text and clean engineering-style data cards.
- Light theme is the first-version default because trackside sunlight readability is the priority.
- A dark theme may be added later, but it is not required for the first version.
- Numeric inputs should open an appropriate numeric keypad.
- Minimize typing by using sensible defaults, choices, and duplication.
- Never require every field before allowing a record to be saved.
- Auto-save after changes and show a clear saved/saving state.
- Show the Event, Session, and Run context clearly at all times.
- Confirm destructive actions such as deleting a Run, Session, or Event.
- Destructive actions must state which nested records will also be deleted and require a second explicit confirmation.
- Preserve partially completed entries if the page closes unexpectedly.

## 9. Local data and offline behavior

### Local persistence

The first version will store structured records in the browser on the current device. No account is required.

Expected behavior:

- Closing and reopening the application preserves data.
- Refreshing the page preserves data.
- Updating the deployed application should preserve data when the domain remains unchanged and the data format remains compatible.
- A different browser or device will not automatically contain the data.
- Clearing browser/site data may remove the records.
- Private/incognito browsing must not be used for permanent records.

### Editing ownership and updates

One tab edits each browser origin. Before loading records, it claims a short-lived IndexedDB
lease in the existing `app` store, separate from the `primary` record and all JSON exports.
Every app/map save and restore checks the owner and renews the lease in its own write transaction.
Waiting tabs retry and load fresh records only after acquiring ownership. Renew every five
seconds; expire after twenty. Normal page exits flush queued saves before releasing the claim.
Suspended stale tabs cannot save after another owner takes over. They keep mounted forms behind
a blocking recovery notice and can export their loaded in-memory recorded data as a separately
named local copy, without updating shared full-backup history. Draft form/media state
is not included in that export, and reload discards it. There is no merge or force-takeover UI.

Service workers wait for natural activation after old clients close. Navigation and assets read
only the current worker's cache, retaining the old HTML and assets while a newer build waits.
The update notice asks the user to finish saving, save/cancel forms, close all tabs/app windows
and reopen. No forced reload or activation message is sent. On the first upgrade to these
protections, close old tabs once: already-running legacy code has neither the ownership checks
nor the new cache policy. This applies within one browser origin, not across devices.

### Backup and recovery

Because there is no cloud account, backup is a first-version requirement rather than an optional enhancement.

- JSON export will provide a complete restorable backup.
- JSON import will restore a compatible backup.
- CSV export will provide human-readable tables for spreadsheets and analysis.
- Import must validate the file before replacing or merging data.
- Validate nested records, unique IDs, field values, map coordinates and owning map references,
  retaining supported legacy fields and historical observations of deleted Events/Sessions.
- Block editing and autosaving after a failed or invalid startup read. Offer retry and a
  validated backup restore without clearing the database.
- Restore Events, templates, tyre sets, Tracks, Layouts, visits and map images in one IndexedDB transaction.
  Wait for active saves first and cancel older debounce callbacks. Show success after commit;
  failure must preserve the previous stored data and current in-memory records.
- Serialize saves within the page. Keep collection-specific failures visible on every screen
  until retry succeeds, and allow exporting the current in-memory records even after a save fails.
- Remind users with records to export a full backup initially and seven days after the last
  export, with a 24-hour dismissal. Keep export history in optional localStorage preferences.
- Multi-tab editing still needs a separate coordination or conflict policy.

### Offline use

The application should be installable as a Progressive Web App where the device/browser supports it. Once loaded, the core interface and local data functions should continue to work without a network connection.

## 10. Technical direction

This section records the current direction, not an irreversible implementation decision.

- Source code stored locally in this project folder.
- Git used for version history after explicit initialization.
- Private GitHub repository used as the remote source repository.
- Vercel used for preview and production deployments.
- Mobile-first client-side web application.
- TypeScript for maintainability and safer data changes.
- IndexedDB browser database for local structured records.
- PWA support for installation and offline use.
- No server database or authentication in the first version.

The first implementation uses Next.js 16, React 19, and TypeScript. It is configured as a static export, so the initial release does not require server rendering or backend functions.

Future cloud features should prefer portable standards and services where practical. Platform-specific services should only be introduced when they provide a clear benefit.

## 11. Deployment workflow

Proposed development and release process:

1. Maintain this design document as the agreed product reference.
2. Produce a low-detail mobile wireframe.
3. Confirm the main recording workflow.
4. Create the local application project.
5. Implement and test the first usable version locally.
6. Test mobile layouts, auto-save, offline behavior, and recovery.
7. Initialize Git after explicit approval.
8. Create/connect a GitHub repository after explicit approval.
9. Run appropriate checks, then commit and push each small, self-contained change under the owner's standing authorization in `AGENTS.md`.
10. Connect the repository to Vercel.
11. Use Vercel preview deployments for review.
12. Publish the approved production version.
13. Conduct a real trackside trial and revise this document.

## 12. First-version acceptance criteria

The initial release is successful when:

- A new Event, Session, and Run can be created on a phone.
- Multiple Runs can be recorded within a Session.
- The previous Run can be duplicated and edited.
- Four-corner tyre pressure and temperature data can be recorded.
- Chassis setup, lap time, and feedback can be recorded.
- All changes save automatically.
- Records survive refresh and browser restart in normal browsing mode.
- The application remains usable without a network connection after initial setup.
- Two Runs can be compared.
- Data can be exported, deleted, and restored from a valid backup.
- The layout remains usable in bright, trackside conditions.
- A deployment update does not unintentionally erase existing local records.

## 13. Open decisions

The following decisions remain open and should be resolved before or during the first prototype:

- Final product name and icon.
- Default language and whether bilingual support is required.
- Final pressure and temperature units.
- Exact kart chassis setup fields and terminology.
- Whether pressures and temperatures need timestamps.
- Whether pre-run and post-run conditions should be separate form stages.
- How Run comparison should select and display differences.
- The precise frontend framework and supporting libraries.

Resolved:

- CSV export uses a single file containing three labelled tables — Events/Sessions/Runs, Track reference markers, and Session track observations — separated by a blank row. Experiment IDs and notes append to the Run table without moving existing measurement columns.
- CSV formula-like text receives an apostrophe prefix inside the quoted field. Explicit
  numeric columns allow only complete finite signed decimals to bypass that prefix; stored
  records and JSON backups retain the original text. See v1.33 for scope and import limits.

## 14. Future expansion candidates

Possible later phases include:

- Saved setup templates.
- Custom user-defined setup fields.
- Trend charts and tyre-temperature visualizations.
- Cloud backup and device synchronization.
- User authentication.
- Driver, mechanic, and team roles.
- Shared live Event data.
- Weather and track-condition integrations.
- Timing-system import.
- Photo and document attachments.
- Setup-to-performance correlation analysis.
- AI-assisted observations and recommendations.

## 15. Change log

Newest first. Four entries were renumbered on 2026-09-22 to make that true: two version numbers
had each been used twice and two were never used, so the list read 1.8, 1.7, 1.6, 1.5, 1.11,
1.16 … 1.9. The dates were always right and are unchanged; only the numbers moved. What was v1.5
and v1.6 of 2026-08-19 is now v1.9 and v1.10, what was v1.9 is now v1.11, and what was v1.11 is
now v1.12.

### Implemented prototype v1.37 — 2026-12-06

- Added a bilingual kart setup guide under Home → Track tools and a modal shortcut inside
  the Run editor. The shortcut returns the driver to the same Run and feedback.
- Twelve topics cover corner entry, mid-corner, exit, track and tyre conditions, and issues
  that warrant a mechanical inspection. Each gives a check, a possible test and what to
  compare on the next Run. The guide uses the existing setup experiment journal for recording.
- The content ships with the app for offline reading. Its external links point to the
  original references for chassis fitment, model-specific baselines, and tyre guidance.
  These include the [CRG chassis tuning manual](https://nhka.net/wp-content/uploads/2018/02/crg-setup-guide.pdf),
  the [Birel ART OK setup sheet](https://www.birelart.com/public/karts/modelli/pdf/2/setup%20kart%20OK.pdf),
  [MG Tires](https://mgtires.com/en/pneus-de-kart/sm2), Comet Kart Sales and TKART.

### Implemented prototype v1.36 — 2026-10-29

- Implemented both larger review follow-ups approved together: competing-tab protection and
  safe app updates. IndexedDB lease checks share a transaction with all app/map writes and
  atomic restores, so takeover and saves cannot both win. No schema-version or backup-format
  change is needed. Metadata remains separate from application records.
- A shared editing boundary acquires before hydration, handles Strict Mode cleanup, renews
  while active, retries waiting openings and pauses on renewal failure or stale-write errors.
  Forms stay mounted on conflict. Recovery exports the loaded local recorded snapshot as a
  separately named copy without resetting shared backup history; it never
  writes that snapshot over another tab. Closing flushes queued saves before release;
  abnormal suspension/termination uses a 20-second expiry fallback.
- Both workers share one runtime template, fully precache before installation completes,
  omit forced activation, and scope cache reads to their own build. Cached navigation stays
  on that build while the next worker waits. A translated update notice announces waiting
  versions and explains closing all clients after saving; no open page reloads automatically.
- Verification: all 641 tests across 45 files, lint, type checking and production build pass.
  New tests cover simultaneous claims, stale app/map/restore writes and image-byte retention,
  renewal/release, save-versus-takeover races, blocked startup/retry, retained form drafts,
  exit flush ordering, unread-snapshot export prevention, ownership changes during backup
  preparation, waiting workers and update-listener cleanup. Full backups recheck ownership
  before updating shared backup history; a lost owner can still download a separate copy.
  [GitHub CI also passed for the completed implementation](https://github.com/AlexLiaoooo/karting-data-recording-website/actions/runs/40711741844).
- Isolated production-browser checks used two tabs and synthetic events. The second tab was
  blocked, then automatically acquired after freezing the first. Both saved events survived;
  the resumed old tab paused and retained its unsaved form. With build A open, a distinct
  build B installed and waited; both caches survived, A's cached HTML and draft stayed intact,
  and A remained usable offline at 390px. Closing all old tabs activated B, removed A's cache
  and retained both records. Chinese waiting/recovery screens fit at 320px; no application
  runtime exceptions were reported.
- Physical iPhone/PWA lifecycle behavior, real storage exhaustion and a live deployment
  rollout remain unverified. Close pre-upgrade tabs once; legacy code already running cannot
  be retrofitted with ownership checks. Broader screen refactoring and dependency advisory
  review remain separate work.

### Implemented prototype v1.35 — 2026-10-23

- Applied approved review option 8 with `.github/workflows/ci.yml`. Pushes to `main`, pull
  requests targeting `main` and manual workflow runs perform a clean lockfile installation,
  lint, the full Vitest suite and the production build on Ubuntu 24.04. The build also checks
  TypeScript, prepares same-origin OCR assets and generates the service worker.
- `.nvmrc` records Node.js 24 for both local development and the hosted job. The official
  checkout/setup-node actions are pinned to full commit hashes. Only npm's download cache
  is reused; `npm ci --no-audit --no-fund` installs from the lockfile each time.
- The job has read-only repository permissions, disables checkout credential persistence
  and Next telemetry, and has a 15-minute timeout. New commits cancel superseded runs for
  the same branch or pull request. No deployment credentials or personal browser records
  are used by this workflow.
- README links a live `main` status badge and explains results, manual runs and local commands;
  the Chinese guide explains how to view checks. Required checks before merging remain a
  separate repository setting; this change reports results without altering that policy.
- Verification: clean local installation, all 618 tests across 43 files, lint and production
  build passed. Workflow YAML, triggers, action inputs/pins and documented commands were
  checked. The first actual [GitHub-hosted run](https://github.com/AlexLiaoooo/karting-data-recording-website/actions/runs/39812812831)
  also passed every step in 1 minute 17 seconds. Push execution is verified; no separate
  pull request or manual run was created to test those configured triggers. No dependency
  audit, physical-device test or live deployment check was performed in this follow-up.

### Implemented prototype v1.34 — 2026-10-21

- Applied approved review option 7: `npm start` previews the static `out/` export through
  pinned development dependency `serve` 14.2.6, replacing the incompatible `next start`.
  Production hosting and the `output: "export"` build remain unchanged.
- The small Node launcher requires nonempty `out/index.html` and `out/sw.js`, otherwise exits
  with instructions to run `npm run build` first. It disables the server's registry update
  check and clipboard changes, and forwards command-line options such as `--listen`.
- README documents development versus production preview, rebuilding after source edits,
  the default address and an explicit loopback port. The server may select another available
  port when busy; use the address printed by the server. Browser storage
  is separate for each hostname/port, including local preview versus the live site.
- Verification: all 618 tests across 43 files, lint, type checking and production build pass.
  Both the default address and a custom loopback address served the built homepage/worker.
  All 48 production resources (47 precached entries plus the worker) matched build bytes;
  missing page/asset/source paths returned 404 and OCR WebAssembly used `application/wasm`.
  Isolated missing-output, missing-worker and empty-worker cases exited with build guidance.
- The production browser registered an active worker with all 47 entries cached. At 390px,
  an offline reload showed the app, opened/closed a form, had no horizontal overflow and
  reported no runtime exceptions. No user records were edited. Live deployment, physical iPhone
  behavior and a two-build service-worker update handoff were not tested.

### Implemented prototype v1.33 — 2026-10-17

- Applied approved review option 6 to CSV export. A shared cell serializer quotes every
  field, doubles embedded quotes, and prefixes formula-like text beginning with `=`, `+`,
  `-` or `@`, their full-width variants, or leading tab/newline controls. It also inspects
  past leading whitespace/control characters. The prefix is an apostrophe within the cell,
  following the text-prefix convention documented by [OWASP](https://community.owasp.org/attacks/CSV_Injection).
- Protection covers Event/Session/Run names and notes, feedback, experiments, IDs, source
  filenames, linked tyre/component names, map reference/observation text, inventories and
  service records. A numeric-looking name such as `-5` receives text protection too.
- Explicit measurement/count columns retain complete finite signed decimals, including
  scientific notation and original trailing zeros. This includes temperatures, gains,
  performance, numeric chassis dimensions/angles/sprockets, usage counters and media sizes.
  An expression such as `-2+3` fails that numeric exception and receives text protection.
  Existing BOM, CRLF separators, table order, column widths and empty cells remain intact.
- CSV generation does not mutate records. JSON backups retain the original text and restore
  it unchanged; exporting again after a JSON round trip produces the same CSV. CSV remains
  for viewing/analysis, not backup restoration.
- Verification: 618 tests across 43 files, lint, type checking and production build pass.
  Regression tests include multilingual/full-width prefixes, whitespace and controls, quotes,
  commas, embedded blank lines, every export section and numeric preservation. A rendered
  settings-button test inspects the CSV download Blob, filename and unchanged backup history.
- Spreadsheet applications may display the apostrophe or alter interpretation during import,
  prefix removal or CSV re-save/reopen. No universal spreadsheet guarantee is claimed.
  Physical Excel/Numbers/LibreOffice import and a live deployment were not tested this turn.

### Implemented prototype v1.32 — 2026-10-16

- Applied approved review option 5 through a shared native `<dialog>` wrapper. Event/Session
  forms, Run copy, setup save/apply, Track/Layout editors, built-in circuits, all record/map
  deletions and full-backup confirmation have named modal boundaries.
- Native `showModal()` blocks background interaction, with explicit Tab/Shift+Tab boundary
  cycling. Escape dismisses through the existing close/cancel action. Fields receive initial
  focus in forms; delete/restore confirmations start on Cancel. Long restore summaries keep
  their structure rather than becoming a single description; short deletion consequences use
  `aria-describedby`. These choices follow the [WAI modal-dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
- On close, focus returns to the original control. Removed, disabled, inert or unfocusable
  openers fall back to the current toolbar after the new screen commits. Strict Mode replay
  cannot steal focus from a reopened dialog. Browser testing exposed the unfocused-opener case
  and it received its own regression check and fix.
- A busy restore disables both actions, rejects native Escape cancellation, and keeps focus
  within the modal while its transaction completion is pending. Existing atomic restore,
  recovery, validation and save ordering are unchanged. Native CSS resets retain the existing
  mobile sheets and centered confirmations; closed dialogs are hidden before activation.
- Verification: 583 tests across 42 files, lint, type checking and production build pass.
  Real-browser checks covered field focus, safe Cancel, both Tab directions, Escape, native
  background focus blocking and return focus across the recording, template and map dialogs.
  A deliberately delayed identical synthetic restore recorded native Escape being prevented
  while busy, then finished with Home toolbar focus. English/Chinese 320px and English 390px
  dialogs fit, including the focused Cancel control; offline dialog opening also worked.
- The initial shared-helper checkpoint was pushed before its test-composition lint error was
  collected. The next checkpoint corrected it; the subsequent full checks pass. Physical
  iPhone keyboard/VoiceOver behavior and a live deployment remain unverified.

### Implemented prototype v1.31 — 2026-10-16

- Applied approved review options 1–4 in small committed/pushed checkpoints.
- Map optimization records the encoder's actual PNG/WebP/JPEG MIME type. Legacy PNG Blobs
  labelled WebP/JPEG recover on startup and full-backup restore; the corrected label persists
  without changing bytes, geometry, markers or notes. Other metadata mismatches remain invalid.
- Optional language/theme reads and writes catch unavailable storage. New choices stay in
  memory for the page session, including manual appearance choices across system changes and
  both the main and Track Library theme controls. IndexedDB recovery behavior is unchanged.
- A shared component-form registry protects every open component/service editor. Not saved
  remains visible, Back and source-Run navigation stay guarded, and refresh/close gets a browser
  warning where supported. Same-editor replacement/removal controls cannot discard its draft.
  Saving or canceling one form releases only its guard; other open forms remain protected.
- Session lap totals now share tyre/component whole-lap parsing, flag missing/invalid counts
  and safe-integer overflow, and retain the recorded text. A linked, translated Run-input warning
  explains invalid values. Blank entries and zero remain allowed; saving/completion stay flexible.
- Verification: 565 tests across 40 files, lint, type checking and the production build pass.
  Real production-browser checks confirmed denied preference reads/writes, both theme controls,
  language switching, simultaneous drafts, Back protection, lap correction and 390px layouts.
  A forced PNG encoder fallback uploaded successfully; deliberately restoring the old wrong label
  recovered and persisted the PNG metadata, reopened the 1600px map and survived offline reload.
  The downloaded JSON retained all 88,895 map bytes exactly, service history and the corrected
  12-lap Run. No browser runtime errors were reported.
  Physical iPhone behavior remains outside this local-browser check.

### Implemented prototype v1.30 — 2026-10-13

- Implemented approved options 9 and 10: on-device logger-photo review and component-life
  notebook with installed-part assignments, service history and lap-based reminders.
- All 531 tests across 36 files, lint and production build pass. The generated worker caches
  47 files including local OCR assets. Production dependency audit is clear after compatible
  Sharp 0.35.5 and source-map-js patches during OCR preparation.
- Real browser recognition of the synthetic image returned 48.321, 12 and 15800 online and
  offline. All suggestions were unchecked; applying only laps preserved blank lap/RPM fields.
  The JSON download retained all 48,699 source-image bytes exactly, two component links and
  one service entry. Restoring the identical isolated test backup reopened the photo and history.
  The final native-Blob migration retained the original byte count, reopened the image and
  recognized it offline; storage, portable backup bytes and preview URL lifecycle have regression tests.
- Completed Run usage produced engine 112 laps / 8 remaining (near due) and chain 32 / 0 (due).
  Service at 112 reset engine service usage to 0 / 120 remaining. Retirement and service history
  survived offline reload. 390px English / 320px Chinese layouts fit; controls measured at least
  48px and browser runtime errors were empty. Inspected counters received a separate layout fix.
- The component-only reminder omission was corrected after its failed integration check; the
  subsequent full suite passed. Small changes were committed/pushed individually, with README,
  design and Chinese guide updates and inspected screenshots.
- Recognition accuracy on actual logger photographs and physical phone camera/file-format
  behavior remain field-testing limits. The image stays available for manual correction.

### Implemented prototype v1.29 — 2026-10-12

- Implemented approved option 8: fast offline driver debrief with recording, review/save,
  playback, original-file download, safe replacement and confirmed removal.
- Existing JSON storage/backups preserve audio bytes; CSV exposes metadata and restore
  confirmation reports audio count. Old Runs remain compatible; copies inherit no recording.
- All 454 tests across 27 files, lint and production build pass. The subsequent unsaved-header
  correction passed its 42 related tests and another build. React and full-flow reviews checked
  local recording → saved Run → IndexedDB → reload → playback/download/backup boundaries.
- An isolated Chromium browser with a synthetic microphone recorded and decoded a real WebM
  note. Download and full JSON export matched the original 42,920 audio bytes exactly, and the
  real backup confirmation reported one recording; restoring the identical synthetic backup
  reopened its playable audio. Offline
  reload/reopening and replacement/discard worked; 390px English / 320px Chinese layouts fit,
  actions measured 48px, and browser runtime errors remained empty. Physical iPhone recording
  remains a device-testing limit; audio format/permission failure paths have automated coverage.
- Updated README/design and the Chinese guide with inspected screenshots. Small coherent
  changes were individually checked, committed and pushed under the owner's requested workflow.

### Implemented prototype v1.28 — 2026-10-11

- Implemented approved options 6 and 7: tyre-set history and mechanic handover cards.
- Tyre sets support starting usage, per-Run assignment/heat cycles, completed-only totals,
  recorded age in comparisons, retirement and compatible JSON/CSV exports. Existing records
  and backups remain readable without guessing tyre identities or cycles.
- Run snapshots export local PNG pages with conditions, tyre/setup/performance details, named
  changes and feedback; supported devices offer file sharing. Long notes are preserved across
  pages and rendering failure retains text with retry.
- All 401 tests across 23 files, lint and production build pass. An empty isolated browser
  restored synthetic records, verified totals, retirement across reload, edited lap/cycle
  persistence in IndexedDB, source-Run return navigation, 390px English / 320px Chinese layouts,
  offline reopening and actual PNG downloads. English/Chinese exported images were inspected;
  native sharing request, cancellation and failure are covered by mocked interface tests.
- Updated the guide with inspected screenshots and an exported sample. Each coherent step
  was committed and pushed under the standing project workflow.

### Implemented prototype v1.27 — 2026-10-11

- Implemented approved option 5: returning-to-track briefing with the previous visit's setup,
  pressures and notes, condition-specific reference notes, gearing and pressure histories.
- Exact Layout matching excludes current/future Events and unlinked track-name matches.
  Blank Runs are skipped and unfinished setups retain their status; no records are rewritten.
- All 366 tests across 21 files, lint and production build pass. Isolated browser verification
  restored a five-Event sample through the app, checked exclusion and dry/wet separation,
  Session overrides, unchanged saved conditions, 390px English / 320px Chinese layouts,
  48px condition controls, offline reload/reopening, and empty browser runtime errors.
- Updated the guide with inspected briefing screenshots and documented matching/ordering.
  Each completed step was committed and pushed using the standing project workflow.

### Implemented prototype v1.26 — 2026-10-10

- Implemented approved option 4: Session lap, pressure-gain, cold/hot-temperature and gearing
  charts, chart values tables, and chronological Run cards with recorded setup/pressure changes.
- Preserved missing-data gaps, zero/negative readings, minute-format laps and original Run
  numbers. No new persisted fields or third-party chart dependency were introduced.
- Added Run opening and predecessor comparison with chart selection retained on return.
- All 346 tests across 20 files, lint and production build pass. Isolated browser verification
  covered sample restore, chart switching, corrections and comparison, persisted lap edits,
  offline reload/reopening, Chinese at 320px with 48px controls, and horizontal scrolling to
  Run 24 without page overflow. Browser runtime errors were empty.
- Updated the guide with checked chart and timeline screenshots. Each verified step was
  committed and pushed using the standing project workflow.

### Implemented prototype v1.25 — 2026-10-09

- Implemented approved option 3: setup experiment journal with optional baseline links,
  preparation/expectation/outcome notes, search and direct linked Run navigation/comparison.
- Showed Session-resolved conditions, circuit/date context and recorded fastest-lap change,
  with explicit notices when the Runs are not like for like. Blank laps remain unknown.
- Preserved older records and deleted-baseline notes; copied Runs start fresh. Full JSON
  backups preserve journal entries and CSV appends linkable IDs and notes.
- All 332 tests across 19 files, lint and production build pass. Isolated browser checks
  verified baseline creation → copied test → preparation notes → outcome → completion →
  reload → journal, then offline editing/comparison/reload/search. Chinese controls at 320px
  and English at 390px fit without horizontal overflow; browser runtime errors were empty.
- Updated the guide and captured the checked journal view. Each completed step was committed
  and pushed under the project's standing workflow preference.

### Implemented prototype v1.24 — 2026-10-09

- Implemented approved option 2: preparation and return recording views with persistent phase,
  preserved readings when switching, hot-reading cold references/gains and larger touch targets.
- Added Session phase labels and a direct return shortcut for the latest unfinished Run. Blank
  Run labels follow the highest surviving Run number, including after deletion.
- Kept legacy records/backups compatible, measurement fields optional, completion separate and
  copied Runs in preparation with no inherited hot readings or results.
- All 315 tests across 18 files, lint and production build pass. Isolated mobile browser checks
  verified Event → Session → Run creation, preparation/setup, hot readings/results, reload and
  reopening, offline feedback/completion/copy, and Chinese controls at 320px without overflow.
- Updated the user guide with Before/After Run screenshots. Each tested step was committed and
  pushed using the project's standing workflow preference.

### Implemented prototype v1.23 — 2026-10-06

- Implemented the approved data-protection package: nested backup validation, blocked startup
  recovery, atomic restore, visible save failures with retry/export, and weekly backup reminders.
- Retained support for version 1/2 app backups, missing legacy RPM/templates fields, old marker
  types, and historical notes whose Event or Session has since been deleted.
- Added storage failure, abort/rollback, save ordering, reminder and UI recovery tests. All
  298 tests across 17 files, lint and the static production build pass. Isolated mobile browser
  checks verified failed writes, successful retry/reload, blocked startup, backup recovery,
  unchanged image bytes and export history. Physical iOS and real disk exhaustion remain untested.
- Recorded the owner's standing preference in `AGENTS.md`: check, commit and push each small,
  coherent change. Broader proposed features still need approval.

### Implemented prototype v1.22 — 2026-10-04

- Fixed local Event dates/export filenames, Run numbering after deletion, and lap-time
  rounding at minute boundaries.
- Kept decimal tyre readings visible on mobile by moving their units below the inputs.
- Used existing Chinese translations for Session marker prompts, bounded weather fetches,
  and delayed download Blob cleanup until the browser can start the download.
- Limited service-worker cleanup to Kart Data caches, waited for cache writes/activation,
  and kept the saved app available during server errors as well as offline.
- Repaired the dependency lockfile and patched Next/eslint-config-next to 16.3.8. Declared
  Sharp 0.35.4 explicitly for icon generation. Added regression tests for these correctness
  and caching fixes. The full review and verification limits are in `PROJECT_REVIEW.md`.

### Implemented prototype v1.21 — 2026-09-25

- **One gain calculation.** A tyre's cold-to-hot gain was computed three ways: in `lib/pressure.ts`
  for the Layout page and the Run editor, and separately in the CSV export and in the comparison.
  The two copies counted readings the library refuses, so a mistyped 0 cold pressure exported and
  compared as a gain of 12.50 while every other screen ignored it, and a hot pressure of only a
  space was read as zero. Both now call `pressureGain`, and a new `temperatureGain` beside it,
  which keeps its positivity check off because a tyre can be at or below 0 °C on a winter morning.
- **The comparison writes a gain as the other screens do.** It used two decimals, so one Run's
  front-left read +2.50 PSI there and +2.5 on the Layout page. It now uses `formatGain`, signed to
  one decimal. Nothing finer is lost: the cold and hot readings sit in the rows above, as typed.
- **The CSV keeps its format.** Two decimals and unsigned, which a spreadsheet reads as a number;
  only which readings count has changed.

### Implemented prototype v1.20 — 2026-09-24

- **The comparison shows what each Run ran in.** Since v1.17 it could reach other Events and since
  v1.18 each Session knows its conditions, but the comparison showed neither, so two Runs could be
  compared with nothing saying one was wet. A Conditions group now leads the table, highlighted
  where the two differ, because it decides whether anything below it is comparable.
- **A dry-against-wet comparison says so.** Beside the lap delta it reads "Not like for like: Wet
  against Dry". In the test data that sits under a −10.700 s delta, which would otherwise read as a
  large gain from a setup change. Only the condition is flagged; where a temperature gap stops being
  comparable is a judgement, and dry against wet is not.
- **Past pressure gain where cold pressures are set.** The Run editor's Tyres section opens with each
  axle's gain at this circuit in today's condition and the single past Run nearest today's track
  temperature, named to its Run number. It says "not a recommendation", this being the screen where
  a figure is likeliest to be taken as one.
- **Nearest by temperature, kept literal.** `closestByTemperature` returns one real Run, not a
  weighted blend or a prediction; a tie goes to the more recent. The Run being edited is excluded,
  or it would become its own comparison once its hot pressures were in; other Runs from the same
  Session stay, since Run 1 is the best guide to Run 2.
- **One axle summary for both screens.** `PressureAxles` is shared by the Layout page and the Run
  editor so the same Runs cannot read differently on each. It now judges whether a range is worth
  showing on the figures as displayed: gains of 0.55 and 0.60 had produced "+0.6 to +0.6 psi".
- Section 7's Compare view entry still described a single-Session comparison of tyres and setup,
  and is rewritten.

### Implemented prototype v1.19 — 2026-09-24

- **Pressure gain at a circuit.** A section beneath the gearing history on each Layout answers
  "what did the pressures do here last time" from Runs already recorded. Each axle's cold-to-hot
  gain is given as a range and a mean with the number of Runs behind it, and every Run is listed
  with its four corners.
- **Describes, does not prescribe.** The idea backlog's rule for this tool is to show patterns and
  comparable Runs and not to claim a correct pressure until there is enough of the driver's own
  data. There is no target, no fitted line and no recommendation, and the section says so on
  screen, because a figure without that sentence would read as advice.
- **Grouped by condition, ordered by track temperature.** A wet Run gains far less than a dry one,
  so a pooled average describes neither. This is where v1.18 pays off: a wet Session inside a dry
  Event lands in the wet group, where before it would have pulled the dry front mean from +2.6 psi
  to about +1.4. Within a group, rising temperature and rising gain line up where a pattern exists.
- **A rounding fault caught before release.** Corners reading +0.7 and +0.6 displayed an axle mean
  of +0.6, because 12.7 − 12.0 is 0.69999… in binary arithmetic and the mean lands at 0.6499….
  `formatGain` rounds half away from zero with a small allowance for that, and its test reproduces
  the fault from the same subtraction rather than from a literal that would not.
- **`RunHistory` replaces `GearingHistory`.** One array of past Runs per Layout now carries what
  both histories need and each reads its own part, rather than two parallel arrays built by the same
  loop. A name describing one consumer would have misled the moment there were two.
- Section 7 caught up: its circuit list had stopped at PF International and Whilton Mill, and
  neither the gearing nor the pressure history was described there.

### Implemented prototype v1.18 — 2026-09-23

- **A Session can record its own conditions.** Condition and temperatures lived on the Event
  alone, so a wet Heat 2 inside a dry Event was recorded as dry. A Session gains an optional
  condition, ambient and track temperature, each inheriting the Event's when blank. Blank is what
  every Session recorded before this should mean, so nothing needed migrating.
- **Read through one resolver.** `lib/conditions.ts` gives what a Session actually ran in and which
  values it inherited. Everything reads through it except the form that edits the fields, because a
  blank here means "same as the Event" rather than "unknown", and any other direct reader would get
  that wrong.
- **Blank is stored as absent, not as "".** That is what makes clearing a field on edit revert the
  Session to inheriting; storing "" would look the same on screen and leave a Session that could
  never follow its Event again.
- **The wet note now shows in a wet Session.** The track notes were handed the Event's condition,
  so a marker showed its dry reference note trackside exactly when the wet one mattered, and every
  observation recorded there was filed as dry. The gearing history had the same fault. Both now
  take the Session's condition.
- **Shown where it was set.** The Session screen reads "Wet · track 19 °C · set for this Session"
  or "Dry · from the Event", since "Dry" alone is ambiguous between "it was dry" and "nobody said".
  An Event's Session list shows a condition only where it was set for that Session, which is what
  makes a wet heat stand out in a dry day.
- **Exported.** The CSV Run table gains the Session's condition and temperatures as it actually ran.
  The observation table reads the Session rather than the condition stamped on a visit when it was
  filed, which a Session marked wet afterwards would otherwise contradict; the stamp remains the
  fallback for a deleted Session. An Event with no Sessions had its row padded with a literal four
  blanks that stopped matching at seven columns, and now counts them from the header.

### Implemented prototype v1.17 — 2026-09-22

Gearing, comparison across Events, and two faults that had been losing data quietly.

- **Gear ratio, derived from the sprockets already recorded.** Section 5.5 has listed "calculated
  or entered gear ratio" since the first draft and nothing divided one by the other. `lib/gearing.ts`
  computes it rather than storing it, so it cannot disagree with the sprockets it came from, and no
  migration was needed. It appears live under the two fields in the Run editor, as a row and a
  percentage change in the comparison, in the saved-template summary, and as a CSV column. The
  change reads "-7.7% longer", because which way 6.67 to 6.15 went is the only reason to show it.
- **Maximum RPM on the Run.** A ratio alone is arithmetic; the decision it serves is whether a
  sprocket change hit the limiter or left revs unused, and nothing recorded the peak. Runs stored
  before the field exists are backfilled in `normalizeAppData`, which is the single funnel for both
  stored data and restored backups.
- **Gearing used at a circuit**, on its Layout page and in Session mode. Assembled from past Runs
  rather than typed again: each sprocket pair with its ratio, the Runs on it, the best lap and
  highest RPM seen, the conditions, and when it was last used. Matched only on the Event's saved
  Layout, never its track name, because a name match would attribute a Run to every Layout of a
  circuit that has several. Events naming the track without a Layout are counted and explained.
- **The comparison reaches every Run**, not two from one Session. The useful question is one
  circuit in June against the same circuit today, which it could not express. Two Runs from
  different Events are both "Run 01", so each column now carries its Event and Session and the
  pickers group by them. The button appears whenever two Runs exist anywhere, which is what makes
  the first Run of a day comparable with last time out.
- **A duplicated Run no longer inherits the previous Run's hot readings.** `createRun` cloned all
  four tyres whole, so a new Run opened holding the last one's hot pressures and temperatures,
  indistinguishable on screen from readings actually taken and present in every export and
  pressure-gain figure. Cold readings still carry; that is the point of duplicating.
- **A lap over a minute is no longer dropped.** Four places read lap times through `Number()`,
  which returns NaN for "1:02.5", so such a lap vanished from the Session best, the comparison
  delta, the gearing history and the CSV column headed seconds. `lib/lap-time.ts` reads both
  notations and writes them back the way a timing screen does. The CSV converts only laps written
  with a colon, so exports made earlier still match byte for byte.
- **An unreadable lap now says so.** Rejecting "1:60" is right, since reading it as 2:00 commits to
  reading "1:75" as 2:15, but the rejection was silent, which was the same fault again. Both lap
  fields warn beneath themselves, naming the consequence and both accepted forms. The Run still
  saves: section 8 forbids requiring a field before a record can be kept.

### Implemented prototype v1.16 — 2026-08-31

- Made the registry-versus-generator corner check a test (`lib/track-map/generated-maps.test.ts`)
  instead of something run by hand at the end of each circuit. It runs all five generators from
  their committed extracts and compares the corner lists they print against the ones the registry
  ships.
- This is the check no byte-comparison can do. Corner numbers live in the registry, not in the
  artwork, so a change to detection can renumber a circuit while every SVG stays byte identical.
  Proven rather than asserted: reverting `MAX_CORNER_TURN` to 180 fails Buckmore Park and Clay
  Pigeon and nothing else — exactly the two circuits with hairpins past 180 degrees — and
  nudging one corner in the registry by hand fails PF International alone.
- A second test asserts every built-in layout is covered, so a circuit added to the registry but
  not to the check cannot quietly stop being verified.
- Generators take a `CIRCUIT_MAP_CORNERS_ONLY` escape via the new `writeArtwork` helper, so the
  test gets their stdout without rewriting five SVG files as a side effect and dirtying the working
  tree wherever git checks out CRLF.
- The Whilton Mill generator built its printed constant name from the layout key, which did not
  match the name the registry actually exports. Named explicitly now, so the check compares like
  with like rather than through a translation table.

### Implemented prototype v1.15 — 2026-08-31

- Settled what the PF International map actually was, and rebuilt it. It was the only built-in whose
  artwork had no source and no generator: `derive-corners.mjs` read corners back out of the drawing,
  so the map could not be rebuilt, re-checked, or compared against anything.
- The doubt was specific. Fulbeck Kart Circuit sits about **800 m** from PF International and falls
  inside any bounding box drawn around it, and the survey done for Buckmore Park had already
  confused the two. The artwork was made from an area query with no record of which ways it used.
- It is PF International. Three independent checks agree: every way lies inside PF International's
  own `sports_centre` polygon (way 240643729, postcode NG32 3JE); the artwork's five track paths
  carry 49, 49, 2, 11 and 41 points and the circuit's five ways carry 49, 49, 2, 11 and 41; and once
  aspect is cancelled the two shapes agree to a mean nearest-neighbour of **0.00007**. The naming is
  a clean separator too — PF International's ways are all `Sector`, Fulbeck's are all `Turn`.
- That last check is what exposed the real defect. The old artwork was fitted to each axis
  independently, so a circuit measuring 198 m by 396 m on the ground was drawn at an aspect of 0.83
  instead of 0.50 — **1.65 times too wide**. The corner detection had run on that stretched
  drawing too, so its turn angles were measured on distorted geometry.
- `scripts/build-pfi-map.mjs` replaces `derive-corners.mjs` and builds the map the way the other
  four are built, from a committed extract through `layout()`, which scales both axes together. The
  generator refuses to draw a way outside the venue polygon, so the Fulbeck mistake cannot recur
  silently. Measured centreline is 1,376 m against a published 1,382 m — 0.4%, the closest of the
  five.
- The corners are **not** re-detected. Three of the fifteen were placed by hand precisely because
  curvature detection misses a long sweep, which is knowledge the geometry does not contain. They
  are stored as vertex numbers along the lap, recovered by mapping the retired positions back
  through the old stretched fit; every one landed on a lap vertex to within 4 cm. Same corners, same
  numbers, right places.
- Markers the user placed are moved with the map. They are stored as fractions of the image, so
  correcting the shape without moving them would have left every one off the track. Both fits are
  linear per axis, so one multiply and add carries a marker across; a test asserts that a marker
  which sat on a retired corner lands back on that same corner. Layouts whose map the user replaced
  are untouched, and markers already on the new version are never moved twice.
- The sector colouring survived the rebuild. A first pass dropped it for consistency with the other
  four maps, which would have shipped a worse map than the one being replaced — sector boundaries
  are in the source and no other built-in has them. `renderSvg` gained an opt-in `sectors` argument,
  written as a separate branch rather than a generalised legend, and all four other maps regenerate
  byte-identical. The map now also shows the start line and direction arrow, which it never had.

### Implemented prototype v1.14 — 2026-08-30

- Added Clay Pigeon Raceway, the fourth built-in circuit and the least reconstructed of them. Like
  Buckmore Park it is a single closed OpenStreetMap way tagged `oneway=yes`, so the lap and its
  clockwise direction both come from the data. Unlike Buckmore it has no cut-through ways at all,
  so the extract cannot be ambiguous about a second layout, and the clockwise reading agrees with
  the circuit's own listings.
- Its pit lane is drawn, where Buckmore Park's could not be: three ways chain into a 129 m run that
  leaves the circuit and rejoins it, against Buckmore's 11 and 28 m stubs. Only Whilton Mill's maps
  otherwise show one. The lap starts where the lane rejoins, and the 105 m arc it bypasses measures
  95% straight with only 64 degrees of accumulated kink — the "kinked pit straight" the listings
  describe. That is what confirms the lap starts on the right part of the circuit, and so that T1
  is the first corner after the straight rather than an arbitrary vertex.
- The venue is identified by way 103913854, a `leisure=sports_centre` named Clay Pigeon Raceway
  tagged `sport=karting` with postcode DT2 9PW, and all 119 nodes of the four raceway ways fall
  inside its polygon. Picking a circuit out of an extract by position alone is how the wrong venue
  gets mapped, so the check is written down rather than done once and forgotten.
- Measured centreline is 806 m against a published 815 m — 1.1%, where the other OpenStreetMap
  circuits run about 8% short. Nothing in the pipeline changed to achieve that; the tracing here is
  simply closer, and the map still says "centreline".
- The corner count is the opposite case. Listings publish eight, nine and twelve for the same
  layout, and the nine-corner list names only eight of them, so there is no single figure to
  calibrate against. `MIN_CORNER_TURN` stays at the shared 38 and the detector's eight is what the
  map numbers. It agrees with the eight-corner listing, but that was arrived at rather than aimed
  for, and the track note tells the user the listings disagree.
- No shared constant changed this time, but all four corner lists were still compared against the
  registry rather than assumed, and the three existing maps regenerate byte-identical.

### Implemented prototype v1.13 — 2026-08-30

- Added Buckmore Park, chosen after surveying every karting raceway way in Great Britain — 607 of
  them across 172 venues — and scoring each by whether OpenStreetMap records a direction and
  whether the ways form one unambiguous lap.
- It is the easiest of the three to derive and the opposite case to Kart Silverstone: the circuit
  is a single closed way tagged `oneway=yes`, so the lap is the way itself and the racing direction
  is the order of its nodes. Nothing is chained and nothing is chosen. The lap starts at the pit
  exit, the same rule Whilton Mill's cadet circuit uses.
- The rest of the extract is deliberately unused: five short cut-throughs make the shorter layouts
  the circuit also runs, two ways are access roads, and the two named pit lane ways are stubs of 11
  and 28 metres — too short to draw as a lane, so none is drawn.
- `MAX_CORNER_TURN` is raised from 180 to 200 degrees. A hairpin is not always exactly a half turn:
  Buckmore has two measuring 182 and 188 degrees, and splitting those in half invented two corners
  the circuit does not count. At 200 the detector finds twelve, which is what the circuit
  publishes. Whilton Mill and Kart Silverstone are unaffected — both maps regenerate byte-identical
  and both corner lists are unchanged, which was checked rather than assumed.
- Measured centreline is 854 m against a published 929 m, the same 8% kind of gap the other
  circuits show, and it is labelled "centreline" as they are.



- Kart Silverstone runs anti-clockwise. The owner supplied it; OpenStreetMap does not record it.
- The generator now orients the lap anti-clockwise before numbering, so the corners run in the
  order a driver meets them rather than in whichever order the pinned edges happened to chain.
  The lap it had already chained turned out to be anti-clockwise, so the numbering did not move —
  but it is now set deliberately instead of by luck, and a re-chain cannot silently reverse it.
- The direction arrow is drawn; the start line still is not. Those were one option in the drawing
  code and are now two, because they are known independently: nothing in the source marks a start
  line, so the lap still begins at an arbitrary point. The layout note says as much — the corners
  are in the right order, but T1 is where the app starts counting, not necessarily where the
  circuit does.
- The stored layout records `Anti-clockwise` in place of `Unknown`, and the version is bumped so
  devices holding the old map replace it.



- Added Kart Silverstone as a third built-in circuit, with its Grand Prix layout.
- Its OpenStreetMap data is much weaker than Whilton Mill's. There is no `type=circuit` relation
  and no `oneway` tagging: eleven raceway ways form one connected network with infield
  cut-throughs, and that network contains 154 distinct closed laps. Neither the circuit nor its
  direction can be derived.
- The lap is therefore pinned by hand in `scripts/build-silverstone-map.mjs`, as the set of network
  edges it uses. It is the closed lap nearest the 1,377 m the circuit publishes for the Grand Prix,
  and the best match when every candidate was aligned against the operator's own layout diagram —
  but six candidates sit within 2% of that length and the winner beat the runner-up by 2 IoU
  points, so it is a reconstruction rather than a confirmed layout.
- What is not known is not drawn. The map has no start/finish line and no direction arrow, the
  stored layout records its direction as `Unknown`, and the track note tells the user the layout is
  reconstructed and the corner numbers are the app's own ordering. Tests assert all three, so the
  caveat cannot quietly disappear.
- The lap starts at its northernmost point. With no pit lane in the extract and no direction there
  is no real start line to use, so this is an explicit drawing convention whose only job is to keep
  the numbering stable between runs.
- `scripts/lib/circuit-map.mjs` now holds the projection, corner detection and drawing shared by
  both generators, which keep only the part that differs: how a lap is recovered from the extract.
  Regenerating Whilton Mill after the extraction produces a byte-identical SVG, which is the check
  that the shared module changed nothing about the circuit that was already shipping.



- Counts no longer read "1 layouts". `lib/format.ts` holds one `counted` helper and every count in
  the app goes through it, replacing five hand-written ternaries and two places that had none.
  The counted nouns stay English in both languages, per the convention in `lib/i18n.tsx`, so this
  is grammar rather than translation.
- The restore confirmation was a bare English sentence that never passed through `t()`, so it
  stayed English in the Chinese interface and read "1 events" on a small backup. The i18n test
  scans `t()` calls, so an un-wrapped sentence was invisible to it. Now translated, and the three
  delete-confirmation sentences with it.
- A layout's direction is shown translated. It was interpolated raw, so a Chinese interface
  displayed "Clockwise".
- `refreshBuiltInMaps` fills a direction that was never chosen. Layouts created before the
  registry knew one were all stamped Unknown, including the PF International record the app used
  to create by hand. A direction the user picked is left alone.

### Implemented prototype v1.12 — 2026-08-25

- Pending saves are flushed when the app is put away. Writes are debounced by 350ms and 500ms and
  nothing flushed them; those timers do not fire once the page is hidden, and iOS suspends a
  backgrounded PWA and may kill it without resuming. An edit made in the last moment before the
  phone went into a pocket was lost silently, while the indicator still read "Saving…".
  `visibilitychange` and `pagehide` now write whatever is waiting. `beforeunload` is not used: it
  does not fire reliably on iOS.
- Measured rather than assumed. Reading IndexedDB 50ms after a keystroke shows the value absent,
  which is the loss window; backgrounding the page and reading again at 226ms shows it present,
  and the debounce would not have fired until 350ms.
- A run is renamed from its own heading. The Run label field stays in the Performance section,
  which is where it used to live and where nobody looked for it: a run's name is not a performance
  figure, and that section is collapsed by default, so the app appeared not to support renaming.
- Translated the strings a scan of user-facing text turned up: the three delete confirmation
  titles, the template delete button, the four tyre aria-labels and the map alt text. Two of those
  keys were already in the dictionary and simply never used, because the call sites built the
  string with a template literal instead of calling `t`.

### Implemented prototype v1.11 — 2026-08-20

- Built-in maps now follow the app's light/dark toggle. They previously followed the device
  colour scheme, because an SVG shown through `<img>` is its own document and cannot see the
  page: setting the app to light on a dark phone left a dark map inside a light app.
- Fixed by removing the theme from the artwork rather than by theming it from the app. Each map
  drops its opaque background rect and its `prefers-color-scheme` block, and every remaining
  colour is a mid-tone that reads on both viewport backgrounds (`#f5f7fb` and `#1d2a3a`). The
  `.track-map-viewport` surface and its grid, both already themed, now show through — the grid
  was being covered up by the map's own background and had never been visible.
- Inlining the SVG into the DOM would also have worked and was rejected: a restored JSON backup
  can carry an arbitrary blob under an `image/svg+xml` type, so inlining stored markup would be a
  script-injection route into the app's own origin for the sake of a colour.
- The drop shadow became a neutral outline. A dark shadow is invisible on a dark background,
  whereas an outline separates the track from the grid and from itself where the lap runs back
  alongside, and does so on either background.
- The start line and direction arrow are white. They sit on the track, so they take their
  contrast from it rather than from the page, and the track colour is the same in both themes.
  Their legend swatches sit on the panel instead and stay in the label colour.
- Both artwork versions are bumped so devices holding the old maps replace them.



- A marker placed on a corner now stores that corner's number instead of a copy of its label, and
  the label is resolved for display through `markerLabel`. Renumbering a circuit renames every
  marker on it, which is what the v1.7 renumber exposed: eleven corners moved up by one and each
  marker went on asserting the number it was placed under.
- Free text still wins when there is any, so a name typed into the Label field is never
  overwritten by a renumber, and the corner link survives underneath it for later use. The Label
  field shows the corner as its placeholder rather than as a value, which is what keeps the stored
  label empty and therefore live.
- Moving a marker off its corner drops the link and keeps whatever it was showing as text; moving
  it onto a corner takes the link up again.
- `attachMarkersToCorners` repairs records written before the corner number existed. It matches on
  position, never on the stored label — after a renumber that label names a corner the marker is
  no longer on, so trusting it would re-attach the marker to the wrong one. A label the app
  generated (`T` followed by digits) is cleared once the link exists; one the user typed is kept.
  It runs after `refreshBuiltInMaps`, so the corner list it matches against is the current one.
- Placing a marker away from any corner no longer writes the marker's own type into its label.
  That was never intentional and read back as "Brake marker added at Brake"; such markers now
  start unnamed and can be named in the Label field.
- The CSV marker and observation tables export the resolved label, so an export taken after a
  renumber agrees with the app.



- Renumbered the Whilton Mill International corners from eleven to twelve. The owner counts the
  left-hand bend out of the start straight as Turn 1; it was not being labelled, so every corner
  after it was numbered one low.
- The bend is a real 44-degree corner, not a hand-placed dot, so it comes from lowering
  `MIN_CORNER_TURN` to 38 rather than from a manual corner list of the kind PF International
  needs. 38 sits mid-plateau: every value from 34 to 42 yields the same twelve corners, 43 and
  above drops Turn 1 again, and 33 and below picks up a 31-degree kink he does not count.
- The threshold is therefore set per circuit rather than shared with `scripts/derive-corners.mjs`,
  which stays at 55 for PF International. The number encodes the owner's judgement of what counts
  as a corner, and the two circuits do not answer that the same way.
- The artwork is unchanged — regenerating produces a byte-identical SVG, because corner labels are
  drawn by the app over the map rather than baked into it. Only the corner list moved.
- `WHILTON_VERSION` is bumped so a device that already stored the map picks up the new numbering
  on its next load. Markers already placed keep their positions, which are relative to the map
  rather than to a corner, but a marker placed on a corner by name now sits one number further on
  than its label implies and is worth re-checking.

### Implemented prototype v1.10 — 2026-08-19

- Reduced Whilton Mill to the International layout. The National, Indy and Mill circuits and
  their artwork are removed; only the circuit actually driven is shipped.
- `scripts/build-whilton-maps.mjs` now builds the one map. The closed-way branch and its
  pit-exit lap-start rule went with it, since only the Mill cadet circuit reached them. The
  committed Overpass extract is unchanged: it still holds the National and Indy relations, which
  chain the same way, so restoring either is one more entry in `CIRCUITS`.
- Regenerating after the reduction produces a byte-identical `whilton-mill-international.svg`,
  which is the check that removing the others changed nothing about the one that stayed.
- The 180-degree corner split is kept even though this circuit never triggers it — its sharpest
  group turns 141 degrees. A sweep long enough to need splitting has no straight inside it for
  `MERGE_GAP` to break at, so nothing else would catch one.
- `refreshBuiltInMaps` leaves a layout keyed to a dropped circuit alone rather than falling
  through to the name match. Anyone who added Whilton Mill from v1.5 keeps all four layouts with
  their maps and markers intact; the three extra ones simply stop receiving artwork updates and
  can be deleted from the Layout page.

### Implemented prototype v1.9 — 2026-08-19

- Added Whilton Mill as a second built-in circuit, with all four of its layouts: International
  (1,040 m), National (845 m), Indy (665 m) and Mill (441 m). Each is a generated schematic
  carrying its own lap-ordered corner labels, start/finish line and racing-direction arrow.
- `lib/track-map/built-in-maps.ts` replaces `built-in-map.ts`. The single hard-coded PF
  International map became a registry of tracks and layouts, and `refreshBuiltInMaps` now
  identifies a stored layout by a `builtInLayoutKey` written onto the record rather than by
  matching the track and layout names. Records created before keys existed have none, so PF
  International keeps a name-match fallback; that fallback is deliberately not extended to
  Whilton Mill, where a name match could only ever capture a track the user built themselves.
- `scripts/build-whilton-maps.mjs` generates the four maps and their corner lists in one pass
  from `scripts/data/whilton-mill-osm.json`, a committed Overpass extract. Artwork and labels
  come out of the same run, so they cannot drift apart, and the build needs no network.
- Lap order is taken from the ways' `oneway` tagging rather than inferred, so the direction
  arrow shows the real racing direction. Each lap starts where the pit lane rejoins the
  circuit, which is the Home Straight for the three main layouts.
- Corner detection matches the PF International thresholds, with one addition: a continuous
  sweep of more than 180 degrees is split into equal parts. Whilton Mill's tighter circuits
  each contain a curl of 190 to 235 degrees with no straight inside it, which no distance-based
  merge setting separates and which is not one corner to a driver.
- Lap lengths on the maps are the measured OpenStreetMap centreline and are labelled as such.
  They run shorter than the figures the circuit publishes — 441 m against a quoted 450 m for
  the Mill circuit, and further off for the National — so presenting them as official distances
  would have been wrong.
- Layout direction is recorded as Clockwise, taken from the loop's signed area rather than
  assumed.
- Fixed a latent overflow in `.item-list`: with no explicit grid column the track was sized by
  its content, so a long track name or layout list widened every row past its container and
  pushed the chevron off screen.

### Implemented prototype v1.8 — 2026-08-17

- Added Simplified Chinese for the whole interface, switched from a button in every top bar and
  remembered in the browser. Roughly 300 strings.
- Chinese follows the convention already set by `USER_GUIDE.zh-CN.md`: the structural nouns of
  the data model — Event, Session, Run, Setup, Marker, Track, Layout — and product names such
  as Track Library stay in English, with Chinese prose around them. That is how the owner
  writes about the app; inventing Chinese equivalents would not match how he or the paddock
  talk about it.
- Dictionary keys are the English source strings, so anything untranslated falls back to
  readable English rather than a missing-key placeholder.
- Values written into records are never translated. `Full Layout` and `PF International` are
  record values, and marker types and enumerations are stored in English with only their label
  translated, so switching language cannot alter stored data or a CSV export.
- Dates use the chosen language's locale.
- The language is exposed through `useSyncExternalStore` with a server snapshot rather than read
  in an effect. The prerendered markup has no access to localStorage, and reading it in an effect
  would mean calling setState there, which cascades a render.
- `lib/i18n.test.ts` reads the components and fails if any string passed to `t()` lacks a
  translation, if a placeholder is lost in translation, or if a stored record value is ever
  added to the dictionary.

- Rewrote `USER_GUIDE.zh-CN.md` against the Chinese interface. It previously quoted English UI
  labels throughout, because it was written when the interface was English only. It now also
  documents the language switch, the reduced marker types, corner numbering, placing a marker by
  corner, Layout general notes, pinch zoom, and the three-table CSV. The screenshots still show
  the English interface, which the guide states.

### Implemented prototype v1.7 — 2026-08-16

- Added an "Others" marker type for anything that is neither a phase of a corner nor a pedal
  input. It is marked `*` rather than a letter, since every letter would either collide with a
  phase or read as one, and coloured outside the brake-to-throttle sequence.
- Legacy Hazard, Overtaking and Focus markers now migrate to Others rather than Mid, which is
  what they always meant. Their original type is still recorded in the marker's general note.
  A marker migrated before this change stays as Mid; the note preserves the original either
  way, so no second migration is warranted.
- Removed the auto-save note under the Layout's general notes. It described where the notes
  were kept rather than telling the user anything they needed at the circuit.

### Implemented prototype v1.6 — 2026-08-16

- Added pinch to zoom on touch, and ctrl or cmd with the wheel on a pointer device. Plain
  scrolling still scrolls the page, matching what browsers and map tools already do. The point
  under the fingers or cursor is held in place as the zoom changes, so the map does not drift
  away mid-gesture. Both gestures call preventDefault, so their listeners are attached
  directly rather than through React props, which are passive.
- A marker can now be placed anywhere on the map. Corner labels and existing markers stop
  click propagation, so while placing they were dead zones scattered across the map; they are
  now inert until placement finishes. Placing on a named corner is still available through the
  "At corner" picker.

### Implemented prototype v1.5 — 2026-08-16

- Reduced the marker types to In, Mid, Out, Brake and Gas: the phases of a corner plus the
  two pedal inputs. The previous eight mixed corner phases with things that were not phases
  at all, such as Hazard and Overtaking.
- Markers already stored under the old types migrate on load and on backup restore. Turn-in,
  Apex, Exit and Braking map straight across; Corner, Hazard, Overtaking and Focus have no
  equivalent, so they become Mid and their original type is written into the marker's general
  note rather than being lost.
- Added general notes to the Layout, at the foot of the map page, for anything about the
  circuit as a whole rather than about one marker. Session track summaries are unchanged and
  remain separate.

### Implemented prototype v1.4 — 2026-08-16

- Removed the corner names added in v1.3. Corners are identified by number alone. At map
  scale a name like "Bobby Game Corner" is wider than the gap between corners and painted
  over its neighbours, and moving the names off the map into a list underneath was not worth
  the space it cost. The fifteen-corner numbering is unaffected.

### Implemented prototype v1.3 — 2026-08-16

- Renumbered the built-in PF International corners to the owner's own scheme: fifteen corners
  in lap order, starting from three corners he identified on the Sector 1 approach.
- `scripts/derive-corners.mjs` now accepts hand-placed corners as an input, snaps them onto
  the track centreline and merges them into the lap order with the detected ones. Curvature
  detection only finds bends sharp enough to stand out, but a circuit also names long sweeping
  sections that never reach that threshold, so detection alone was never sufficient.
- PF International's own corner numbering is deliberately not used. Their circuit guide names
  ten corners (Turn 1 "Litchfield Bridge", Turn 7 "Fullerton Esses", Turn 8 "Bobby Game
  Corner", Turn 9 "Fletcher's Loop"), but their published map is a stylised diagram rather
  than a survey: fitting its corner positions to this map's geometry over every rotation,
  scale and mirror left a mean residual of 46 units on a 760-wide map and collapsed ten turns
  onto six positions, so no reliable automatic mapping exists.

### Implemented prototype v1.2 — 2026-08-16

- Added lap-ordered corner labels (T1–T12) to the built-in PF International layout, derived
  from the map's own path geometry by `scripts/derive-corners.mjs` so the labels cannot drift
  away from the artwork. Corners are stored on the Layout, so they are backed up and restored
  with everything else.
- A marker can now be placed on a named corner, from a picker or by tapping the corner label,
  and takes that corner's name. Tapping anywhere on the map still works, for bumps,
  overtaking spots and anything else between corners. Moving a marker accepts a corner too.
- Marker deletion is now reachable from the normal Reference view, not only from Edit map.
  Moving a marker still requires Edit map, so nothing shifts by accident at the circuit.
- Replaced `window.confirm` for marker, Layout and Track deletion with the same confirm
  dialog used for Events, Sessions and Runs. It states what else will be removed, which the
  native dialog could not, and native dialogs are the least reliable part of an installed PWA.
- Renamed the map's `Reset` control to `Reset zoom` and disabled it at 100%. It only ever
  reset zoom, but read as "reset the map" and appeared inert when already at 100%.

### Implemented prototype v1.1 — 2026-08-16

- Reframed the built-in PF International map from a 1200x900 landscape canvas to a cropped
  portrait one, so the circuit fills 81.8% of the canvas width instead of 51.8% and renders
  roughly 1.6 times larger on a phone. The legend, which overlapped the bottom-left loop,
  moved clear of the track.
- Added a version stamp and a startup refresh for app-supplied maps. The artwork is copied
  into IndexedDB on first use, so without this a corrected map never reached a device that
  had already stored the old one. A map the user uploaded is never overwritten.
- Read built-in map dimensions from the file's own viewBox instead of hard-coding them.
  Marker positions are fractions of the asset box, so a stored size that disagreed with the
  artwork would have letterboxed the image and drifted every marker.
- Gave the built-in map a dark colour scheme, so it no longer shows as a bright white panel
  in the dark theme. It follows the device colour scheme; an SVG shown through an image
  element is its own document and cannot see the app's manual theme toggle.
- Removed the circuit name from inside the map artwork. The app already shows it in the top
  bar and as the page heading, so it appeared three times on one screen.
- Added a Vitest suite covering the data layer: backup round-trip, CSV export, the storage
  schema upgrade, and built-in map replacement. `npm test` runs it.

### Implemented prototype v1.0 — 2026-08-15

- Extended CSV export with Track reference marker and Session track observation tables, so the export again covers the full dataset rather than only Events, Sessions and Runs.
- Made the auto-save indicator wait for every in-flight write. App data and Track Map data save on separate debounces, so the faster save previously reported "Saved" while the other was still writing.
- Tied map object-URL lifetime to the mounted image element, so replacing map images during a long trackside session no longer leaks one object URL per image.
- Split the Track Map feature into the component modules named in section 7 — Track Library, Map Workspace, Map Canvas, Marker Sheet, editors and shared primitives — instead of a single feature file.

### Implemented prototype v0.9 — 2026-08-15

- Added a generated PF International owner-driver schematic based on OpenStreetMap raceway geometry, with visible ODbL attribution and source documentation.
- Added automatic startup backfill for legacy PF International Full Layout records that do not yet have a map image.

### Implemented prototype v0.8 — 2026-08-15

- Added the integrated Track Map Notebook and Track Library.
- Added Track and Layout creation, editing and confirmed cascading deletion.
- Added locally optimised map image upload, mobile/desktop zoom and pan, and protected Reference/Edit modes.
- Added multiple marker types with add, move, edit and delete workflows plus general, dry and wet reference notes.
- Added optional saved Track Layout selection to Event creation/editing and Session Track notes.
- Added Session-specific marker observations and overall Session map summaries without changing permanent reference notes.
- Upgraded IndexedDB with separate Track, Layout, Visit and map-asset stores while preserving the existing app store.
- Extended full JSON backup and restore to include Track Maps and embedded map images with record counts in the restore confirmation.

### Implemented prototype v0.5 — 2026-08-13

- Expanded CSV export to include the complete Event, Session, Run, tyre, setup, performance and feedback dataset, including calculated pressure and temperature gains.
- Added a confirmation and automatic version migration to JSON restore so existing version 1 browser data remains compatible.
- Added Session editing without affecting its existing Runs.
- Added blank Run creation, one-tap previous Run duplication and arbitrary historical Run copying.
- Expanded Run comparison to every recorded field, grouped by category, with a differences-only filter and fastest-lap delta.
- Added reusable chassis setup templates that can be saved from and applied to any Run.
- Added dedicated iPhone installation instructions, Apple touch artwork and standards-based PNG manifest icons.

### Implemented prototype v0.4 — 2026-08-12

- Created the working Next.js and TypeScript application.
- Implemented Event, Session and Run creation, editing and cascading deletion.
- Implemented IndexedDB auto-save, JSON backup/restore and CSV export.
- Implemented Run duplication and side-by-side Run comparison.
- Added a production PWA manifest, service worker and static Vercel-ready build.
- Verified the core flow, refresh persistence, deletion warnings and 320 px mobile layout in a browser.

### Draft v0.3 — 2026-08-12

- Added Event and Session deletion to their respective options menus.
- Defined cascading deletion: deleting an Event removes its Sessions and Runs; deleting a Session removes its Runs.
- Required a clear irreversible-action warning and a second explicit confirmation before deletion.

### Draft v0.2 — 2026-08-12

- Selected Option B, the daylight engineering notebook visual direction.
- Set a light, high-readability interface with restrained blue accents as the first-version default.
- Simplified each tyre to cold/hot pressure and cold/hot temperature readings.
- Confirmed front-only toe and camber fields.
- Explicitly excluded rear camber, rear toe, seat position, steering wheel settings, general chassis stiffness, rear anti-roll bar, and brake bias.

### Draft v0.1 — 2026-08-12

- Established the `Event → Session → Run` hierarchy.
- Recorded the recommended first-version fields and workflow.
- Confirmed local, account-free storage for the initial release.
- Confirmed mobile-first, offline-capable behavior.
- Confirmed GitHub source management and Vercel deployment direction.
