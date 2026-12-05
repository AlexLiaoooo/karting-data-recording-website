"use client";

import {
  ArrowLeft,
  BookOpen,
  Camera,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  CircleGauge,
  Copy,
  Database,
  Download,
  Flag,
  Gauge,
  History,
  LocateFixed,
  LoaderCircle,
  MapPinned,
  MessageSquareText,
  Mic,
  Moon,
  Pencil,
  Plus,
  Route,
  Save,
  Settings,
  Share2,
  SlidersHorizontal,
  Timer,
  Trash2,
  Trophy,
  Sun,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { ChangeEvent, FocusEvent as ReactFocusEvent, FormEvent, ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { emptyAppData, loadData, saveData } from "@/lib/database";
import { Modal } from "@/components/modal";
import { SetupGuide } from "@/components/setup-guide";
import { readPreference, writePreference } from "@/lib/preferences";
import { buildCsv } from "@/lib/csv";
import { AppData, createRun, emptyExperiment, nextRunNumber, EventRecord, RunRecord, SessionRecord, SetupTemplate, TyreCorner } from "@/lib/types";
import { recordedRuns, type RecordedRun as HistoricalRun } from "@/lib/experiments";
import { ExperimentJournal, RunExperiment } from "@/components/experiment-journal";
import { SessionTimeline } from "@/components/session-timeline";
import { TrackBriefing } from "@/components/track-briefing";
import { RunTyreSet, TyreSetLibrary } from "@/components/tyre-sets";
import { MechanicHandover } from "@/components/mechanic-handover";
import { lapCount, tyreUsageByRun, type TyreUsage } from "@/lib/tyre-sets";
import type { TemperatureView, TimelineMetric } from "@/lib/session-timeline";
import { TrackMapFeature } from "@/components/track-map/TrackMapFeature";
import type { RunHistory } from "@/components/track-map/shared";
import { loadTrackMapData, restoreFullData, saveTrackMapData } from "@/lib/track-map/database";
import { SaveQueue, type SaveKind, type SaveStatus } from "@/lib/save-queue";
import { runLapTotal, runRecordingPhase } from "@/lib/run-recording";
import { backupIsDue, type BackupHistory, ONE_DAY, readBackupHistory, writeBackupHistory } from "@/lib/backup-reminder";
import { buildFullBackup, ParsedBackup, parseFullBackup } from "@/lib/track-map/backup";
import { emptyTrackMapData, TrackMapData } from "@/lib/track-map/types";
import { counted, localDate } from "@/lib/format";
import { formatRatio, gearRatio, ratioChange } from "@/lib/gearing";
import { formatLapTime, parseLapTime } from "@/lib/lap-time";
import { sessionConditions } from "@/lib/conditions";
import { closestByTemperature, formatGain, pressureGain, summarisePressure, temperatureGain, type ConditionGroup, type PressureRow } from "@/lib/pressure";
import { PressureAxles } from "@/components/track-map/pressure-summary";
import { refreshBuiltInMaps } from "@/lib/track-map/built-in-maps";
import { attachMarkersToCorners } from "@/lib/track-map/database";
import { LanguageToggle, type Translate, useTranslation } from "@/lib/i18n";
import { DebriefPlayback } from "@/components/debrief-playback";
import { DriverDebriefPanel } from "@/components/driver-debrief";
import { LoggerPhotoPanel } from "@/components/logger-photo";
import { ComponentLifeNotebook, RunComponents } from "@/components/component-life";
import { EditingSession, useEditingSession } from "@/components/editing-session";
import { WriterConflictError } from "@/lib/writer-lease";
import { renewWriter } from "@/lib/writer-session";

type Screen = "home" | "events" | "event" | "session" | "run" | "compare" | "journal" | "timeline" | "briefing" | "tyres" | "components" | "handover" | "debrief" | "logger" | "settings" | "track-maps" | "session-track-notes" | "setup-guide";
type DeleteTarget = { kind: "event" | "session" | "run" | "template"; id: string; name: string };
type EventFormData = Omit<EventRecord, "id" | "sessions" | "createdAt" | "updatedAt">;
/** As the form holds it. A blank condition or temperature means "same as the Event". */
type SessionFormData = Pick<SessionRecord, "name" | "type" | "startTime" | "notes"> & {
  condition: "" | EventRecord["condition"];
  ambientTemperature: string;
  trackTemperature: string;
};

/**
 * A Session's fields as stored. Anything left as "same as the Event" is written as absent rather
 * than as "", so that clearing a field on edit genuinely reverts the Session to inheriting.
 */
function sessionFields({ condition, ambientTemperature, trackTemperature, ...rest }: SessionFormData) {
  return {
    ...rest,
    condition: condition || undefined,
    ambientTemperature: ambientTemperature.trim() || undefined,
    trackTemperature: trackTemperature.trim() || undefined,
  };
}
type WeatherState = "idle" | "loading" | "success" | "error";
/** Past pressure gain at this circuit in today's condition, shown where the cold pressures are set. */
type PressureHint = { condition: string; group: ConditionGroup; closest: PressureRow | null };

const sessionTypes: SessionRecord["type"][] = ["Practice", "Qualifying", "Heat", "Pre-final", "Final", "Other"];
const eventTypes: EventRecord["type"][] = ["Practice", "Test", "Race", "Other"];
const conditions: EventRecord["condition"][] = ["Dry", "Damp", "Wet", "Mixed"];
const themeStorageKey = "kart-data-theme";
const tyreCorners: Array<{ key: TyreCorner; label: string; code: string }> = [
  { key: "fl", label: "Front left", code: "FL" },
  { key: "fr", label: "Front right", code: "FR" },
  { key: "rl", label: "Rear left", code: "RL" },
  { key: "rr", label: "Rear right", code: "RR" },
];

function formatDate(value: string, t: Translate, locale: string) {
  if (!value) return t("No date");
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(`${value}T12:00:00`),
  );
}

function bestLap(session: SessionRecord) {
  const laps = session.runs.map((run) => parseLapTime(run.fastestLap)).filter((lap): lap is number => lap !== null);
  return laps.length ? formatLapTime(Math.min(...laps)) : "—";
}

/** A lap as the app writes it, or the text as typed when that is not a lap at all. */
function lapText(value: string) {
  const seconds = parseLapTime(value);
  return seconds === null ? value || "—" : formatLapTime(seconds);
}

function getCurrentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      maximumAge: 5 * 60 * 1000,
      timeout: 12 * 1000,
    });
  });
}

function locationErrorMessage(error: unknown, t: Translate) {
  if (error instanceof GeolocationPositionError) {
    if (error.code === error.PERMISSION_DENIED) return t("Location access was denied. Allow location access in your browser settings, or enter the temperature manually.");
    if (error.code === error.POSITION_UNAVAILABLE) return t("Your current location is unavailable. Check your location settings or enter the temperature manually.");
    if (error.code === error.TIMEOUT) return t("Location lookup timed out. Try again, or enter the temperature manually.");
  }
  return t("Current temperature could not be loaded. Check your connection and try again.");
}

function IconButton({ label, children, onClick }: { label: string; children: ReactNode; onClick: () => void }) {
  return (
    <button className="icon-button" type="button" aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

function ThemeToggle() {
  const { t } = useTranslation();
  useLayoutEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const savedTheme = readPreference(themeStorageKey);
      const theme = savedTheme === "light" || savedTheme === "dark"
        ? savedTheme
        : mediaQuery.matches ? "dark" : "light";
      document.documentElement.dataset.theme = theme;
    };

    applyTheme();
    mediaQuery.addEventListener("change", applyTheme);
    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, []);

  function toggleTheme() {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    writePreference(themeStorageKey, nextTheme);
  }

  return (
    <button className="icon-button theme-toggle" type="button" aria-label={t("Switch light or dark mode")} onClick={toggleTheme}>
      <span className="theme-icon theme-icon-dark" aria-hidden="true"><Moon /></span>
      <span className="theme-icon theme-icon-light" aria-hidden="true"><Sun /></span>
    </button>
  );
}

function TopBar({
  title,
  subtitle,
  onBack,
  action,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <header className="topbar">
      {onBack ? (
        <IconButton label={t("Back")} onClick={onBack}>
          <ArrowLeft />
        </IconButton>
      ) : (
        <span className="brand-mark" aria-hidden="true">
          <Gauge />
        </span>
      )}
      <div className="topbar-copy">
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>
      <div className="topbar-action">{action}<LanguageToggle /><ThemeToggle /></div>
    </header>
  );
}

function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <section className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </section>
  );
}

export default function HomePage() {
  return <EditingSession><Recorder /></EditingSession>;
}

function Recorder() {
  const { owner, lost, canWrite, stopEditing, endEditing } = useEditingSession();
  const { t, language } = useTranslation();
  const dateLocale = language === "zh" ? "zh-CN" : "en-GB";
  const [data, setData] = useState<AppData>(emptyAppData());
  const [trackMapData, setTrackMapData] = useState<TrackMapData>(emptyTrackMapData());
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveState, setSaveState] = useState<SaveStatus>("Saved");
  const [saveQueue] = useState(() => new SaveQueue(setSaveState, error => { if (error instanceof WriterConflictError) stopEditing(); }));
  const [screen, setScreen] = useState<Screen>("home");
  const [debriefBusy, setDebriefBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [componentBusy, setComponentBusy] = useState(false);
  const [eventId, setEventId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [showRunHistoryForm, setShowRunHistoryForm] = useState(false);
  const [showSaveTemplateForm, setShowSaveTemplateForm] = useState(false);
  const [showApplyTemplateForm, setShowApplyTemplateForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [backupHistory, setBackupHistory] = useState<BackupHistory>({ lastExportAt: null, dismissedUntil: 0 });
  const [reminderNow, setReminderNow] = useState(() => Date.now());
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState("");
  const [compareIds, setCompareIds] = useState<[string, string]>(["", ""]);
  const [compareBack, setCompareBack] = useState<"session" | "run" | "journal" | "timeline">("session");
  const [runBack, setRunBack] = useState<"session" | "journal" | "timeline" | "tyres" | "components">("session");
  const [briefingBack, setBriefingBack] = useState<"event" | "session">("event");
  const [timelineMetric, setTimelineMetric] = useState<TimelineMetric>("laps");
  const [timelineTemperature, setTimelineTemperature] = useState<TemperatureView>("hot");
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const hydrated = useRef(false);
  const restoreInProgress = useRef(false);
  const exportInProgress = useRef(false);
  /** The debounced writes waiting to run, so they can be flushed if the app is put away first. */
  const pendingSaves = useRef<{ app?: () => Promise<void>; trackMap?: () => Promise<void> }>({});

  const beginSave = useCallback((kind: SaveKind, write: () => Promise<void>) => {
    if (restoreInProgress.current || !canWrite()) return;
    void saveQueue.save(kind, async () => {
      if (!canWrite()) throw new WriterConflictError();
      await write();
    });
  }, [saveQueue, canWrite]);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const [stored, storedTrackMaps] = await Promise.all([loadData(), loadTrackMapData()]);
        // Offline or a missing asset must not block startup — keep what is already stored.
        const refreshed = await refreshBuiltInMaps(storedTrackMaps).catch(() => storedTrackMaps);
        // After the refresh, never before: it matches markers against the corner list by position,
        // and before the refresh that list can still be the pre-renumber one.
        const nextTrackMaps = attachMarkersToCorners(refreshed);
        if (cancelled) return;
        setData(stored);
        setTrackMapData(nextTrackMaps);
        setBackupHistory(readBackupHistory());
        setReminderNow(Date.now());
        hydrated.current = true;
        setReady(true);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (!hydrated.current) return;
    saveQueue.stage("app");
    const write = () => saveData(data, owner);
    pendingSaves.current.app = write;
    const timer = window.setTimeout(() => {
      if (pendingSaves.current.app !== write) return;
      pendingSaves.current.app = undefined;
      beginSave("app", write);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [data, beginSave, saveQueue, owner]);

  useEffect(() => {
    if (!hydrated.current) return;
    saveQueue.stage("trackMap");
    const write = () => saveTrackMapData(trackMapData, owner);
    pendingSaves.current.trackMap = write;
    const timer = window.setTimeout(() => {
      if (pendingSaves.current.trackMap !== write) return;
      pendingSaves.current.trackMap = undefined;
      beginSave("trackMap", write);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [trackMapData, beginSave, saveQueue, owner]);

  /**
   * Writes anything still waiting on its debounce timer when the app is put away.
   *
   * Those timers do not fire once the page is hidden, and iOS suspends a backgrounded PWA and may
   * kill it without ever resuming — so an edit made in the last moment before the phone went into
   * a pocket was lost, silently, while the indicator still read "Saving…". visibilitychange and
   * pagehide are the events that actually fire on iOS; beforeunload does not.
   */
  useEffect(() => {
    const flush = () => {
      if (restoreInProgress.current) return;
      const { app, trackMap } = pendingSaves.current;
      pendingSaves.current = {};
      if (app) beginSave("app", app);
      if (trackMap) beginSave("trackMap", trackMap);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const onPageHide = () => {
      if (restoreInProgress.current) return;
      flush();
      // Release only after pending writes finish. A suspended/killed page falls back to expiry.
      void saveQueue.idle().then(endEditing);
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [beginSave, saveQueue, endEditing]);

  useEffect(() => {
    const refreshReminder = () => {
      if (document.visibilityState === "hidden") return;
      setBackupHistory(readBackupHistory());
      setReminderNow(Date.now());
    };
    window.addEventListener("focus", refreshReminder);
    window.addEventListener("storage", refreshReminder);
    document.addEventListener("visibilitychange", refreshReminder);
    return () => {
      window.removeEventListener("focus", refreshReminder);
      window.removeEventListener("storage", refreshReminder);
      document.removeEventListener("visibilitychange", refreshReminder);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsStandalone(window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
      setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!showEventForm && !showSessionForm && !showRunHistoryForm && !showSaveTemplateForm && !showApplyTemplateForm && !pendingImport) return;

    const root = document.documentElement;
    const viewport = window.visualViewport;
    const listenerOptions = { passive: true } as const;
    const updateViewport = () => {
      root.style.setProperty("--visual-viewport-height", `${viewport?.height ?? window.innerHeight}px`);
      root.style.setProperty("--visual-viewport-offset-top", `${viewport?.offsetTop ?? 0}px`);
    };

    updateViewport();
    window.addEventListener("resize", updateViewport);
    viewport?.addEventListener("resize", updateViewport);
    viewport?.addEventListener("scroll", updateViewport, listenerOptions);

    return () => {
      window.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("scroll", updateViewport);
      root.style.removeProperty("--visual-viewport-height");
      root.style.removeProperty("--visual-viewport-offset-top");
    };
  }, [pendingImport, showApplyTemplateForm, showEventForm, showRunHistoryForm, showSaveTemplateForm, showSessionForm]);

  const selectedEvent = useMemo(() => data.events.find((event) => event.id === eventId), [data.events, eventId]);
  const selectedSession = useMemo(
    () => selectedEvent?.sessions.find((session) => session.id === sessionId),
    [selectedEvent, sessionId],
  );
  const selectedRun = useMemo(
    () => selectedSession?.runs.find((run) => run.id === runId),
    [selectedSession, runId],
  );
  const activeEvent = data.events.find((event) => event.id === data.lastEventId) ?? data.events[0];
  const historicalRuns = useMemo(() => recordedRuns(data.events), [data.events]);
  const tyreAges = useMemo(() => tyreUsageByRun(data), [data]);

  /**
   * Every past Run, keyed by the Layout its Event named, for the Track Map pages' gearing and
   * pressure histories.
   *
   * Assembled here because this is the only component holding both the Events and the Track Maps.
   * An Event with no saved Layout contributes only its track name, so a Layout showing nothing can
   * explain why rather than appearing to have no history.
   */
  const runHistory = useMemo<RunHistory>(() => {
    const byLayout: RunHistory["byLayout"] = [];
    const unlinkedTrackNames: string[] = [];

    for (const event of data.events) {
      if (!event.trackLayoutId) {
        if (event.track.trim()) unlinkedTrackNames.push(event.track);
        continue;
      }
      for (const session of event.sessions) {
        // What the Session actually ran in, not the Event's: a wet Heat 2 was previously listed
        // as dry. The pressure history depends on this far more than the gearing one does.
        const conditions = sessionConditions(event, session);
        for (const run of session.runs) {
          byLayout.push({
            layoutId: event.trackLayoutId,
            front: run.setup.frontSprocket,
            rear: run.setup.rearSprocket,
            fastestLap: run.fastestLap,
            maxRpm: run.maxRpm,
            tyres: run.tyres,
            condition: conditions.condition,
            trackTemperature: conditions.trackTemperature,
            ambientTemperature: conditions.ambientTemperature,
            date: event.startDate,
            eventName: event.name,
            sessionName: session.name,
            runNumber: run.number,
            runId: run.id,
          });
        }
      }
    }

    return { byLayout, unlinkedTrackNames };
  }, [data.events]);

  /**
   * What pressures have done at this circuit before, for the Run being edited.
   *
   * Only past Runs in the condition this Session is actually running in: a dry figure beside a wet
   * Run would mislead worse than nothing. The Run being edited is left out, or once its own hot
   * pressures were entered it would be offered as its own comparison. Other Runs from today's
   * Session stay in, since Run 1 is the best guide there is to Run 2.
   */
  const pressureHint = useMemo<PressureHint | null>(() => {
    if (!selectedEvent?.trackLayoutId || !selectedSession || !selectedRun) return null;
    const here = sessionConditions(selectedEvent, selectedSession);
    const group = summarisePressure(runHistory.byLayout.filter((entry) =>
      entry.layoutId === selectedEvent.trackLayoutId && entry.runId !== selectedRun.id,
    )).find((candidate) => candidate.condition === here.condition);
    if (!group) return null;

    const typed = here.trackTemperature.trim() === "" ? null : Number(here.trackTemperature);
    const today = typed !== null && Number.isFinite(typed) ? typed : null;
    return { condition: here.condition, group, closest: closestByTemperature(group.rows, today) };
  }, [runHistory, selectedEvent, selectedSession, selectedRun]);

  function flash(message: string) {
    setToast(message);
  }

  function openEvent(id: string) {
    setEventId(id);
    setSessionId(null);
    setRunId(null);
    setData((current) => ({ ...current, lastEventId: id }));
    setScreen("event");
  }

  function openSession(id: string) {
    setSessionId(id);
    setRunId(null);
    setScreen("session");
  }

  function openRun(id: string) {
    setRunBack("session");
    setRunId(id);
    setScreen("run");
  }

  function openJournalRun(entry: HistoricalRun) {
    setEventId(entry.eventId);
    setSessionId(entry.sessionId);
    setRunId(entry.run.id);
    setRunBack("journal");
    setScreen("run");
  }

  function compareExperiment(baselineId: string, testId: string) {
    setCompareIds([baselineId, testId]);
    setCompareBack(screen === "journal" ? "journal" : "run");
    setScreen("compare");
  }

  function updateEvent(id: string, updater: (event: EventRecord) => EventRecord) {
    setData((current) => ({
      ...current,
      events: current.events.map((event) => (event.id === id ? updater(event) : event)),
    }));
  }

  function updateSession(id: string, updater: (session: SessionRecord) => SessionRecord) {
    if (!selectedEvent) return;
    updateEvent(selectedEvent.id, (event) => ({
      ...event,
      updatedAt: new Date().toISOString(),
      sessions: event.sessions.map((session) => (session.id === id ? updater(session) : session)),
    }));
  }

  function updateRun(id: string, updater: (run: RunRecord) => RunRecord) {
    if (!selectedSession) return;
    updateSession(selectedSession.id, (session) => ({
      ...session,
      runs: session.runs.map((run) =>
        run.id === id ? { ...updater(run), updatedAt: new Date().toISOString() } : run,
      ),
    }));
  }

  function createEvent(input: Omit<EventRecord, "id" | "sessions" | "createdAt" | "updatedAt">) {
    const now = new Date().toISOString();
    const event: EventRecord = {
      ...input,
      id: crypto.randomUUID(),
      sessions: [],
      createdAt: now,
      updatedAt: now,
    };
    setData((current) => ({ ...current, events: [event, ...current.events], lastEventId: event.id }));
    setShowEventForm(false);
    openEvent(event.id);
  }

  function openNewEventForm() {
    setEditingEventId(null);
    setShowEventForm(true);
  }

  function openEditEventForm(id: string) {
    setEditingEventId(id);
    setShowEventForm(true);
  }

  function closeEventForm() {
    setShowEventForm(false);
    setEditingEventId(null);
  }

  function saveEvent(input: EventFormData) {
    if (!editingEventId) {
      createEvent(input);
      return;
    }

    updateEvent(editingEventId, (event) => ({
      ...event,
      ...input,
      updatedAt: new Date().toISOString(),
    }));
    closeEventForm();
    flash(t("Event updated"));
  }

  function createSession(input: SessionFormData) {
    if (!selectedEvent) return;
    const session: SessionRecord = {
      ...sessionFields(input),
      id: crypto.randomUUID(),
      runs: [],
      createdAt: new Date().toISOString(),
    };
    updateEvent(selectedEvent.id, (event) => ({
      ...event,
      updatedAt: new Date().toISOString(),
      sessions: [...event.sessions, session],
    }));
    setShowSessionForm(false);
    setSessionId(session.id);
    setScreen("session");
  }

  function openNewSessionForm() {
    setEditingSessionId(null);
    setShowSessionForm(true);
  }

  function openEditSessionForm(id: string) {
    setEditingSessionId(id);
    setShowSessionForm(true);
  }

  function closeSessionForm() {
    setShowSessionForm(false);
    setEditingSessionId(null);
  }

  function saveSession(input: SessionFormData) {
    if (!editingSessionId) {
      createSession(input);
      return;
    }

    updateSession(editingSessionId, (session) => ({ ...session, ...sessionFields(input) }));
    closeSessionForm();
    flash(t("Session updated"));
  }

  function addRun(source?: RunRecord) {
    if (!selectedSession) return;
    const run = createRun(nextRunNumber(selectedSession.runs), source);
    updateSession(selectedSession.id, (session) => ({ ...session, runs: [...session.runs, run] }));
    setRunId(run.id);
    setRunBack("session");
    setScreen("run");
    setShowRunHistoryForm(false);
    if (source) flash(t("Cold tyres and setup copied from Run {number}", { number: String(source.number).padStart(2, "0") }));
  }

  function saveSetupTemplate(name: string) {
    if (!selectedRun) return;
    const now = new Date().toISOString();
    const template: SetupTemplate = {
      id: crypto.randomUUID(),
      name,
      setup: structuredClone(selectedRun.setup),
      createdAt: now,
      updatedAt: now,
    };
    setData((current) => ({ ...current, setupTemplates: [...current.setupTemplates, template] }));
    setShowSaveTemplateForm(false);
    flash(t("{name} saved as a setup template", { name }));
  }

  function applySetupTemplate(id: string) {
    if (!selectedRun) return;
    const template = data.setupTemplates.find((candidate) => candidate.id === id);
    if (!template) return;
    updateRun(selectedRun.id, (run) => ({ ...run, setup: structuredClone(template.setup) }));
    setShowApplyTemplateForm(false);
    flash(t("{name} applied", { name: template.name }));
  }

  function requestDelete(target: DeleteTarget) {
    setDeleteTarget(target);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "event") {
      setData((current) => {
        const events = current.events.filter((event) => event.id !== deleteTarget.id);
        return {
          ...current,
          events,
          lastEventId: current.lastEventId === deleteTarget.id ? events[0]?.id ?? null : current.lastEventId,
        };
      });
      setScreen("events");
      setEventId(null);
    } else if (deleteTarget.kind === "session" && selectedEvent) {
      updateEvent(selectedEvent.id, (event) => ({
        ...event,
        sessions: event.sessions.filter((session) => session.id !== deleteTarget.id),
        updatedAt: new Date().toISOString(),
      }));
      setScreen("event");
      setSessionId(null);
    } else if (deleteTarget.kind === "run" && selectedSession) {
      updateSession(selectedSession.id, (session) => ({
        ...session,
        runs: session.runs.filter((run) => run.id !== deleteTarget.id),
      }));
      setScreen("session");
      setRunId(null);
    } else if (deleteTarget.kind === "template") {
      setData((current) => ({
        ...current,
        setupTemplates: current.setupTemplates.filter((template) => template.id !== deleteTarget.id),
      }));
    }
    flash(t("{name} deleted", { name: deleteTarget.name }));
    setDeleteTarget(null);
  }

  /**
   * Opens the comparison on the two Runs most worth looking at from here.
   *
   * Two Runs in this Session is the common case and stays the default. With only one, that Run is
   * paired with the most recent Run recorded anywhere, which is the whole point of comparing
   * across Events: the first Run of a day has nothing to compare against within its own Session.
   *
   * The older Run goes first, so the summary's "second compared with first" reads as the change.
   */
  function startCompare() {
    setCompareBack("session");
    if (historicalRuns.length < 2) return;
    const sessionRuns = selectedSession?.runs ?? [];
    const newestFirst = [...historicalRuns].sort((a, b) => b.run.recordedAt.localeCompare(a.run.recordedAt));

    if (sessionRuns.length >= 2) {
      const [older, newer] = sessionRuns.slice(-2);
      setCompareIds([older.id, newer.id]);
    } else if (sessionRuns.length === 1) {
      const previous = newestFirst.find((item) => item.run.id !== sessionRuns[0].id);
      if (!previous) return;
      setCompareIds([previous.run.id, sessionRuns[0].id]);
    } else {
      setCompareIds([newestFirst[1].run.id, newestFirst[0].run.id]);
    }
    setScreen("compare");
  }

  async function exportJson() {
    if (exportInProgress.current) return;
    exportInProgress.current = true;
    setExporting(true);
    try {
      const backup = await buildFullBackup(data, trackMapData);
      // Large media backups can finish after another tab takes over. Still export the copy,
      // but only record a current full backup after rechecking ownership transactionally.
      let localCopy = !canWrite();
      if (!localCopy) {
        try { await renewWriter(owner); }
        catch { stopEditing(); localCopy = true; }
      }
      downloadFile(`kart-data-${localCopy ? "local-copy" : "backup"}-${localDate()}.json`, backup, "application/json");
      if (localCopy) {
        flash(t("This tab's recorded data exported as a separate copy"));
        return;
      }
      const history = { lastExportAt: Date.now(), dismissedUntil: 0 };
      writeBackupHistory(history);
      setBackupHistory(history);
      setReminderNow(history.lastExportAt);
      flash(t("Full backup exported, including Track Maps"));
    } catch {
      flash(t("Backup could not be created"));
    } finally {
      exportInProgress.current = false;
      setExporting(false);
    }
  }

  function dismissBackupReminder() {
    const now = Date.now();
    const history = { ...backupHistory, dismissedUntil: now + ONE_DAY };
    writeBackupHistory(history);
    setBackupHistory(history);
    setReminderNow(now);
  }

  function exportCsv() {
    downloadFile(`kart-data-${localDate()}.csv`, buildCsv(data, trackMapData), "text/csv;charset=utf-8");
    flash(t("Excel-ready CSV exported"));
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const normalized = parseFullBackup(parsed);
      if (!normalized) throw new Error("Invalid backup");
      setPendingImport(normalized);
      setRestoreFailed(false);
    } catch {
      flash(t("That file is not a valid Kart Data backup"));
    }
  }

  async function confirmImport() {
    if (!pendingImport || restoreInProgress.current || !canWrite()) return;
    restoreInProgress.current = true;
    setRestoring(true);
    setRestoreFailed(false);
    // Disarm old timers and drain active writes before replacing any stores.
    pendingSaves.current = {};
    try {
      await saveQueue.idle();
      if (!canWrite()) throw new WriterConflictError();
      await restoreFullData(pendingImport.appData, pendingImport.trackMapData, owner);
      setData(pendingImport.appData);
      setTrackMapData(pendingImport.trackMapData);
      setBackupHistory(readBackupHistory());
      setReminderNow(Date.now());
      hydrated.current = true;
      setLoadFailed(false);
      setReady(true);
      saveQueue.reset();
      setPendingImport(null);
      setEventId(null);
      setSessionId(null);
      setRunId(null);
      setScreen("home");
      flash(t("Backup restored"));
    } catch (error) {
      if (error instanceof WriterConflictError) stopEditing();
      saveQueue.markFailed("app");
      saveQueue.markFailed("trackMap");
      setRestoreFailed(true);
    } finally {
      restoreInProgress.current = false;
      setRestoring(false);
    }
  }

  function retrySaving() {
    if (restoreInProgress.current) return;
    pendingSaves.current = {};
    beginSave("app", () => saveData(data, owner));
    beginSave("trackMap", () => saveTrackMapData(trackMapData, owner));
  }

  const editingNotice = lost ? <Modal labelledBy="editing-paused-title" onDismiss={() => {}} centered role="alertdialog">
    <div className="modal-sheet modal-compact">
      <h2 id="editing-paused-title">{t("Editing paused in this tab")}</h2>
      <p>{t("Another tab may be editing, or device storage could not be checked. This tab cannot save over newer records. Your current forms remain open behind this notice.")}</p>
      <p>{ready ? t("Export this tab's recorded data before reloading if needed. Unsaved form, photo and recording drafts are not included in that backup; reloading discards those drafts.") : t("Records have not loaded in this tab. Reload to retry safely; no backup can be exported from an unread snapshot.")}</p>
      <div className="storage-actions">
        <button className="button button-primary" data-dialog-initial-focus disabled={!ready || exporting} onClick={exportJson}>{t("Export this tab's records")}</button>
        <button className="button button-secondary" onClick={() => window.location.reload()}>{t("Reload latest records")}</button>
      </div>
    </div>
  </Modal> : null;

  if (!ready) {
    return (
      <main className="loading-screen">
        <span className="brand-mark"><Gauge /></span>
        {loadFailed ? (
          <section className="storage-recovery" role="alert" inert={pendingImport !== null}>
            <h1>{t("Your records could not be loaded")}</h1>
            <p>{t("Editing is paused to protect your saved data. Check that this browser allows device storage, then try again. Do not clear browser data.")}</p>
            <button className="button button-primary" onClick={() => {
              setLoadFailed(false);
              setLoadAttempt((attempt) => attempt + 1);
            }}>{t("Retry loading")}</button>
            <p className="recovery-backup-copy">{t("If you have a valid JSON backup, you can restore it here to replace the unreadable records.")}</p>
            <button className="button button-secondary" onClick={() => importRef.current?.click()}>{t("Restore JSON backup")}</button>
            <input className="visually-hidden" ref={importRef} type="file" accept="application/json,.json" onChange={importBackup} />
          </section>
        ) : <p>{t("Loading Kart Data…")}</p>}
        {pendingImport && <ImportConfirmModal data={pendingImport} busy={restoring} failed={restoreFailed} onCancel={() => setPendingImport(null)} onConfirm={confirmImport} />}
        {editingNotice}
        {toast && <div className="toast" role="status">{toast}</div>}
      </main>
    );
  }

  let content: ReactNode;
  const hasRecords = data.events.length > 0 || data.setupTemplates.length > 0 || data.tyreSets.length > 0 || data.components.length > 0
    || trackMapData.tracks.length > 0 || trackMapData.layouts.length > 0
    || trackMapData.visits.length > 0 || trackMapData.assets.length > 0;
  const backupReminder = backupIsDue(hasRecords, backupHistory, reminderNow) ? (
    <section className="backup-reminder" aria-labelledby="backup-reminder-title">
      <h2 id="backup-reminder-title">{t("Keep a backup of your track days")}</h2>
      <p>{t("Export a full backup now, then weekly while you are recording. It includes your setups, track notes and map images.")}</p>
      <div className="storage-actions">
        <button className="button button-primary" disabled={exporting} onClick={exportJson}><Download />{exporting ? t("Exporting backup…") : t("Export full backup")}</button>
        <button className="button button-secondary" onClick={dismissBackupReminder}>{t("Remind me tomorrow")}</button>
      </div>
    </section>
  ) : null;

  if (screen === "home") {
    content = (
      <>
        <TopBar
          title="Kart Data"
          subtitle={t("Trackside recorder")}
          action={
            <IconButton label={t("Data and settings")} onClick={() => setScreen("settings")}>
              <Settings />
            </IconButton>
          }
        />
        <div className="page-content">
          {backupReminder}
          <p className="eyebrow">{new Intl.DateTimeFormat(dateLocale, { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
          <h1>{activeEvent ? t("Ready for the next run?") : t("Start your first event")}</h1>
          <p className="lead">{activeEvent ? t("Resume the active event or start a new one.") : t("Create an event, add a session, then record each run.")}</p>

          {activeEvent ? (
            <article className="summary-card">
              <div className="card-head"><span className="badge">{t("Active event")}</span><span className="muted">{formatDate(activeEvent.startDate, t, dateLocale)}</span></div>
              <h2>{activeEvent.name}</h2>
              <p className="muted">{activeEvent.track || t("Track not set")} · {t(activeEvent.condition)}</p>
              <div className="stat-grid">
                <Stat label={t("Sessions")} value={String(activeEvent.sessions.length)} />
                <Stat label={t("Runs")} value={String(activeEvent.sessions.reduce((count, session) => count + session.runs.length, 0))} />
                <Stat label={t("Track")} value={activeEvent.trackTemperature ? `${activeEvent.trackTemperature} °C` : "—"} />
              </div>
              <button className="button button-primary button-block" type="button" onClick={() => openEvent(activeEvent.id)}>
                {t("Resume recording")} <ChevronRight />
              </button>
            </article>
          ) : (
            <EmptyState
              icon={<Flag />}
              title={t("No events yet")}
              text={t("Your records stay on this device and work without an account.")}
              action={<button className="button button-primary" onClick={openNewEventForm}><Plus /> {t("New event")}</button>}
            />
          )}

          {activeEvent && <button className="button button-secondary button-block standalone-action" onClick={openNewEventForm}><Plus /> {t("New event")}</button>}

          <section className="list-section">
            <div className="section-heading"><h2>{t("Track tools")}</h2></div>
            <button type="button" className="list-item" onClick={() => setScreen("setup-guide")}>
              <span className="list-icon"><SlidersHorizontal /></span>
              <span className="list-copy"><strong>{t("Kart setup guide")}</strong><span>{t("Match driver feedback to a setup test")}</span></span>
              <ChevronRight />
            </button>
            <button type="button" className="list-item" aria-label={t("Component-life notebook")} onClick={() => setScreen("components")}><span className="list-icon"><Wrench /></span><span className="list-copy"><strong>{t("Component-life notebook")}</strong><span>{t("Part usage, service records and your maintenance reminders")}</span></span><ChevronRight /></button>
            <button className="list-item" onClick={() => setScreen("track-maps")}>
              <span className="list-icon"><MapPinned /></span>
              <span className="list-copy"><strong>{t("Track Library")}</strong><span>{t("Map corners, braking points and reference notes")}</span></span>
              <ChevronRight />
            </button>
            <button className="list-item" onClick={() => setScreen("journal")}>
              <span className="list-icon"><BookOpen /></span>
              <span className="list-copy"><strong>{t("Setup experiment journal")}</strong><span>{t("Changes, expectations and outcomes across your Runs")}</span></span>
              <ChevronRight />
            </button>
            <button className="list-item" aria-label={t("Tyre-set history")} onClick={() => setScreen("tyres")}><span className="list-icon"><CircleGauge /></span><span className="list-copy"><strong>{t("Tyre-set history")}</strong><span>{t("Named sets, accumulated laps and recorded heat cycles")}</span></span><ChevronRight /></button>
          </section>

          {data.events.length > 0 && (
            <section className="list-section">
              <div className="section-heading"><h2>{t("Recent events")}</h2><button className="text-button" onClick={() => setScreen("events")}>{t("View all")}</button></div>
              <div className="item-list">
                {data.events.slice(0, 3).map((event) => (
                  <button className="list-item" key={event.id} onClick={() => openEvent(event.id)}>
                    <span className="list-icon"><Flag /></span>
                    <span className="list-copy"><strong>{event.name}</strong><span>{formatDate(event.startDate, t, dateLocale)} · {event.sessions.length} sessions</span></span>
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </>
    );
  } else if (screen === "setup-guide") {
    content = <><TopBar title="Kart Data" onBack={() => setScreen("home")} /><SetupGuide /></>;
  } else if (screen === "events") {
    content = (
      <>
        <TopBar title={t("All events")} subtitle={counted(data.events.length, "event")} onBack={() => setScreen("home")} />
        <div className="page-content">
          <div className="section-heading"><h1>{t("Events")}</h1><button className="button button-primary button-small" onClick={openNewEventForm}><Plus /> {t("New")}</button></div>
          {data.events.length ? (
            <div className="item-list">
              {data.events.map((event) => (
                <button className="list-item" key={event.id} onClick={() => openEvent(event.id)}>
                  <span className="list-icon"><Flag /></span>
                  <span className="list-copy"><strong>{event.name}</strong><span>{event.track || t("Track not set")} · {formatDate(event.startDate, t, dateLocale)}</span></span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          ) : (
            <EmptyState icon={<History />} title={t("No events")} text={t("Create an event to begin recording.")} />
          )}
        </div>
      </>
    );
  } else if (screen === "event" && selectedEvent) {
    content = (
      <>
        <TopBar
          title={selectedEvent.name}
          subtitle={formatDate(selectedEvent.startDate, t, dateLocale)}
          onBack={() => setScreen("home")}
          action={
            <>
              <IconButton label={t("Edit event")} onClick={() => openEditEventForm(selectedEvent.id)}><Pencil /></IconButton>
              <IconButton label={t("Delete event")} onClick={() => requestDelete({ kind: "event", id: selectedEvent.id, name: selectedEvent.name })}><Trash2 /></IconButton>
            </>
          }
        />
        <div className="page-content">
          <article className="summary-card">
            <div className="card-head"><div><p className="eyebrow">{t("EVENT CONDITIONS")}</p><h1>{selectedEvent.weather || t(selectedEvent.condition)}</h1></div><span className="badge">{t(selectedEvent.type)}</span></div>
            <p className="muted">{selectedEvent.track || t("Track not set")}</p>
            <div className="stat-grid">
              <Stat label={t("Ambient")} value={selectedEvent.ambientTemperature ? `${selectedEvent.ambientTemperature} °C` : "—"} />
              <Stat label={t("Track")} value={selectedEvent.trackTemperature ? `${selectedEvent.trackTemperature} °C` : "—"} />
              <Stat label={t("Surface")} value={t(selectedEvent.condition)} />
            </div>
          </article>
          <button className="button button-soft button-block" onClick={() => { setBriefingBack("event"); setScreen("briefing"); }}><BookOpen /> {t("Returning-to-track briefing")}</button>
          <section className="list-section">
            <div className="section-heading"><h2>{t("Sessions")}</h2><span className="muted">{selectedEvent.sessions.length}</span></div>
            {selectedEvent.sessions.length ? (
              <div className="item-list">
                {selectedEvent.sessions.map((session) => {
                  // A Session's own condition is shown only where it was set for that Session,
                  // which is what makes a wet Heat 2 visible in a dry day's list.
                  const resolved = sessionConditions(selectedEvent, session);
                  const ownCondition = resolved.inherited.condition ? "" : ` · ${t(resolved.condition)}`;
                  return (
                    <button className="list-item" key={session.id} onClick={() => openSession(session.id)}>
                      <span className="list-icon">{session.type === "Final" ? <Trophy /> : <Timer />}</span>
                      <span className="list-copy"><strong>{session.name}</strong><span>{session.runs.length} runs · Best {bestLap(session)}{ownCondition}</span></span>
                      <ChevronRight />
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={<Timer />} title={t("No sessions yet")} text={t("Add the first practice, qualifying, heat or final session.")} />
            )}
            <button className="button button-primary button-block standalone-action" onClick={openNewSessionForm}><Plus /> {t("Add session")}</button>
          </section>
        </div>
      </>
    );
  } else if (screen === "session" && selectedEvent && selectedSession) {
    const unfinishedRun = [...selectedSession.runs].reverse().find((run) => !run.completed);
    const lapTotal = runLapTotal(selectedSession.runs);
    content = (
      <>
        <TopBar
          title={selectedSession.name}
          subtitle={selectedEvent.name}
          onBack={() => setScreen("event")}
          action={
            <>
              <IconButton label={t("Edit session")} onClick={() => openEditSessionForm(selectedSession.id)}><Pencil /></IconButton>
              <IconButton label={t("Delete session")} onClick={() => requestDelete({ kind: "session", id: selectedSession.id, name: selectedSession.name })}><Trash2 /></IconButton>
            </>
          }
        />
        <div className="page-content">
          <article className="summary-card">
            <div className="card-head"><div><p className="eyebrow">{t("SESSION SUMMARY")}</p><h1>{t("{count} recorded runs", { count: selectedSession.runs.length })}</h1></div><span className="badge">{t(selectedSession.type)}</span></div>
            <div className="stat-grid">
              <Stat label={t("Best")} value={bestLap(selectedSession)} />
              <Stat label={t("Laps")} value={lapTotal.laps === null ? "—" : String(lapTotal.laps)} />
              <Stat label={t("Start")} value={selectedSession.startTime || "—"} />
            </div>
            <SessionConditionsLine event={selectedEvent} session={selectedSession} />
            {lapTotal.missing > 0 && <p className="help-text">{t("Missing or invalid lap counts: {count}. The total is incomplete.", { count: lapTotal.missing })}</p>}
            {lapTotal.laps === null && <p className="field-warning">{t("The lap total is too large. Check the recorded lap counts.")}</p>}
          </article>
          <div className="action-stack">
            <button className="button button-soft button-block" onClick={() => { setBriefingBack("session"); setScreen("briefing"); }}><BookOpen /> {t("Returning-to-track briefing")}</button>
            <button className="button button-soft button-block" onClick={() => setScreen("session-track-notes")}><MapPinned /> {t("Track notes")}</button>
            {!selectedEvent.trackLayoutId && <p className="help-text session-track-help">{t("Edit this Event and choose a saved Track Layout before adding Session Track notes.")}</p>}
            {unfinishedRun && <button className="button button-primary button-block" onClick={() => {
              updateRun(unfinishedRun.id, (run) => ({ ...run, recordingPhase: "after" }));
              openRun(unfinishedRun.id);
            }}><Timer /> {t("Record hot readings · Run {number}", { number: String(unfinishedRun.number).padStart(2, "0") })}</button>}
            <button className={`button ${unfinishedRun ? "button-secondary" : "button-primary"} button-block`} onClick={() => addRun()}><Plus /> {t("Add blank Run {number}", { number: String(nextRunNumber(selectedSession.runs)).padStart(2, "0") })}</button>
            {selectedSession.runs.length > 0 && <button className="button button-soft button-block" onClick={() => addRun(selectedSession.runs.at(-1))}><Copy /> {t("Duplicate last run")}</button>}
            {historicalRuns.length > 0 && <button className="button button-secondary button-block" onClick={() => setShowRunHistoryForm(true)}><History /> {t("Copy a historical run")}</button>}
            {/* Two Runs anywhere, not two in this Session: the first Run of a day used to have
                nothing to compare against, which is exactly when last time out is worth seeing. */}
            {historicalRuns.length > 1 && <button className="button button-secondary button-block" onClick={startCompare}><CircleGauge /> {t("Compare runs")}</button>}
            <button className="button button-secondary button-block" onClick={() => setScreen("timeline")}><ChartNoAxesCombined /> {t("Session timeline & charts")}</button>
          </div>
          <section className="list-section">
            <div className="section-heading"><h2>{t("Runs")}</h2><span className="muted">{t("Newest first")}</span></div>
            {selectedSession.runs.length ? (
              <div className="item-list">
                {[...selectedSession.runs].reverse().map((run) => (
                  <button className="list-item" key={run.id} onClick={() => openRun(run.id)}>
                    <span className="list-icon"><Route /></span>
                    <span className="list-copy"><strong>Run {String(run.number).padStart(2, "0")}{run.label ? ` · ${run.label}` : ""}</strong><span>{run.completed ? t("Completed") : runRecordingPhase(run) === "before" ? t("Before Run") : t("After Run")} · {t("{count} laps", { count: run.laps || "0" })} · {run.balance ? t(run.balance) : t("No feedback")}{run.driverDebrief ? ` · ${t("Audio note")}` : ""}{run.loggerPhoto ? ` · ${t("Logger photo")}` : ""}</span></span>
                    <span className="run-result"><strong>{run.fastestLap || "—"}</strong><span>{t("best lap")}</span></span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Route />} title={t("No runs yet")} text={t("Add a run before going on track, then enter hot readings afterwards.")} />
            )}
          </section>
        </div>
      </>
    );
  } else if (screen === "timeline" && selectedEvent && selectedSession) {
    content = <>
      <TopBar title={selectedSession.name} subtitle={selectedEvent.name} onBack={() => setScreen("session")} />
      <div className="page-content timeline-page">
        <h1>{t("Session timeline & charts")}</h1>
        <p className="lead">{t("Follow readings and recorded changes across successive Runs in this Session.")}</p>
        <p className="timeline-circuit">{selectedEvent.track || t("Track not set")}</p>
        <SessionConditionsLine event={selectedEvent} session={selectedSession} />
        <SessionTimeline session={selectedSession} metric={timelineMetric} temperatureView={timelineTemperature}
          onMetric={setTimelineMetric} onTemperatureView={setTimelineTemperature}
          onOpen={run => { setRunId(run.id); setRunBack("timeline"); setScreen("run"); }}
          onCompare={(baselineId, testId) => { setCompareIds([baselineId, testId]); setCompareBack("timeline"); setScreen("compare"); }} />
      </div>
    </>;
  } else if (screen === "run" && selectedSession && selectedRun) {
    content = (
      <RunEditor
        run={selectedRun}
        session={selectedSession}
        saveState={saveState}
        onBack={() => setScreen(runBack)}
        onUpdate={(updater) => updateRun(selectedRun.id, updater)}
        onDelete={() => requestDelete({ kind: "run", id: selectedRun.id, name: `Run ${String(selectedRun.number).padStart(2, "0")}` })}
        onComplete={() => {
          updateRun(selectedRun.id, (run) => ({ ...run, completed: true, recordingPhase: "after" }));
          setScreen(runBack === "timeline" || runBack === "tyres" || runBack === "components" ? runBack : "session");
          flash(t("Run {number} completed", { number: String(selectedRun.number).padStart(2, "0") }));
        }}
        templates={data.setupTemplates}
        tyreSets={data.tyreSets}
        components={data.components}
        tyreAge={tyreAges.get(selectedRun.id)}
        pressureHint={pressureHint}
        entry={historicalRuns.find(item => item.run.id === selectedRun.id)!}
        historicalRuns={historicalRuns}
        onCompare={compareExperiment}
        onSaveTemplate={() => setShowSaveTemplateForm(true)}
        onApplyTemplate={() => setShowApplyTemplateForm(true)}
        onHandover={() => setScreen("handover")}
        onDebrief={() => setScreen("debrief")}
        onLoggerPhoto={() => setScreen("logger")}
      />
    );
  } else if (screen === "logger" && selectedRun && selectedSession) {
    content = <><TopBar title={t("Data-logger photo capture")} subtitle={`${selectedSession.name} · Run ${String(selectedRun.number).padStart(2, "0")}`} action={<span className={`save-status ${saveState === "Error" ? "save-error" : photoBusy ? "save-unsaved" : ""}`}><span />{t(photoBusy && saveState !== "Error" ? "Not saved" : saveState)}</span>} onBack={() => {
      if (photoBusy) flash(t("Save or discard the photo draft before leaving."));
      else setScreen("run");
    }} /><LoggerPhotoPanel key={selectedRun.id} run={selectedRun} onSave={(photo, readings) => updateRun(selectedRun.id, run => ({ ...run, ...readings, loggerPhoto: photo }))} onRemove={() => updateRun(selectedRun.id, run => ({ ...run, loggerPhoto: undefined }))} onBusyChange={setPhotoBusy} /></>;
  } else if (screen === "debrief" && selectedRun && selectedSession) {
    content = <><TopBar title={t("Fast driver debrief")} subtitle={`${selectedSession.name} · Run ${String(selectedRun.number).padStart(2, "0")}`} action={<span className={`save-status ${saveState === "Error" ? "save-error" : debriefBusy ? "save-unsaved" : ""}`}><span />{t(debriefBusy && saveState !== "Error" ? "Not saved" : saveState)}</span>} onBack={() => {
      if (debriefBusy) flash(t("Stop recording, then save or discard the new note before leaving."));
      else setScreen("run");
    }} /><DriverDebriefPanel key={selectedRun.id} run={selectedRun} onChange={note => updateRun(selectedRun.id, run => ({ ...run, driverDebrief: note }))} onBusyChange={setDebriefBusy} /></>;
  } else if (screen === "handover" && selectedRun) {
    content = <><TopBar title={t("Mechanic handover card")} onBack={() => setScreen("run")} /><MechanicHandover data={data} entry={historicalRuns.find(entry => entry.run.id === selectedRun.id)!} /></>;
  } else if (screen === "compare") {
    content = <CompareRuns runs={historicalRuns} tyreSets={data.tyreSets} tyreAges={tyreAges} ids={compareIds} setIds={setCompareIds} onBack={() => setScreen(compareBack)} />;
  } else if (screen === "tyres") {
    content = <><TopBar title={t("Tyre-set history")} onBack={() => setScreen("home")} /><TyreSetLibrary data={data} onSave={set => setData(current => ({ ...current, tyreSets: current.tyreSets.some(item => item.id === set.id) ? current.tyreSets.map(item => item.id === set.id ? set : item) : [...current.tyreSets, set] }))} onOpen={entry => { setEventId(entry.eventId); setSessionId(entry.sessionId); setRunId(entry.run.id); setRunBack("tyres"); setScreen("run"); }} /></>;
  } else if (screen === "components") {
    content = <><TopBar title={t("Component-life notebook")} action={componentBusy ? <span className="save-status save-unsaved"><span />{t("Not saved")}</span> : undefined} onBack={() => {
      if (componentBusy) flash(t("Save or cancel open component and service forms before leaving or opening another record."));
      else setScreen("home");
    }} /><ComponentLifeNotebook data={data} onBusyChange={setComponentBusy} onSave={component => setData(current => ({ ...current, components: current.components.some(item => item.id === component.id) ? current.components.map(item => item.id === component.id ? component : item) : [...current.components, component] }))} onOpen={entry => { setEventId(entry.eventId); setSessionId(entry.sessionId); setRunId(entry.run.id); setRunBack("components"); setScreen("run"); }} /></>;
  } else if (screen === "briefing" && selectedEvent) {
    content = <><TopBar title={t("Returning-to-track briefing")} subtitle={selectedEvent.name} onBack={() => setScreen(briefingBack)} /><TrackBriefing events={data.events} event={selectedEvent} session={briefingBack === "session" ? selectedSession : undefined} maps={trackMapData} /></>;
  } else if (screen === "journal") {
    content = <><TopBar title={t("Setup experiment journal")} onBack={() => setScreen("home")} /><ExperimentJournal runs={historicalRuns} onOpen={openJournalRun} onCompare={compareExperiment} /></>;
  } else if (screen === "settings") {
    content = (
      <>
        <TopBar title={t("Data & settings")} subtitle={t("Stored on this device")} onBack={() => setScreen("home")} />
        <div className="page-content">
          <section className="settings-section">
            <div className="settings-heading"><span className="list-icon"><Database /></span><div><h1>{t("Backup your data")}</h1><p>{t("Without an account, this device is the only copy until you export a backup.")}</p></div></div>
            <p className="backup-history">{backupHistory.lastExportAt ? t("Last full backup export: {date}", {
              date: new Intl.DateTimeFormat(dateLocale, { dateStyle: "medium", timeStyle: "short" }).format(backupHistory.lastExportAt),
            }) : t("No full backup exported on this device yet.")}</p>
            <p className="backup-history">{t("Save the downloaded JSON file somewhere safe outside this browser.")}</p>
            <div className="action-stack">
              <button className="button button-primary button-block" disabled={exporting} onClick={exportJson}><Download /> {exporting ? t("Exporting backup…") : t("Export full backup")}</button>
              <button className="button button-secondary button-block" onClick={exportCsv}><Download /> {t("Export Excel-ready CSV")}</button>
              <button className="button button-secondary button-block" onClick={() => importRef.current?.click()}><Upload /> {t("Restore JSON backup")}</button>
              <input className="visually-hidden" ref={importRef} type="file" accept="application/json,.json" onChange={importBackup} />
            </div>
          </section>
          <section className="settings-section">
            <div className="settings-heading"><span className="list-icon"><Wrench /></span><div><h1>{t("Setup templates")}</h1><p>{t("Save a chassis setup from any Run, then apply it to a future Run in one tap.")}</p></div></div>
            {data.setupTemplates.length ? (
              <div className="template-list">
                {data.setupTemplates.map((template) => (
                  <div className="template-item" key={template.id}>
                    {/* Gearing identifies a saved setup more usefully than the rear sprocket
                        alone, which says nothing without the front it runs against. */}
                    <span className="list-copy"><strong>{template.name}</strong><span>{template.setup.axleType || t("Axle not set")} · {gearRatio(template.setup.frontSprocket, template.setup.rearSprocket) === null ? t("Sprocket not set") : `${template.setup.frontSprocket}/${template.setup.rearSprocket} · ${formatRatio(template.setup.frontSprocket, template.setup.rearSprocket)}`}</span></span>
                    <IconButton label={t("Delete {name}", { name: template.name })} onClick={() => requestDelete({ kind: "template", id: template.id, name: template.name })}><Trash2 /></IconButton>
                  </div>
                ))}
              </div>
            ) : <p className="help-text">{t("No templates yet. Open a Run, expand Chassis setup, then choose Save as template.")}</p>}
          </section>
          <section className="settings-section">
            <div className="settings-heading"><span className="list-icon"><MapPinned /></span><div><h1>{t("Track Library")}</h1><p>{t("Manage circuit layouts, map images and permanent reference markers.")}</p></div></div>
            <button className="button button-secondary button-block standalone-action" onClick={() => setScreen("track-maps")}><MapPinned /> {t("Manage Track Maps")}</button>
          </section>
          <section className="settings-section">
            <div className="settings-heading"><span className="list-icon"><Share2 /></span><div><h1>{t("Install on iPhone")}</h1><p>{isStandalone ? t("Kart Data is running from your Home Screen.") : t("Install it for a full-screen, app-like trackside experience.")}</p></div></div>
            {isStandalone ? (
              <div className="install-status"><Check /> {t("Installed")}</div>
            ) : (
              <ol className="install-steps">
                <li>{t("Open this website in Chrome or Safari.")}</li>
                <li>{t("Tap the Share button.")}</li>
                <li>{t("Choose Add to Home Screen, then tap Add.")}</li>
              </ol>
            )}
            {!isIOS && !isStandalone && <p className="help-text">{t("On another device, use the browser's Install or Add to Home Screen option.")}</p>}
          </section>
          <section className="settings-section">
            <h2>{t("Current storage")}</h2>
            <div className="stat-grid">
              <Stat label={t("Events")} value={String(data.events.length)} />
              <Stat label={t("Sessions")} value={String(data.events.reduce((sum, event) => sum + event.sessions.length, 0))} />
              <Stat label={t("Runs")} value={String(data.events.reduce((sum, event) => sum + event.sessions.reduce((count, session) => count + session.runs.length, 0), 0))} />
            </div>
            <p className="help-text">{t("{tracks} Tracks · {layouts} Layouts · {markers} Markers", { tracks: trackMapData.tracks.length, layouts: trackMapData.layouts.length, markers: trackMapData.layouts.reduce((sum, layout) => sum + layout.markers.length, 0) })}</p>
            <p className="help-text">{t("Clearing this browser's site data will remove these records. Export a backup regularly.")}</p>
          </section>
        </div>
      </>
    );
  } else if (screen === "track-maps") {
    content = (
      <TrackMapFeature
        data={trackMapData}
        mode="library"
        history={runHistory}
        onChange={(updater) => setTrackMapData(updater)}
        onBack={() => setScreen("home")}
        notify={flash}
      />
    );
  } else if (screen === "session-track-notes" && selectedEvent && selectedSession) {
    content = (
      <TrackMapFeature
        data={trackMapData}
        mode="session"
        session={{
          eventId: selectedEvent.id,
          sessionId: selectedSession.id,
          eventName: selectedEvent.name,
          sessionName: selectedSession.name,
          layoutId: selectedEvent.trackLayoutId,
          // What this Session ran in, not the Event's. It decides which reference note a marker
          // shows trackside, and is stamped onto the observations recorded here, so a wet
          // Session in a dry Event used to show dry notes and file its observations as dry.
          condition: sessionConditions(selectedEvent, selectedSession).condition,
        }}
        history={runHistory}
        onChange={(updater) => setTrackMapData(updater)}
        onBack={() => setScreen("session")}
        notify={flash}
      />
    );
  } else {
    content = (
      <>
        <TopBar title="Kart Data" subtitle={t("Trackside recorder")} onBack={() => setScreen("home")} />
        <div className="page-content"><EmptyState icon={<Flag />} title={t("Record not found")} text={t("It may have been deleted. Return home to continue.")} /></div>
      </>
    );
  }

  return (
    <main className="app-shell">
      <div className="phone-shell" inert={pendingImport !== null}>
        {saveState === "Error" && (
          <section className="storage-alert" role="alert">
            <strong>{t("Changes could not be saved")}</strong>
            <p>{t("Keep this app open. Retry saving or export a full backup to protect the records currently on screen.")}</p>
            <div className="storage-actions">
              <button className="button button-primary" onClick={retrySaving}>{t("Retry saving")}</button>
              <button className="button button-secondary" disabled={exporting} onClick={exportJson}><Download />{exporting ? t("Exporting backup…") : t("Export full backup")}</button>
            </div>
          </section>
        )}
        {content}
      </div>
      {showEventForm && (
        <EventModal
          event={editingEventId ? data.events.find((event) => event.id === editingEventId) : undefined}
          trackMapData={trackMapData}
          onClose={closeEventForm}
          onSave={saveEvent}
        />
      )}
      {showSessionForm && selectedEvent && (
        <SessionModal
          event={selectedEvent}
          session={editingSessionId ? selectedEvent.sessions.find((session) => session.id === editingSessionId) : undefined}
          onClose={closeSessionForm}
          onSave={saveSession}
        />
      )}
      {showRunHistoryForm && <RunHistoryModal runs={historicalRuns} onClose={() => setShowRunHistoryForm(false)} onCopy={addRun} />}
      {showSaveTemplateForm && selectedRun && <SaveTemplateModal run={selectedRun} onClose={() => setShowSaveTemplateForm(false)} onSave={saveSetupTemplate} />}
      {showApplyTemplateForm && <ApplyTemplateModal templates={data.setupTemplates} onClose={() => setShowApplyTemplateForm(false)} onApply={applySetupTemplate} />}
      {pendingImport && <ImportConfirmModal data={pendingImport} busy={restoring} failed={restoreFailed} onCancel={() => setPendingImport(null)} onConfirm={confirmImport} />}
      {deleteTarget && <DeleteModal target={deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />}
      {toast && <div className="toast" role="status"><Check /> {toast}</div>}
      {editingNotice}
    </main>
  );
}

/**
 * The conditions a Session ran in, and whether they were set for it or taken from its Event.
 * Saying which matters: a line reading "Dry" is ambiguous between "it was dry" and "nobody said".
 */
function SessionConditionsLine({ event, session }: { event: EventRecord; session: SessionRecord }) {
  const { t } = useTranslation();
  const resolved = sessionConditions(event, session);
  const own = !resolved.inherited.condition || !resolved.inherited.ambientTemperature || !resolved.inherited.trackTemperature;
  const parts = [
    t(resolved.condition),
    resolved.trackTemperature && t("track {value} °C", { value: resolved.trackTemperature }),
    resolved.ambientTemperature && t("ambient {value} °C", { value: resolved.ambientTemperature }),
    own ? t("set for this Session") : t("from the Event"),
  ].filter(Boolean);
  return <p className="muted session-conditions">{parts.join(" · ")}</p>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong></div>;
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}</label>;
}

/**
 * Says so when a lap time cannot be read, instead of letting it vanish from every figure.
 *
 * An unreadable lap is still stored and the Run still saves — the design forbids demanding a
 * field before a record can be kept — but it is left out of the Session best, the comparison
 * delta and the gearing history. That used to happen in silence, which is the same fault as
 * dropping a lap over a minute: the number is simply missing and nothing says why.
 *
 * Amber rather than an error: nothing is broken, the value just will not count.
 */
function LapWarning({ value }: { value: string }) {
  const { t } = useTranslation();
  if (value.trim() === "" || parseLapTime(value) !== null) return null;
  return <small className="field-warning">{t("Not read as a lap time, so it will not count towards best laps or comparisons. Use 52.400 or 1:02.500.")}</small>;
}

function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />;
}

function NumberInput({ unit, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { unit?: string }) {
  return <span className="input-with-unit"><input className="input" inputMode="decimal" {...props} />{unit && <span>{unit}</span>}</span>;
}

function keepFocusedFieldVisible(event: ReactFocusEvent<HTMLFormElement>) {
  const field = event.target;
  if (!(field instanceof HTMLElement)) return;

  window.setTimeout(() => {
    field.scrollIntoView({ block: "center", inline: "nearest" });
  }, 350);
}

function EventModal({ event, trackMapData, onClose, onSave }: { event?: EventRecord; trackMapData: TrackMapData; onClose: () => void; onSave: (event: EventFormData) => void }) {
  const { t, language } = useTranslation();
  const isEditing = Boolean(event);
  const [weatherState, setWeatherState] = useState<WeatherState>("idle");
  const [weatherMessage, setWeatherMessage] = useState(t("Uses your device location. You can still enter a value manually."));
  const [form, setForm] = useState<EventFormData>(() => event ? {
    name: event.name,
    track: event.track,
    trackLayoutId: event.trackLayoutId,
    startDate: event.startDate,
    endDate: event.endDate,
    type: event.type,
    weather: event.weather,
    ambientTemperature: event.ambientTemperature,
    trackTemperature: event.trackTemperature,
    condition: event.condition,
    notes: event.notes,
  } : {
    name: "",
    track: "",
    trackLayoutId: undefined,
    startDate: localDate(),
    endDate: "",
    type: "Practice",
    weather: "",
    ambientTemperature: "",
    trackTemperature: "",
    condition: "Dry",
    notes: "",
  });
  const layoutOptions = trackMapData.layouts.map((layout) => ({
    layout,
    track: trackMapData.tracks.find((candidate) => candidate.id === layout.trackId),
  })).filter((option) => option.track);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return;
    onSave({ ...form, name: form.name.trim(), track: form.track.trim() });
  }

  async function loadAmbientTemperature() {
    if (!("geolocation" in navigator)) {
      setWeatherState("error");
      setWeatherMessage(t("This browser does not support location access. Enter the temperature manually."));
      return;
    }

    setWeatherState("loading");
    setWeatherMessage(t("Finding your current location…"));

    try {
      const position = await getCurrentPosition();
      setWeatherMessage(t("Reading the current local temperature…"));

      const query = new URLSearchParams({
        latitude: position.coords.latitude.toString(),
        longitude: position.coords.longitude.toString(),
        current: "temperature_2m",
        temperature_unit: "celsius",
      });
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query.toString()}`, {
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error(`Weather request failed with ${response.status}`);

      const result: unknown = await response.json();
      const temperature = typeof result === "object" && result !== null && "current" in result
        && typeof result.current === "object" && result.current !== null && "temperature_2m" in result.current
        ? result.current.temperature_2m
        : undefined;
      if (typeof temperature !== "number" || !Number.isFinite(temperature)) throw new Error(t("Weather response did not include a temperature"));

      setForm((current) => ({ ...current, ambientTemperature: temperature.toFixed(1) }));
      setWeatherState("success");
      setWeatherMessage(t("Updated from your current location at {time}.", {
        time: new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date()),
      }));
    } catch (error) {
      setWeatherState("error");
      setWeatherMessage(locationErrorMessage(error, t));
    }
  }

  return (
    <Modal labelledBy="event-form-title" onDismiss={onClose}>
      <form className="modal-sheet" onFocusCapture={keepFocusedFieldVisible} onSubmit={submit}>
        <div className="modal-head"><div><p className="eyebrow">{isEditing ? t("EDIT EVENT") : t("NEW EVENT")}</p><h2 id="event-form-title">{isEditing ? t("Edit event") : t("Create event")}</h2></div><IconButton label={t("Close")} onClick={onClose}><X /></IconButton></div>
        <div className="form-grid">
          <Field label={t("Event name")} className="field-full"><TextInput required data-dialog-initial-focus placeholder={t("e.g. Whilton Mill Practice")} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label={t("Saved Track Layout")} className="field-full">
            <select
              className="select"
              value={form.trackLayoutId ?? ""}
              onChange={(event) => {
                const option = layoutOptions.find((candidate) => candidate.layout.id === event.target.value);
                setForm({ ...form, trackLayoutId: option?.layout.id || undefined, track: option?.track?.name ?? form.track });
              }}
            >
              <option value="">{t("No saved layout")}</option>
              {layoutOptions.map(({ layout, track }) => <option key={layout.id} value={layout.id}>{track?.name} · {layout.name}</option>)}
            </select>
          </Field>
          <Field label={t("Track name")} className="field-full"><TextInput placeholder={t("Circuit name")} value={form.track} onChange={(event) => setForm({ ...form, track: event.target.value, trackLayoutId: undefined })} /></Field>
          <Field label={t("Start date")}><TextInput type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></Field>
          <Field label={t("End date")}><TextInput type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></Field>
          <Field label={t("Event type")}><select className="select" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as EventRecord["type"] })}>{eventTypes.map((type) => <option key={type} value={type}>{t(type)}</option>)}</select></Field>
          <Field label={t("Track condition")}><select className="select" value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value as EventRecord["condition"] })}>{conditions.map((condition) => <option key={condition} value={condition}>{t(condition)}</option>)}</select></Field>
          <Field label={t("Weather")} className="field-full"><TextInput placeholder={t("e.g. Clear, light wind")} value={form.weather} onChange={(event) => setForm({ ...form, weather: event.target.value })} /></Field>
          <Field label={t("Ambient temperature")}><NumberInput unit="°C" value={form.ambientTemperature} onChange={(event) => setForm({ ...form, ambientTemperature: event.target.value })} /></Field>
          <Field label={t("Track temperature")}><NumberInput unit="°C" value={form.trackTemperature} onChange={(event) => setForm({ ...form, trackTemperature: event.target.value })} /></Field>
          <div className="weather-fetch field-full">
            <button className="button button-soft button-small" type="button" disabled={weatherState === "loading"} onClick={loadAmbientTemperature}>
              {weatherState === "loading" ? <span className="spinner"><LoaderCircle /></span> : <LocateFixed />}
              {weatherState === "loading" ? t("Getting temperature…") : t("Get current temperature")}
            </button>
            <p className={`weather-message ${weatherState === "error" ? "weather-error" : ""}`} aria-live="polite">
              {weatherMessage} Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.
            </p>
          </div>
          <Field label={t("Notes")} className="field-full"><textarea className="textarea" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        </div>
        <button className="button button-primary button-block" type="submit">{isEditing ? <Check /> : <Plus />} {isEditing ? t("Save changes") : t("Create event")}</button>
      </form>
    </Modal>
  );
}

function SessionModal({ event, session, onClose, onSave }: { event: EventRecord; session?: SessionRecord; onClose: () => void; onSave: (session: SessionFormData) => void }) {
  const { t } = useTranslation();
  const isEditing = Boolean(session);
  const nextPractice = event.sessions.filter((session) => session.type === "Practice").length + 1;
  const [form, setForm] = useState<SessionFormData>(() => session ? {
    name: session.name,
    type: session.type,
    startTime: session.startTime,
    notes: session.notes,
    condition: session.condition ?? "",
    ambientTemperature: session.ambientTemperature ?? "",
    trackTemperature: session.trackTemperature ?? "",
  } : { name: `Practice ${nextPractice}`, type: "Practice", startTime: "", notes: "", condition: "", ambientTemperature: "", trackTemperature: "" });
  function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (!form.name.trim()) return;
    onSave({ ...form, name: form.name.trim() });
  }
  return (
    <Modal labelledBy="session-form-title" onDismiss={onClose}>
      <form className="modal-sheet modal-compact" onFocusCapture={keepFocusedFieldVisible} onSubmit={submit}>
        <div className="modal-head"><div><p className="eyebrow">{event.name}</p><h2 id="session-form-title">{isEditing ? t("Edit session") : t("Add session")}</h2></div><IconButton label={t("Close")} onClick={onClose}><X /></IconButton></div>
        <div className="form-grid">
          <Field label={t("Session name")} className="field-full"><TextInput required data-dialog-initial-focus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label={t("Type")}><select className="select" value={form.type} onChange={(event) => { const type = event.target.value as SessionRecord["type"]; setForm({ ...form, type, name: isEditing ? form.name : type === "Practice" ? `Practice ${nextPractice}` : type }); }}>{sessionTypes.map((type) => <option key={type} value={type}>{t(type)}</option>)}</select></Field>
          <Field label={t("Start time")}><TextInput type="time" value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} /></Field>
          {/* Conditions default to the Event's and are only recorded here when this Session
              differed. The Event's values show as placeholders, so it is plain what a blank
              field will mean. */}
          <Field label={t("Track condition")} className="field-full">
            <select className="select" value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value as SessionFormData["condition"] })}>
              <option value="">{t("Same as the Event ({condition})", { condition: t(event.condition) })}</option>
              {conditions.map((condition) => <option key={condition} value={condition}>{t(condition)}</option>)}
            </select>
          </Field>
          <Field label={t("Ambient temperature")}><NumberInput unit="°C" placeholder={event.ambientTemperature || "—"} value={form.ambientTemperature} onChange={(change) => setForm({ ...form, ambientTemperature: change.target.value })} /></Field>
          <Field label={t("Track temperature")}><NumberInput unit="°C" placeholder={event.trackTemperature || "—"} value={form.trackTemperature} onChange={(change) => setForm({ ...form, trackTemperature: change.target.value })} /></Field>
          <p className="help-text field-full">{t("Leave these blank where they match the Event's.")}</p>
          <Field label={t("Notes")} className="field-full"><textarea className="textarea" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        </div>
        <button className="button button-primary button-block" type="submit">{isEditing ? <Check /> : <Plus />} {isEditing ? t("Save changes") : t("Add session")}</button>
      </form>
    </Modal>
  );
}

function RunHistoryModal({ runs, onClose, onCopy }: { runs: HistoricalRun[]; onClose: () => void; onCopy: (run: RunRecord) => void }) {
  const { t } = useTranslation();
  const [runId, setRunId] = useState(runs.at(-1)?.run.id ?? "");
  const selected = runs.find((item) => item.run.id === runId);
  return (
    <Modal labelledBy="copy-run-title" onDismiss={onClose}>
      <section className="modal-sheet modal-compact">
        <div className="modal-head"><div><p className="eyebrow">{t("NEW RUN")}</p><h2 id="copy-run-title">{t("Copy a historical run")}</h2></div><IconButton label={t("Close")} onClick={onClose}><X /></IconButton></div>
        <p className="help-text">{t("Cold tyre readings and chassis setup will be copied. Hot readings, lap times and driver feedback start blank.")}</p>
        <Field label={t("Source run")} className="field-full">
          <select className="select" data-dialog-initial-focus value={runId} onChange={(event) => setRunId(event.target.value)}>
            {runs.map(({ run, eventName, sessionName }) => <option key={run.id} value={run.id}>{eventName} · {sessionName} · Run {String(run.number).padStart(2, "0")}{run.label ? ` · ${run.label}` : ""}</option>)}
          </select>
        </Field>
        <button className="button button-primary button-block" disabled={!selected} onClick={() => selected && onCopy(selected.run)}><Copy /> {t("Copy into new run")}</button>
      </section>
    </Modal>
  );
}

function SaveTemplateModal({ run, onClose, onSave }: { run: RunRecord; onClose: () => void; onSave: (name: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(run.label ? `${run.label} setup` : `Run ${String(run.number).padStart(2, "0")} setup`);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) onSave(name.trim());
  }
  return (
    <Modal labelledBy="save-template-title" onDismiss={onClose}>
      <form className="modal-sheet modal-compact" onSubmit={submit}>
        <div className="modal-head"><div><p className="eyebrow">{t("CHASSIS SETUP")}</p><h2 id="save-template-title">{t("Save setup template")}</h2></div><IconButton label={t("Close")} onClick={onClose}><X /></IconButton></div>
        <Field label={t("Template name")}><TextInput required data-dialog-initial-focus value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <button className="button button-primary button-block" type="submit"><Save /> {t("Save template")}</button>
      </form>
    </Modal>
  );
}

function ApplyTemplateModal({ templates, onClose, onApply }: { templates: SetupTemplate[]; onClose: () => void; onApply: (id: string) => void }) {
  const { t } = useTranslation();
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  return (
    <Modal labelledBy="apply-template-title" onDismiss={onClose}>
      <section className="modal-sheet modal-compact">
        <div className="modal-head"><div><p className="eyebrow">{t("CHASSIS SETUP")}</p><h2 id="apply-template-title">{t("Apply setup template")}</h2></div><IconButton label={t("Close")} onClick={onClose}><X /></IconButton></div>
        <p className="help-text">{t("This replaces every chassis setup field in the current Run. Tyres, performance and feedback are unchanged.")}</p>
        <Field label={t("Template")}><select className="select" data-dialog-initial-focus value={templateId} onChange={(event) => setTemplateId(event.target.value)}>{templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></Field>
        <button className="button button-primary button-block" disabled={!templateId} onClick={() => onApply(templateId)}><Wrench /> {t("Apply template")}</button>
      </section>
    </Modal>
  );
}

function ImportConfirmModal({ data, busy, failed, onCancel, onConfirm }: { data: ParsedBackup; busy: boolean; failed: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  const sessionCount = data.appData.events.reduce((sum, event) => sum + event.sessions.length, 0);
  const runCount = data.appData.events.reduce((sum, event) => sum + event.sessions.reduce((count, session) => count + session.runs.length, 0), 0);
  const markerCount = data.trackMapData.layouts.reduce((sum, layout) => sum + layout.markers.length, 0);
  return (
    <Modal labelledBy="restore-title" onDismiss={onCancel} centered busy={busy} role="alertdialog">
      <section className="confirm-dialog">
        <span className="danger-icon"><Upload /></span>
        <h2 id="restore-title" tabIndex={-1} data-dialog-busy-focus>{t("Replace current data?")}</h2>
        {/* Was a bare English sentence: never translated, and it read "1 events" on a backup
            holding one of anything. The counted nouns stay English on purpose; see lib/format.ts. */}
        <p>{t("This backup contains {events}, {sessions}, {runs}, {tracks}, {layouts}, {markers} and {images}. Restoring it replaces all data currently stored on this device.", {
          events: counted(data.appData.events.length, "event"),
          sessions: counted(sessionCount, "session"),
          runs: counted(runCount, "run"),
          tracks: counted(data.trackMapData.tracks.length, "track"),
          layouts: counted(data.trackMapData.layouts.length, "layout"),
          markers: counted(markerCount, "marker"),
          images: counted(data.trackMapData.assets.length, "map image"),
        })}</p>
        {data.appData.tyreSets.length > 0 && <p>{t("Tyre sets in this backup: {count}", { count: data.appData.tyreSets.length })}</p>}
        <p>{t("Components in this backup: {count}", { count: data.appData.components.length })}</p>
        <p>{t("Logger photos in this backup: {count}", { count: data.appData.events.flatMap(event => event.sessions.flatMap(session => session.runs)).filter(run => run.loggerPhoto).length })}</p>
        <p>{t("Audio notes in this backup: {count}", { count: data.appData.events.flatMap(event => event.sessions.flatMap(session => session.runs)).filter(run => run.driverDebrief).length })}</p>
        {failed && <p className="restore-error" role="alert">{t("Restore failed. Your saved data was not replaced. Check available device storage and try again.")}</p>}
        <div className="action-stack" aria-busy={busy}>
          <button className="button button-primary button-block" disabled={busy} onClick={onConfirm}>{busy ? t("Restoring…") : t("Restore backup")}</button>
          <button className="button button-secondary button-block" data-dialog-initial-focus disabled={busy} onClick={onCancel}>{t("Cancel")}</button>
        </div>
      </section>
    </Modal>
  );
}

function DeleteModal({ target, onCancel, onConfirm }: { target: DeleteTarget; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  const nested = target.kind === "event" ? t("This also deletes every session and run inside it.") : target.kind === "session" ? t("This also deletes every run inside it.") : "";
  return (
    <Modal labelledBy="delete-title" describedBy="delete-description" onDismiss={onCancel} centered role="alertdialog">
      <section className="confirm-dialog">
        <span className="danger-icon"><Trash2 /></span>
        <h2 id="delete-title">{t("Delete {name}?", { name: target.name })}</h2>
        <p id="delete-description">{nested} {t("This action cannot be undone.")}</p>
        <div className="action-stack">
          <button className="button button-danger button-block" onClick={onConfirm}>{t("Delete permanently")}</button>
          <button className="button button-secondary button-block" data-dialog-initial-focus onClick={onCancel}>{t("Cancel")}</button>
        </div>
      </section>
    </Modal>
  );
}

/**
 * What pressures did at this circuit before, in the condition this Session is running in, shown
 * above the tyres where the cold pressures are being set.
 *
 * Says in so many words that it is not a recommendation. This is the screen where a figure is
 * most likely to be taken as one, and the idea backlog is clear the app has no business claiming
 * a correct pressure from a handful of Runs.
 */
function PressureHintPanel({ hint }: { hint: PressureHint }) {
  const { t } = useTranslation();
  const { group, closest } = hint;
  return (
    <div className="pressure-hint">
      <p className="pressure-hint-head">{t("Past gain here in the {condition} · {runs}", { condition: t(hint.condition), runs: counted(group.rows.length, "run") })}</p>
      <PressureAxles front={group.front} rear={group.rear} />
      {closest && closest.trackTemperature !== null && (
        // The Run number matters most when the nearest Run is from this same Session, which is
        // often the case: without it "Spring test · Practice 1" does not say which Run it means.
        <p className="pressure-hint-closest">{t("Nearest in track temperature: {temperature} °C at {where}, front {front}, rear {rear}", {
          temperature: String(closest.trackTemperature),
          where: `${closest.eventName} · ${closest.sessionName} · Run ${String(closest.runNumber).padStart(2, "0")}`,
          front: closest.front === null ? "—" : formatGain(closest.front),
          rear: closest.rear === null ? "—" : formatGain(closest.rear),
        })}</p>
      )}
      <p className="pressure-hint-note">{t("From past Runs here; not a recommendation.")}</p>
    </div>
  );
}

function TyreReference({ cold, gain, unit }: { cold: string; gain: number | null; unit: string }) {
  const { t } = useTranslation();
  return (
    <span className="tyre-reference">
      <span>{t("Cold: {value}", { value: cold.trim() ? `${cold} ${unit}` : "—" })}</span>
      {gain !== null && <span>{t("Gain: {value}", { value: `${formatGain(gain)} ${unit}` })}</span>}
    </span>
  );
}

function RunEditor({ run, session, saveState, templates, tyreSets, components, tyreAge, pressureHint, entry, historicalRuns, onCompare, onBack, onUpdate, onDelete, onComplete, onSaveTemplate, onApplyTemplate, onHandover, onDebrief, onLoggerPhoto }: { run: RunRecord; session: SessionRecord; saveState: string; templates: SetupTemplate[]; tyreSets: AppData["tyreSets"]; components: AppData["components"]; tyreAge?: TyreUsage; pressureHint: PressureHint | null; entry: HistoricalRun; historicalRuns: HistoricalRun[]; onCompare: (baselineId: string, testId: string) => void; onBack: () => void; onUpdate: (updater: (run: RunRecord) => RunRecord) => void; onDelete: () => void; onComplete: () => void; onSaveTemplate: () => void; onApplyTemplate: () => void; onHandover: () => void; onDebrief: () => void; onLoggerPhoto: () => void }) {
  const { t } = useTranslation();
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTitleId = useId();
  const lapCountWarningId = useId();
  const invalidLapCount = run.laps.trim() !== "" && lapCount(run.laps) === null;
  const phase = runRecordingPhase(run);
  const beforeButton = useRef<HTMLButtonElement>(null);
  const afterButton = useRef<HTMLButtonElement>(null);
  function setTyre(corner: TyreCorner, field: keyof RunRecord["tyres"][TyreCorner], value: string) {
    onUpdate((current) => ({ ...current, tyres: { ...current.tyres, [corner]: { ...current.tyres[corner], [field]: value } } }));
  }
  function setSetup(field: keyof RunRecord["setup"], value: string) {
    onUpdate((current) => ({ ...current, setup: { ...current.setup, [field]: value } }));
  }
  function setField<K extends keyof RunRecord>(field: K, value: RunRecord[K]) {
    onUpdate((current) => ({ ...current, [field]: value }));
  }
  function choosePhase(next: "before" | "after") {
    if (next !== phase) setField("recordingPhase", next);
    (next === "before" ? beforeButton : afterButton).current?.focus();
  }
  return (
    <>
      <TopBar
        title={`Run ${String(run.number).padStart(2, "0")}`}
        subtitle={session.name}
        onBack={onBack}
        action={<span className={`save-status ${saveState === "Error" ? "save-error" : ""}`}><span />{t(saveState)}</span>}
      />
      <div className="page-content run-page">
        <div className="run-heading"><div><p className="eyebrow">{run.completed ? t("COMPLETED RUN") : t("CURRENT RUN")}</p><h1><input className="heading-input" aria-label={t("Run label")} placeholder={t("Trackside entry")} value={run.label} onChange={(event) => setField("label", event.target.value)} /></h1></div><IconButton label={t("Delete run")} onClick={onDelete}><Trash2 /></IconButton></div>
        <RunTyreSet run={run} sets={tyreSets} usage={tyreAge} onUpdate={onUpdate} />
        <button type="button" className="button button-soft button-block handover-action" onClick={onHandover}><Share2 />{t("Mechanic handover card")}</button>
        <button type="button" className="button button-soft button-block handover-action" onClick={onDebrief}><Mic />{t("Fast driver debrief")}</button>
        <button type="button" className="button button-soft button-block handover-action" onClick={onLoggerPhoto}><Camera />{t("Data-logger photo capture")}</button>
        <RunComponents run={run} components={components} onUpdate={onUpdate} />
        {run.driverDebrief && <section className="summary-card"><h2>{t("Fast driver debrief")}</h2><DebriefPlayback note={run.driverDebrief} runId={run.id} runNumber={run.number} /></section>}
        <div className="run-phase-switch" role="group" aria-label={t("Run recording phase")}>
          <button type="button" ref={beforeButton} aria-pressed={phase === "before"} aria-controls="run-recording-fields" onClick={() => choosePhase("before")}>{t("Before Run")}</button>
          <button type="button" ref={afterButton} aria-pressed={phase === "after"} aria-controls="run-recording-fields" onClick={() => choosePhase("after")}>{t("After Run")}</button>
        </div>
        <p className="run-phase-help" aria-live="polite">{phase === "before"
          ? t("Set cold tyres and chassis setup before going on track.")
          : t("Record hot tyres first, then lap times and driver feedback.")}</p>
        <div className="editor-stack" id="run-recording-fields" key={`${run.id}:${phase}`}>
          <details className="editor-section" open>
            <summary><span><CircleGauge /> {phase === "before" ? t("Cold tyres") : t("Hot tyres")}</span><ChevronRight /></summary>
            {phase === "before" && pressureHint && <PressureHintPanel hint={pressureHint} />}
            <div className="editor-body tyre-grid phase-tyres">
              {tyreCorners.map(({ key, label, code }, index) => (
                <div className={`tyre-card ${index === 2 ? "rear-start" : ""}`} key={key}>
                  <div className="tyre-head"><strong>{t(label)}</strong><span>{code}</span></div>
                  <div className="mini-grid">
                    {phase === "before" ? (
                      <>
                        <Field label={t("Cold pressure")}><NumberInput unit="PSI" aria-label={`${t(label)} ${t("Cold pressure")}`} value={run.tyres[key].coldPressure} onChange={(event) => setTyre(key, "coldPressure", event.target.value)} /></Field>
                        <Field label={t("Cold temp")}><NumberInput unit="°C" aria-label={`${t(label)} ${t("Cold temp")}`} value={run.tyres[key].coldTemperature} onChange={(event) => setTyre(key, "coldTemperature", event.target.value)} /></Field>
                      </>
                    ) : (
                      <>
                        <Field label={t("Hot pressure")}>
                          <NumberInput unit="PSI" aria-label={`${t(label)} ${t("Hot pressure")}`} value={run.tyres[key].hotPressure} onChange={(event) => setTyre(key, "hotPressure", event.target.value)} />
                          <TyreReference cold={run.tyres[key].coldPressure} gain={pressureGain(run.tyres[key])} unit="PSI" />
                        </Field>
                        <Field label={t("Hot temp")}>
                          <NumberInput unit="°C" aria-label={`${t(label)} ${t("Hot temp")}`} value={run.tyres[key].hotTemperature} onChange={(event) => setTyre(key, "hotTemperature", event.target.value)} />
                          <TyreReference cold={run.tyres[key].coldTemperature} gain={temperatureGain(run.tyres[key])} unit="°C" />
                        </Field>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </details>

          {phase === "before" && <details className="editor-section">
            <summary><span><Wrench /> {t("Chassis setup")}</span><ChevronRight /></summary>
            <div className="editor-body form-grid">
              <div className="template-actions field-full">
                <button className="button button-soft button-small" type="button" onClick={onSaveTemplate}><Save /> {t("Save as template")}</button>
                <button className="button button-secondary button-small" type="button" disabled={!templates.length} onClick={onApplyTemplate}><Wrench /> {t("Apply template")}</button>
              </div>
              <Field label={t("Front track / spacers")}><TextInput value={run.setup.frontTrack} onChange={(event) => setSetup("frontTrack", event.target.value)} /></Field>
              <Field label={t("Rear track width")}><NumberInput unit="mm" value={run.setup.rearTrack} onChange={(event) => setSetup("rearTrack", event.target.value)} /></Field>
              <Field label={t("Front ride height")}><TextInput value={run.setup.frontRideHeight} onChange={(event) => setSetup("frontRideHeight", event.target.value)} /></Field>
              <Field label={t("Rear ride height")}><TextInput value={run.setup.rearRideHeight} onChange={(event) => setSetup("rearRideHeight", event.target.value)} /></Field>
              <Field label={t("Front toe")}><TextInput value={run.setup.frontToe} onChange={(event) => setSetup("frontToe", event.target.value)} /></Field>
              <Field label={t("Front camber")}><TextInput value={run.setup.frontCamber} onChange={(event) => setSetup("frontCamber", event.target.value)} /></Field>
              <Field label={t("Caster")}><TextInput value={run.setup.caster} onChange={(event) => setSetup("caster", event.target.value)} /></Field>
              <Field label={t("Axle type")}><TextInput value={run.setup.axleType} onChange={(event) => setSetup("axleType", event.target.value)} /></Field>
              <Field label={t("Rear hub")}><TextInput value={run.setup.rearHub} onChange={(event) => setSetup("rearHub", event.target.value)} /></Field>
              <Field label={t("Front torsion bar")}><TextInput value={run.setup.frontTorsionBar} onChange={(event) => setSetup("frontTorsionBar", event.target.value)} /></Field>
              <Field label={t("Seat stays")}><TextInput value={run.setup.seatStays} onChange={(event) => setSetup("seatStays", event.target.value)} /></Field>
              <Field label={t("Wheel / rim type")}><TextInput value={run.setup.wheelType} onChange={(event) => setSetup("wheelType", event.target.value)} /></Field>
              <Field label={t("Front sprocket")}><TextInput inputMode="numeric" value={run.setup.frontSprocket} onChange={(event) => setSetup("frontSprocket", event.target.value)} /></Field>
              <Field label={t("Rear sprocket")}><TextInput inputMode="numeric" value={run.setup.rearSprocket} onChange={(event) => setSetup("rearSprocket", event.target.value)} /></Field>
              {/* Derived live from the two fields above rather than stored; see lib/gearing.ts. */}
              <p className="help-text field-full">
                {gearRatio(run.setup.frontSprocket, run.setup.rearSprocket) === null
                  ? t("Enter both sprockets to see the gear ratio.")
                  : t("Gear ratio {ratio} · {front}/{rear} teeth", {
                    ratio: formatRatio(run.setup.frontSprocket, run.setup.rearSprocket),
                    front: run.setup.frontSprocket,
                    rear: run.setup.rearSprocket,
                  })}
              </p>
              <Field label={t("Setup notes")} className="field-full"><textarea className="textarea" value={run.setup.notes} onChange={(event) => setSetup("notes", event.target.value)} /></Field>
            </div>
          </details>}

          {phase === "after" && <details className="editor-section" open>
            <summary><span><Timer /> {t("Performance")}</span><ChevronRight /></summary>
            <div className="editor-body form-grid">
              <Field label={t("Run label")}><TextInput placeholder={t("Optional")} value={run.label} onChange={(event) => setField("label", event.target.value)} /></Field>
              <Field label={t("Number of laps")}>
                <TextInput inputMode="numeric" value={run.laps} aria-invalid={invalidLapCount || undefined} aria-describedby={invalidLapCount ? lapCountWarningId : undefined} onChange={(event) => setField("laps", event.target.value)} />
                {invalidLapCount && <small id={lapCountWarningId} className="field-warning" role="status">{t("Use a whole number of laps (0 or more). This entry is saved but excluded from lap totals until corrected.")}</small>}
              </Field>
              <Field label={t("Fastest lap")}>
                <NumberInput unit="s" value={run.fastestLap} onChange={(event) => setField("fastestLap", event.target.value)} />
                <LapWarning value={run.fastestLap} />
              </Field>
              <Field label={t("Average lap")}>
                <NumberInput unit="s" value={run.averageLap} onChange={(event) => setField("averageLap", event.target.value)} />
                <LapWarning value={run.averageLap} />
              </Field>
              {/* Read off the data logger. Pairs with the gear ratio: together they answer whether
                  a sprocket change put the engine on the limiter or left revs unused. */}
              <Field label={t("Max RPM")}><TextInput inputMode="numeric" placeholder={t("From the data logger")} value={run.maxRpm} onChange={(event) => setField("maxRpm", event.target.value)} /></Field>
              <Field label={t("Position")}><TextInput inputMode="numeric" value={run.position} onChange={(event) => setField("position", event.target.value)} /></Field>
            </div>
          </details>}

          {phase === "after" && <details className="editor-section">
            <summary><span><MessageSquareText /> {t("Driver feedback")}</span><ChevronRight /></summary>
            <div className="editor-body form-grid">
              <Field label={t("Balance")}><select className="select" value={run.balance} onChange={(event) => setField("balance", event.target.value as RunRecord["balance"])}><option value="">{t("Not recorded")}</option><option value="Understeer">{t("Understeer")}</option><option value="Neutral">{t("Neutral")}</option><option value="Oversteer">{t("Oversteer")}</option></select></Field>
              <Field label={t("Grip")}><select className="select" value={run.grip} onChange={(event) => setField("grip", event.target.value as RunRecord["grip"])}><option value="">{t("Not recorded")}</option><option value="Low">{t("Low")}</option><option value="Medium">{t("Medium")}</option><option value="High">{t("High")}</option></select></Field>
              <Field label={t("Braking")}><select className="select" value={run.braking} onChange={(event) => setField("braking", event.target.value as RunRecord["braking"])}><option value="">{t("Not recorded")}</option><option value="Poor">{t("Poor")}</option><option value="Acceptable">{t("Acceptable")}</option><option value="Good">{t("Good")}</option></select></Field>
              <Field label={t("Corner entry")} className="field-full"><textarea className="textarea" value={run.cornerEntry} onChange={(event) => setField("cornerEntry", event.target.value)} /></Field>
              <Field label={t("Mid-corner")} className="field-full"><textarea className="textarea" value={run.midCorner} onChange={(event) => setField("midCorner", event.target.value)} /></Field>
              <Field label={t("Corner exit / traction")} className="field-full"><textarea className="textarea" value={run.cornerExit} onChange={(event) => setField("cornerExit", event.target.value)} /></Field>
              <Field label={t("General comments")} className="field-full"><textarea className="textarea" value={run.comments} onChange={(event) => setField("comments", event.target.value)} /></Field>
            </div>
          </details>}
          <button type="button" className="button button-soft button-block" onClick={() => setGuideOpen(true)}>
            <SlidersHorizontal />{t("Kart setup guide")}
          </button>
          <RunExperiment entry={entry} runs={historicalRuns} phase={phase} onCompare={onCompare}
            onChange={updater => onUpdate(current => ({ ...current, experiment: updater(current.experiment ?? emptyExperiment()) }))} />
        </div>
        {phase === "before" ? (
          <button className="button button-primary button-block complete-button" onClick={() => choosePhase("after")}>{t("Record after Run")}<ChevronRight /></button>
        ) : (
          <div className="action-stack run-phase-actions">
            <button className="button button-primary button-block" onClick={onComplete}><Check /> {run.completed ? t("Done") : t("Complete Run {number}", { number: String(run.number).padStart(2, "0") })}</button>
            <button className="button button-secondary button-block" onClick={() => choosePhase("before")}>{t("Review cold tyres & setup")}</button>
          </div>
        )}
      </div>
      {guideOpen && (
        <Modal labelledBy={guideTitleId} onDismiss={() => setGuideOpen(false)}>
          <section className="modal-sheet">
            <div className="modal-head">
              <h2 id={guideTitleId}>{t("Kart setup guide")}</h2>
              <button className="icon-button" type="button" aria-label={t("Close")} data-dialog-initial-focus onClick={() => setGuideOpen(false)}><X /></button>
            </div>
            <SetupGuide inDialog />
          </section>
        </Modal>
      )}
    </>
  );
}

/**
 * Compares any two Runs on record, not only two from the same Session.
 *
 * The useful question is usually "this circuit in June against this circuit today", which the
 * Session-only version could not express at all. Both pickers therefore draw from every Run, and
 * because two Runs from different Events are both "Run 01", each column and each option says
 * where it came from.
 */
function CompareRuns({ runs, tyreSets, tyreAges, ids, setIds, onBack }: { runs: HistoricalRun[]; tyreSets: AppData["tyreSets"]; tyreAges: Map<string, TyreUsage>; ids: [string, string]; setIds: (ids: [string, string]) => void; onBack: () => void }) {
  const { t } = useTranslation();
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const entryA = runs.find((item) => item.run.id === ids[0]);
  const entryB = runs.find((item) => item.run.id === ids[1]);
  const runA = entryA?.run;
  const runB = entryB?.run;
  // Conditions lead the table: once a comparison can reach another Event, "was it wet" is the
  // first thing that decides whether any figure below it is comparable at all.
  const conditionSection = entryA && entryB ? {
    title: t("Conditions"),
    values: [
      { label: t("Track condition"), a: t(entryA.conditions.condition), b: t(entryB.conditions.condition) },
      { label: t("Track temperature"), a: unit(entryA.conditions.trackTemperature, "°C"), b: unit(entryB.conditions.trackTemperature, "°C") },
      { label: t("Ambient temperature"), a: unit(entryA.conditions.ambientTemperature, "°C"), b: unit(entryB.conditions.ambientTemperature, "°C") },
    ],
  } : null;
  const tyreContext = (run: RunRecord) => {
    const set = tyreSets.find(item => item.id === run.tyreSetId);
    const age = tyreAges.get(run.id);
    return [set?.name || t("No tyre set assigned"), set?.compound || "—", String(age?.laps ?? "—"), String(age?.heatCycles ?? "—"), age?.missingLaps ? t("Incomplete lap history") : set ? t("Recorded usage only") : "—"];
  };
  const tyreSection = runA && runB ? { title: t("Tyre-set context"), values: [t("Tyre set"), t("Compound / model"), t("Recorded laps before Run"), t("Recorded heat cycles before Run"), t("History completeness")].map((label, index) => ({ label, a: tyreContext(runA)[index], b: tyreContext(runB)[index] })) } : null;
  const sections = runA && runB && conditionSection && tyreSection ? [conditionSection, tyreSection, ...comparisonSections(runA, runB, t)] : [];
  const fastestDelta = lapDelta(runA?.fastestLap, runB?.fastestLap, t);
  // Only the condition itself is flagged. A temperature gap is visible in the table, but where it
  // stops being comparable is a judgement; dry against wet is not.
  const differentConditions = entryA && entryB && entryA.conditions.condition !== entryB.conditions.condition;
  const gearing = runA && runB
    ? ratioChange(
      { front: runA.setup.frontSprocket, rear: runA.setup.rearSprocket },
      { front: runB.setup.frontSprocket, rear: runB.setup.rearSprocket },
    )
    : null;
  return (
    <>
      <TopBar title={t("Compare runs")} subtitle={counted(runs.length, "run")} onBack={onBack} />
      <div className="page-content">
        <div className="compare-selectors">
          <Field label={t("First run")}><RunPicker runs={runs} value={ids[0]} exclude={ids[1]} onChange={(id) => setIds([id, ids[1]])} /></Field>
          <Field label={t("Second run")}><RunPicker runs={runs} value={ids[1]} exclude={ids[0]} onChange={(id) => setIds([ids[0], id])} /></Field>
        </div>
        <div className="compare-summary">
          {/* The columns below carry which Run is which, so this only has to say the direction.
              Naming them here would repeat two Event names in a line this narrow. */}
          <div>
            <span>{t("Fastest-lap change")}</span><strong>{fastestDelta}</strong><small>{t("Second run compared with first")}</small>
            {/* A lap delta between a dry Run and a wet one says little about the setup, and the
                number alone gives no hint of that. */}
            {differentConditions && <small className="compare-warning">{t("Not like for like: {first} against {second}", { first: t(entryA!.conditions.condition), second: t(entryB!.conditions.condition) })}</small>}
          </div>
          {/* A change is one figure, not two columns, so it belongs here beside the lap delta
              rather than in the table. Shown only when both Runs have usable sprockets. */}
          {gearing && <div><span>{t("Gearing change")}</span><strong>{gearingSummary(gearing, t)}</strong><small>{formatRatio(runA!.setup.frontSprocket, runA!.setup.rearSprocket)} → {formatRatio(runB!.setup.frontSprocket, runB!.setup.rearSprocket)}</small></div>}
          <label className="difference-toggle"><input type="checkbox" checked={differencesOnly} onChange={(event) => setDifferencesOnly(event.target.checked)} /> {t("Differences only")}</label>
        </div>
        <div className="compare-table" role="table" aria-label={t("Run comparison")}>
          <div className="compare-row compare-head" role="row"><span>{t("Measurement")}</span><CompareColumnHead entry={entryA} /><CompareColumnHead entry={entryB} /></div>
          {sections.map((section) => {
            const values = differencesOnly ? section.values.filter((value) => value.a !== value.b) : section.values;
            if (!values.length) return null;
            return (
              <div className="compare-section" role="rowgroup" key={section.title}>
                <div className="compare-group-title">{section.title}</div>
                {values.map((value) => <div className={`compare-row ${value.a !== value.b ? "changed" : ""}`} role="row" key={value.label}><span>{value.label}</span><strong>{value.a}</strong><strong>{value.b}</strong></div>)}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

const runNumber = (run: RunRecord) => `Run ${String(run.number).padStart(2, "0")}`;

/**
 * Picks one Run out of every Run on record, grouped under its Event and Session.
 *
 * Optgroups rather than one flat list, because a flat list repeats the Event name on every row
 * and gives a phone's native picker nothing to scroll by. The Runs arrive already ordered Event
 * by Event and Session by Session, so grouping is a walk rather than a sort.
 */
function RunPicker({ runs, value, exclude, onChange }: { runs: HistoricalRun[]; value: string; exclude: string; onChange: (id: string) => void }) {
  const groups: Array<{ key: string; label: string; items: HistoricalRun[] }> = [];
  for (const item of runs) {
    const key = `${item.eventId}/${item.sessionId}`;
    const current = groups.at(-1);
    if (current?.key === key) current.items.push(item);
    else groups.push({ key, label: `${item.eventName} · ${item.sessionName}`, items: [item] });
  }

  return (
    <select className="select" value={value} onChange={(event) => onChange(event.target.value)}>
      {groups.map((group) => (
        <optgroup key={group.key} label={group.label}>
          {group.items.map(({ run }) => (
            <option disabled={run.id === exclude} key={run.id} value={run.id}>
              {runNumber(run)}{run.label ? ` · ${run.label}` : ""}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/** A comparison column's heading: the Run number, and where it came from. */
function CompareColumnHead({ entry }: { entry?: HistoricalRun }) {
  const { t } = useTranslation();
  if (!entry) return <strong>{t("Not chosen")}</strong>;
  return (
    <strong>
      {runNumber(entry.run)}
      <small>{entry.eventName} · {entry.sessionName}</small>
    </strong>
  );
}

type CompareValue = { label: string; a: string; b: string };

function comparisonSections(runA: RunRecord, runB: RunRecord, t: Translate): Array<{ title: string; values: CompareValue[] }> {
  const value = (label: string, a: string | number | boolean, b: string | number | boolean): CompareValue => ({
    label,
    a: a === "" ? "—" : String(a),
    b: b === "" ? "—" : String(b),
  });
  const tyreSections = tyreCorners.map(({ key, label }) => ({
    title: t("{corner} tyre", { corner: t(label) }),
    values: [
      value(t("Cold pressure"), unit(runA.tyres[key].coldPressure, "PSI"), unit(runB.tyres[key].coldPressure, "PSI")),
      value(t("Hot pressure"), unit(runA.tyres[key].hotPressure, "PSI"), unit(runB.tyres[key].hotPressure, "PSI")),
      value(t("Pressure gain"), gainText(pressureGain(runA.tyres[key]), "PSI"), gainText(pressureGain(runB.tyres[key]), "PSI")),
      value(t("Cold temperature"), unit(runA.tyres[key].coldTemperature, "°C"), unit(runB.tyres[key].coldTemperature, "°C")),
      value(t("Hot temperature"), unit(runA.tyres[key].hotTemperature, "°C"), unit(runB.tyres[key].hotTemperature, "°C")),
      value(t("Temperature gain"), gainText(temperatureGain(runA.tyres[key]), "°C"), gainText(temperatureGain(runB.tyres[key]), "°C")),
    ],
  }));

  return [
    {
      title: t("Performance"),
      values: [
        value(t("Run label"), runA.label, runB.label),
        value(t("Completed"), runA.completed ? "Yes" : "No", runB.completed ? "Yes" : "No"),
        value(t("Laps"), runA.laps, runB.laps),
        // Written as the app writes laps, so a lap over a minute reads 1:02.500 rather than
        // "1:02.5 s", which is what appending a unit to the raw text produced.
        value(t("Fastest lap"), lapText(runA.fastestLap), lapText(runB.fastestLap)),
        value(t("Average lap"), lapText(runA.averageLap), lapText(runB.averageLap)),
        value(t("Max RPM"), runA.maxRpm, runB.maxRpm),
        value(t("Position"), runA.position, runB.position),
      ],
    },
    ...tyreSections,
    {
      title: t("Chassis setup"),
      values: [
        value(t("Front track / spacers"), runA.setup.frontTrack, runB.setup.frontTrack),
        value(t("Rear track width"), unit(runA.setup.rearTrack, "mm"), unit(runB.setup.rearTrack, "mm")),
        value(t("Front ride height"), runA.setup.frontRideHeight, runB.setup.frontRideHeight),
        value(t("Rear ride height"), runA.setup.rearRideHeight, runB.setup.rearRideHeight),
        value(t("Front toe"), runA.setup.frontToe, runB.setup.frontToe),
        value(t("Front camber"), runA.setup.frontCamber, runB.setup.frontCamber),
        value(t("Caster"), runA.setup.caster, runB.setup.caster),
        value(t("Axle type"), runA.setup.axleType, runB.setup.axleType),
        value(t("Rear hub"), runA.setup.rearHub, runB.setup.rearHub),
        value(t("Front torsion bar"), runA.setup.frontTorsionBar, runB.setup.frontTorsionBar),
        value(t("Seat stays"), runA.setup.seatStays, runB.setup.seatStays),
        value(t("Wheel / rim type"), runA.setup.wheelType, runB.setup.wheelType),
        value(t("Front sprocket"), runA.setup.frontSprocket, runB.setup.frontSprocket),
        value(t("Rear sprocket"), runA.setup.rearSprocket, runB.setup.rearSprocket),
        // Derived, so it is the one row here whose two sides can differ while the fields above
        // read the same: 12/80 and 6/40 are different sprockets and identical gearing.
        value(t("Gear ratio"), formatRatio(runA.setup.frontSprocket, runA.setup.rearSprocket), formatRatio(runB.setup.frontSprocket, runB.setup.rearSprocket)),
        value(t("Setup notes"), runA.setup.notes, runB.setup.notes),
      ],
    },
    {
      title: t("Driver feedback"),
      values: [
        value(t("Balance"), t(runA.balance), t(runB.balance)),
        value(t("Grip"), t(runA.grip), t(runB.grip)),
        value(t("Braking"), t(runA.braking), t(runB.braking)),
        value(t("Corner entry"), runA.cornerEntry, runB.cornerEntry),
        value(t("Mid-corner"), runA.midCorner, runB.midCorner),
        value(t("Corner exit / traction"), runA.cornerExit, runB.cornerExit),
        value(t("General comments"), runA.comments, runB.comments),
      ],
    },
  ];
}

/**
 * "+1.3% shorter", "-1.2% longer", or "Unchanged".
 *
 * The word carries the meaning: shorter gearing trades top speed for acceleration, and nobody
 * reading "6.67 → 6.75" should have to recall which direction that is.
 */
function gearingSummary(change: NonNullable<ReturnType<typeof ratioChange>>, t: Translate) {
  if (change.direction === "same") return t("Unchanged");
  return `${change.percent > 0 ? "+" : ""}${change.percent.toFixed(1)}% ${change.direction === "shorter" ? t("shorter") : t("longer")}`;
}

/**
 * A corner's gain written as the Layout page and the Run editor write it, so the same Run does not
 * read +2.50 here and +2.5 there. The readings themselves sit in the rows above, as typed, so
 * nothing finer than a tenth is lost from the table.
 */
function gainText(gain: number | null, suffix: string) {
  return gain === null ? "—" : `${formatGain(gain)} ${suffix}`;
}

/**
 * The gap between two lap times, in seconds however each was written.
 *
 * Replaces a Number()-based delta, which returned "Not enough data" for any lap over a minute
 * entered as m:ss, and would have compared 1:02.5 against 52.4 as if the first were smaller.
 */
function lapDelta(first: string | undefined, second: string | undefined, t: Translate) {
  const a = parseLapTime(first ?? "");
  const b = parseLapTime(second ?? "");
  if (a === null || b === null) return t("Not enough data");
  const delta = b - a;
  return `${delta >= 0 ? "+" : ""}${delta.toFixed(3)} s`;
}

function unit(value: string, suffix: string) {
  return value ? `${value} ${suffix}` : "—";
}

function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser time to start reading the Blob before releasing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
