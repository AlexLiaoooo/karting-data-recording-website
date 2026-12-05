import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../app/page";
import { LanguageProvider } from "./i18n";
import { emptyAppData, loadData, saveData } from "./database";
import { loadTrackMapData, restoreFullData, saveTrackMapData } from "./track-map/database";
import { buildFullBackup } from "./track-map/backup";
import { makeAppData, makeEvent, makeRun, makeSession, makeTrackMapData, makeLayout, makeMarker, makeVisit } from "./test-fixtures";
import { createRun, type AppData, type RunRecord, type DriverDebrief } from "./types";
import { BACKUP_HISTORY_KEY, ONE_DAY } from "./backup-reminder";
import { emptyTrackMapData } from "./track-map/types";
import { handoverImages } from "./handover-image";
import { captureLoggerPhoto } from "./logger-photo";
import { readLoggerPhoto } from "./logger-ocr";
import { claimWriter, releaseWriter, renewWriter } from "./writer-session";
import { WriterConflictError } from "./writer-lease";

vi.mock("./database", async (original) => ({ ...await original<typeof import("./database")>(), loadData: vi.fn(), saveData: vi.fn() }));
vi.mock("./track-map/database", async (original) => ({ ...await original<typeof import("./track-map/database")>(), loadTrackMapData: vi.fn(), saveTrackMapData: vi.fn(), restoreFullData: vi.fn() }));
vi.mock("./track-map/built-in-maps", () => ({ refreshBuiltInMaps: vi.fn((data) => Promise.resolve(data)) }));
vi.mock("./handover-image", async original => ({ ...await original<typeof import("./handover-image")>(), handoverImages: vi.fn() }));
vi.mock("./logger-photo", async original => ({ ...await original<typeof import("./logger-photo")>(), captureLoggerPhoto: vi.fn() }));
vi.mock("./logger-ocr", () => ({ readLoggerPhoto: vi.fn() }));
vi.mock("./writer-session", () => ({ claimWriter: vi.fn(), releaseWriter: vi.fn(), renewWriter: vi.fn() }));
const debriefRecorder = vi.hoisted(() => ({ callbacks: null as null | { state: (state: "idle" | "recording") => void; complete: (note: DriverDebrief) => void } }));
vi.mock("./driver-recorder", () => ({
  canRecordDebrief: () => true,
  DriverRecorder: class {
    constructor(callbacks: NonNullable<typeof debriefRecorder.callbacks>) { debriefRecorder.callbacks = callbacks; }
    start() { debriefRecorder.callbacks!.state("recording"); }
    stop() { debriefRecorder.callbacks!.state("idle"); }
    cancel() { debriefRecorder.callbacks!.state("idle"); }
    dispose() {}
  },
}));

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(claimWriter).mockResolvedValue(true);
  vi.mocked(renewWriter).mockResolvedValue();
  vi.mocked(releaseWriter).mockResolvedValue();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("URL", Object.assign(class extends URL {}, {
    createObjectURL: vi.fn(() => "blob:backup-test"), revokeObjectURL: vi.fn(),
  }));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  vi.mocked(loadData).mockResolvedValue(emptyAppData());
  vi.mocked(loadTrackMapData).mockResolvedValue(emptyTrackMapData());
  vi.mocked(saveData).mockResolvedValue();
  vi.mocked(saveTrackMapData).mockResolvedValue();
  vi.mocked(restoreFullData).mockResolvedValue();
  vi.mocked(handoverImages).mockResolvedValue([new Blob(["test image"], { type: "image/png" })]);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function render() {
  await act(async () => root.render(createElement(LanguageProvider, null, createElement(HomePage))));
}

describe("editing ownership controls", () => {
  it("does not load or save records in a competing tab, then reads fresh data after retry", async () => {
    vi.mocked(claimWriter).mockResolvedValueOnce(false);
    await render();
    expect(container.textContent).toContain("Kart Data is open in another tab");
    expect(loadData).not.toHaveBeenCalled(); expect(saveData).not.toHaveBeenCalled();
    const fresh = makeAppData(); fresh.events[0].name = "Latest records";
    vi.mocked(loadData).mockResolvedValue(fresh);
    await act(async () => button("Retry opening").click());
    expect(container.textContent).toContain("Latest records");
    expect(loadData).toHaveBeenCalledOnce();
  });

  it("pauses after a stale save, keeps a local backup available and blocks queued map writes", async () => {
    let filename = "";
    vi.mocked(HTMLAnchorElement.prototype.click).mockImplementation(function (this: HTMLAnchorElement) { filename = this.download; });
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    vi.mocked(saveData).mockRejectedValueOnce(new WriterConflictError());
    await render();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 600)); });
    expect(container.textContent).toContain("Editing paused in this tab");
    expect(saveTrackMapData).not.toHaveBeenCalled();
    const dialog = [...container.querySelectorAll("dialog")].at(-1)!;
    await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(dialog.isConnected).toBe(true);
    await act(async () => button("Export this tab's records").click());
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(filename).toMatch(/^kart-data-local-copy-\d{4}-\d{2}-\d{2}\.json$/);
    expect(localStorage.getItem(BACKUP_HISTORY_KEY)).toBeNull();
    expect(container.textContent).toContain("This tab's recorded data exported as a separate copy");
    expect(saveData).toHaveBeenCalledOnce();
    expect(vi.mocked(saveData).mock.calls[0][1]).toBe(vi.mocked(claimWriter).mock.calls[0][0]);
  });

  it("keeps an open form mounted when ownership is lost on returning to the tab", async () => {
    await render(); await act(async () => button("New event").click());
    const form = container.querySelector("dialog")!;
    const field = form.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "Unsaved form");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    vi.mocked(renewWriter).mockRejectedValueOnce(new WriterConflictError());
    await act(async () => window.dispatchEvent(new Event("focus")));
    expect(container.textContent).toContain("Editing paused in this tab");
    expect(form.isConnected).toBe(true); expect(field.value).toBe("Unsaved form");
    expect(container.querySelectorAll("dialog")).toHaveLength(2);
  });

  it("opens normally under Strict Mode's setup/cleanup replay", async () => {
    await act(async () => root.render(createElement(StrictMode, null, createElement(LanguageProvider, null, createElement(HomePage)))));
    expect(container.textContent).toContain("Start your first event");
    expect(container.textContent).not.toContain("another tab");
  });

  it("never exports an empty backup when ownership is lost before records load", async () => {
    vi.mocked(loadData).mockRejectedValueOnce(new Error("Unread records"));
    await render();
    vi.mocked(renewWriter).mockRejectedValueOnce(new WriterConflictError());
    await act(async () => window.dispatchEvent(new Event("focus")));
    expect(container.textContent).toContain("Records have not loaded in this tab");
    expect(button("Export this tab's records").disabled).toBe(true);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("flushes pending changes before releasing ownership on page exit", async () => {
    let finish: () => void = () => {};
    vi.mocked(saveData).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await render();
    await act(async () => window.dispatchEvent(new Event("pagehide")));
    expect(saveData).toHaveBeenCalledOnce(); expect(releaseWriter).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(releaseWriter).toHaveBeenCalledWith(vi.mocked(claimWriter).mock.calls[0][0]);
  });

  it("automatically retries a blocked opening and reloads records when editing becomes free", async () => {
    vi.mocked(claimWriter).mockResolvedValueOnce(false);
    await render(); expect(loadData).not.toHaveBeenCalled();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 1_100)); });
    expect(loadData).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("Start your first event");
  });
});

describe("record form keyboard dialogs", () => {
  it("starts deletion on Cancel, describes the consequences and leaves data intact on Escape", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData()); await render();
    await act(async () => button("Resume recording").click());
    const trigger = button("Delete event"); trigger.focus(); await act(async () => trigger.click());
    const dialog = container.querySelector('dialog[role="alertdialog"]')!;
    expect(document.activeElement).toBe(button("Cancel"));
    expect(document.getElementById(dialog.getAttribute("aria-describedby")!)!.textContent).toContain("every session and run");
    await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(document.activeElement).toBe(trigger);
    expect(button("Delete event")).toBe(trigger); expect(container.textContent).toContain("Practice 1");
  });
  it("focuses template fields and restores their trigger after cancellation", async () => {
    const data = recordWith(makeRun({ recordingPhase: "before" }));
    data.setupTemplates = [{ id: "template-1", name: "Dry setup", setup: data.events[0].sessions[0].runs[0].setup, createdAt: "stamp", updatedAt: "stamp" }];
    await openRecordedRun(data);
    for (const [triggerName, fieldName] of [["Save as template", "Template name"], ["Apply template", "Template"]]) {
      const trigger = button(triggerName); trigger.focus(); await act(async () => trigger.click());
      const dialog = container.querySelector("dialog")!;
      expect(document.activeElement).toBe(dialog.querySelector("input,select"));
      expect(dialog.textContent).toContain(fieldName);
      await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
      expect(container.querySelector("dialog")).toBeNull(); expect(document.activeElement).toBe(trigger);
    }
  });
  it("focuses the historical Run picker and cancels without creating a copy", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData()); await render();
    await act(async () => button("Resume recording").click());
    await act(async () => container.querySelector<HTMLButtonElement>("button.list-item")!.click());
    const trigger = button("Copy a historical run"); trigger.focus(); await act(async () => trigger.click());
    const dialog = container.querySelector("dialog")!;
    expect(document.activeElement).toBe(dialog.querySelector("select"));
    await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(document.activeElement).toBe(trigger);
    expect(container.querySelectorAll("button.run-card,button.list-item")).toHaveLength(1);
  });
  it("names and focuses the Event form, contains Tab, and restores its opener on dismissal", async () => {
    await render(); const trigger = button("New event"); trigger.focus();
    await act(async () => trigger.click());
    const dialog = container.querySelector("dialog")!;
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Create event");
    expect(document.activeElement).toBe(dialog.querySelector("input"));
    const close = button("Close"); close.focus();
    close.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(button("Create event"));
    await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(container.querySelector("dialog")).toBeNull(); expect(document.activeElement).toBe(trigger);
  });
  it("gives Session editing its own accessible name and safe Escape cancellation", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData()); await render();
    await act(async () => button("Resume recording").click());
    const trigger = button("Add session"); trigger.focus(); await act(async () => trigger.click());
    const dialog = container.querySelector("dialog")!;
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Add session");
    expect(document.activeElement).toBe(inputNamed("Session name"));
    await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(document.activeElement).toBe(trigger);
  });
});

describe("startup recovery", () => {
  it.each(["app", "maps"])("blocks edits and autosaving when the %s read fails, then supports retry", async (kind) => {
    const loader = kind === "app" ? loadData : loadTrackMapData;
    vi.mocked(loader).mockRejectedValueOnce(new Error("Storage read failed"));
    await render();
    expect(container.textContent).toContain("Your records could not be loaded");
    expect(container.textContent).not.toContain("Start your first event");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    expect(saveData).not.toHaveBeenCalled();
    expect(saveTrackMapData).not.toHaveBeenCalled();
    await act(async () => container.querySelector<HTMLButtonElement>("button")!.click());
    expect(container.textContent).toContain("Start your first event");
  });
});

function button(label: string) {
  const match = [...container.querySelectorAll<HTMLButtonElement>("button")].find((element) => element.textContent?.trim() === label || element.getAttribute("aria-label") === label);
  if (!match) throw new Error(`Missing button: ${label}`);
  return match;
}

async function loadBackup() {
  await act(async () => button("Data and settings").click());
  await selectBackup();
}

async function selectBackup() {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const text = await buildFullBackup(makeAppData(), emptyTrackMapData());
  Object.defineProperty(input, "files", { configurable: true, value: [{ text: async () => text }] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}

describe("save and restore recovery", () => {
  it("starts restore confirmation on Cancel and dismisses safely before any writes", async () => {
    await render(); await act(async () => button("Data and settings").click());
    const trigger = button("Restore JSON backup"); trigger.focus(); await selectBackup();
    expect(document.activeElement).toBe(button("Cancel"));
    const dialog = container.querySelector("dialog")!;
    await act(async () => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
    expect(container.querySelector("dialog")).toBeNull(); expect(document.activeElement).toBe(trigger);
    expect(restoreFullData).not.toHaveBeenCalled();
  });
  it("keeps Escape and Tab inside while a restore is in progress", async () => {
    let finish!: () => void;
    vi.mocked(restoreFullData).mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    await render(); await loadBackup(); await act(async () => button("Restore backup").click());
    const dialog = container.querySelector("dialog")!;
    expect(document.activeElement!.id).toBe("restore-title");
    const cancel = new Event("cancel", { cancelable: true }); dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true); expect(container.querySelector("dialog")).toBe(dialog);
    expect(dialog.getAttribute("aria-busy")).toBe("true");
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }); document.activeElement!.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    await act(async () => finish()); expect(container.querySelector("dialog")).toBeNull();
  });
  it("can restore a validated backup directly from a failed startup without enabling edits early", async () => {
    vi.mocked(loadData).mockRejectedValueOnce(new Error("Damaged saved records"));
    await render();
    expect(container.textContent).toContain("Your records could not be loaded");
    await selectBackup();
    expect(container.textContent).toContain("Replace current data?");
    expect(saveData).not.toHaveBeenCalled();
    await act(async () => button("Restore backup").click());
    expect(restoreFullData).toHaveBeenCalledWith(makeAppData(), emptyTrackMapData(), vi.mocked(claimWriter).mock.calls[0][0]);
    expect(container.textContent).toContain("Backup restored");
    expect(container.textContent).not.toContain("Your records could not be loaded");
  });

  it("shows a failed save on the home and settings screens, and retries both current snapshots", async () => {
    vi.mocked(saveData).mockRejectedValueOnce(new Error("Quota exceeded"));
    await render();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    expect(container.textContent).toContain("Changes could not be saved");
    await act(async () => button("Data and settings").click());
    expect(container.textContent).toContain("Keep this app open.");
    await act(async () => button("Retry saving").click());
    expect(saveData).toHaveBeenCalledTimes(2);
    expect(saveTrackMapData).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toContain("Changes could not be saved");
  });

  it("keeps the old screen until restore has committed and discards pending old debounces", async () => {
    let finish!: () => void;
    vi.mocked(restoreFullData).mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    await render();
    await loadBackup();
    await act(async () => button("Restore backup").click());
    expect(button("Restoring…").disabled).toBe(true);
    expect(button("Cancel").disabled).toBe(true);
    expect(container.textContent).not.toContain("Backup restored");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    expect(saveData).not.toHaveBeenCalled();
    expect(saveTrackMapData).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(container.textContent).toContain("Backup restored");
    expect(container.textContent).not.toContain("Replace current data?");
  });

  it("preserves current memory and offers recovery when an atomic restore fails", async () => {
    vi.mocked(restoreFullData).mockRejectedValueOnce(new Error("Quota exceeded"));
    await render();
    await loadBackup();
    await act(async () => button("Restore backup").click());
    expect(container.textContent).toContain("Your saved data was not replaced");
    expect(container.textContent).not.toContain("Backup restored");
    await act(async () => button("Cancel").click());
    await act(async () => button("Retry saving").click());
    expect(saveData).toHaveBeenLastCalledWith(emptyAppData(), vi.mocked(claimWriter).mock.calls[0][0]);
  });
});

describe("backup reminder controls", () => {
  it("exports a separate copy if ownership changed while a full backup was being prepared", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    let filename = "";
    vi.mocked(HTMLAnchorElement.prototype.click).mockImplementation(function (this: HTMLAnchorElement) { filename = this.download; });
    await render();
    vi.mocked(renewWriter).mockRejectedValueOnce(new WriterConflictError());
    await act(async () => button("Export full backup").click());
    expect(filename).toContain("kart-data-local-copy-");
    expect(localStorage.getItem(BACKUP_HISTORY_KEY)).toBeNull();
    expect(container.textContent).toContain("Editing paused in this tab");
    expect(container.textContent).toContain("This tab's recorded data exported as a separate copy");
  });

  it("downloads protected CSV from settings without counting it as a full backup", async () => {
    const data = makeAppData();
    data.events[0].name = "=event";
    data.events[0].ambientTemperature = "-4.50";
    data.events[0].sessions[0].runs[0].comments = '+note,"quoted"\r\nline two';
    const maps = makeTrackMapData();
    maps.visits[0].summary = "@summary";
    vi.mocked(loadData).mockResolvedValue(data);
    vi.mocked(loadTrackMapData).mockResolvedValue(maps);
    let download = "";
    vi.mocked(HTMLAnchorElement.prototype.click).mockImplementation(function (this: HTMLAnchorElement) { download = this.download; });
    await render();
    await act(async () => button("Data and settings").click());
    await act(async () => button("Export Excel-ready CSV").click());
    expect(container.textContent).toContain("Excel-ready CSV exported");
    expect(download).toMatch(/^kart-data-\d{4}-\d{2}-\d{2}\.csv$/);
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
    expect(blob.type).toBe("text/csv;charset=utf-8");
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(text).toContain('"\'=event"');
    expect(text).toContain('"-4.50"');
    expect(text).toContain('"\'+note,""quoted""\r\nline two"');
    expect(text).toContain('"\'@summary"');
    expect(container.textContent).toContain("No full backup exported on this device yet.");
    expect(localStorage.getItem(BACKUP_HISTORY_KEY)).toBeNull();
    expect(data.events[0].name).toBe("=event");
    expect(maps.visits[0].summary).toBe("@summary");
  });

  it("offers a backup after records exist and stores a one-day dismissal", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    await render();
    expect(container.textContent).toContain("Keep a backup of your track days");
    const before = Date.now();
    await act(async () => button("Remind me tomorrow").click());
    expect(container.textContent).not.toContain("Keep a backup of your track days");
    const stored = JSON.parse(localStorage.getItem(BACKUP_HISTORY_KEY)!);
    expect(stored.dismissedUntil).toBeGreaterThanOrEqual(before + ONE_DAY);
    expect(stored.lastExportAt).toBeNull();
  });

  it("records a full export, hides the reminder, and shows export history in settings", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    await render();
    await act(async () => button("Export full backup").click());
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(container.textContent).not.toContain("Keep a backup of your track days");
    expect(JSON.parse(localStorage.getItem(BACKUP_HISTORY_KEY)!).lastExportAt).toBeGreaterThan(0);
    await act(async () => button("Data and settings").click());
    expect(container.textContent).toContain("Last full backup export:");
  });

  it("leaves the reminder active and does not record an export when download preparation fails", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    vi.mocked(URL.createObjectURL).mockImplementationOnce(() => { throw new Error("Cannot create download"); });
    await render();
    await act(async () => button("Export full backup").click());
    expect(container.textContent).toContain("Backup could not be created");
    expect(container.textContent).toContain("Keep a backup of your track days");
    expect(localStorage.getItem(BACKUP_HISTORY_KEY)).toBeNull();
  });
});

function recordWith(run: RunRecord) {
  return makeAppData({ events: [makeEvent({ sessions: [makeSession({ runs: [run] })] })] });
}

describe("Run logger photo integration", () => {
  it("guards drafts, saves photo plus selected values together, and copies no evidence", async () => {
    const photo = { capturedAt: "2026-10-13T09:00:00.000Z", sourceName: "logger.png", mimeType: "image/png" as const, size: 4, width: 1200, height: 800, dataUrl: "data:image/png;base64,AQIDBA==" };
    vi.mocked(captureLoggerPhoto).mockResolvedValue(photo);
    vi.mocked(readLoggerPhoto).mockReturnValue({ result: Promise.resolve("BEST LAP 47.900\nLAPS 14\nMAX RPM 15900"), cancel: vi.fn() });
    const original = makeRun({ comments: "Keep the outside line", recordingPhase: "after" });
    await openRecordedRun(recordWith(original)); await act(async () => button("Data-logger photo capture").click());
    const input = container.querySelector<HTMLInputElement>('[aria-label="Photo file"]')!;
    Object.defineProperty(input, "files", { configurable: true, value: [new File(["test"], "logger.png", { type: "image/png" })] });
    await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
    await act(async () => button("Back").click()); expect(container.querySelector(".logger-photo-page")).not.toBeNull();
    expect(container.querySelector(".save-status")?.textContent).toBe("Not saved");
    await act(async () => button("Read photo on this device").click());
    await act(async () => container.querySelectorAll<HTMLInputElement>('.logger-reading input[type="checkbox"]')[1].click());
    await act(async () => button("Save photo and selected readings").click());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)); });
    const saved = vi.mocked(saveData).mock.lastCall![0].events[0].sessions[0].runs[0];
    expect(saved.loggerPhoto).toEqual(photo); expect(saved.laps).toBe("14"); expect(saved.fastestLap).toBe(original.fastestLap);
    expect(saved.maxRpm).toBe(original.maxRpm); expect(saved.comments).toBe(original.comments); expect(saved.recordingPhase).toBe("after");
    await act(async () => button("Back").click()); await act(async () => button("Done").click());
    expect(container.textContent).toContain("Logger photo");
    await act(async () => button("Duplicate last run").click()); await act(async () => button("Data-logger photo capture").click());
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("component notebook Run integration", () => {
  it("keeps service notes on Back and releases navigation after explicit cancellation", async () => {
    const data = makeAppData({ components: [{ id: "engine-a", name: "Engine A", kind: "Engine", notes: "", initialLaps: 0, serviceIntervalLaps: 100, retired: false, services: [], createdAt: "stamp", updatedAt: "stamp" }] });
    vi.mocked(loadData).mockResolvedValue(data); await render();
    await act(async () => button("Component-life notebook").click());
    await act(async () => button("Record service").click());
    const notes = container.querySelector<HTMLTextAreaElement>(".component-service-form textarea")!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(notes, "Work in progress"); notes.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => button("Back").click());
    expect(container.querySelector<HTMLTextAreaElement>(".component-service-form textarea")!.value).toBe("Work in progress");
    expect(container.querySelector(".save-status")!.textContent).toBe("Not saved");
    await act(async () => button("Cancel").click()); await act(async () => button("Back").click());
    expect(container.querySelector(".component-notebook")).toBeNull();
  });
  it("keeps a component draft on Back until it is explicitly saved or canceled", async () => {
    await render(); await act(async () => button("Component-life notebook").click());
    await act(async () => button("Add component").click());
    const name = container.querySelector<HTMLInputElement>(".component-form input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Draft engine");
      name.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.querySelector(".save-status")!.textContent).toContain("Not saved");
    await act(async () => button("Back").click());
    expect(container.querySelector<HTMLInputElement>(".component-form input")!.value).toBe("Draft engine");
    await act(async () => container.querySelector(".component-form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(container.querySelector(".component-form")).toBeNull();
    expect(container.querySelector(".save-unsaved")).toBeNull();
    await act(async () => button("Back").click());
    expect(container.textContent).toContain("Start your first event");
  });
  const component = { id: "chain-a", name: "Chain A", kind: "Chain" as const, notes: "", initialLaps: 20, serviceIntervalLaps: 30, retired: false, services: [], createdAt: "stamp", updatedAt: "stamp" };
  it("offers a backup reminder for a component-only library", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData({ events: [], lastEventId: null, components: [component] }));
    await render(); expect(container.textContent).toContain("Keep a backup of your track days");
    await act(async () => button("Component-life notebook").click()); expect(container.textContent).toContain("Chain A");
  });
  it("saves installed-part changes, counts completed usage, and returns source Runs to the notebook", async () => {
    const data = recordWith(makeRun({ laps: "12" })); data.components = [component];
    await openRecordedRun(data);
    await act(async () => container.querySelector<HTMLDetailsElement>(".run-components")!.querySelector<HTMLElement>("summary")!.click());
    await act(async () => container.querySelector<HTMLInputElement>('.run-components input[type="checkbox"]')!.click());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)); });
    expect(vi.mocked(saveData).mock.lastCall![0].events[0].sessions[0].runs[0].componentIds).toEqual([component.id]);
    await act(async () => button("Back").click()); await act(async () => button("Back").click()); await act(async () => button("Back").click());
    await act(async () => button("Component-life notebook").click()); expect(container.textContent).toContain("Service due"); expect(container.textContent).toContain("32");
    await act(async () => container.querySelector<HTMLButtonElement>(".component-card .list-item")!.click());
    await act(async () => button("After Run").click()); await act(async () => button("Done").click());
    expect(container.querySelector(".component-notebook")).not.toBeNull();
    await act(async () => button("Retire component").click()); expect(container.textContent).toContain("Retired"); expect(container.textContent).toContain("32");
  });
});

describe("Run driver debrief integration", () => {
  const note: DriverDebrief = { recordedAt: "2026-10-12T09:00:00.000Z", durationMs: 3500, mimeType: "audio/webm", size: 4, dataUrl: "data:audio/webm;base64,AQIDBA==" };
  it("guards recording/draft navigation, saves to the selected Run and retains its measurements and phase", async () => {
    const run = makeRun({ comments: "Use a later apex", recordingPhase: "after" });
    await openRecordedRun(recordWith(run)); await act(async () => button("Fast driver debrief").click());
    await act(async () => button("Record audio note").click()); await act(async () => button("Back").click());
    expect(container.querySelector(".debrief-page")).not.toBeNull();
    expect(container.querySelector(".save-status")?.textContent).toBe("Not saved");
    expect(container.textContent).toContain("Stop recording, then save or discard");
    await act(async () => { debriefRecorder.callbacks!.state("idle"); debriefRecorder.callbacks!.complete(note); });
    await act(async () => button("Back").click()); expect(container.querySelector(".debrief-page")).not.toBeNull();
    await act(async () => button("Save audio note").click());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)); });
    expect(container.querySelector(".save-status")?.textContent).toBe("Saved");
    const saved = vi.mocked(saveData).mock.lastCall![0].events[0].sessions[0].runs[0];
    expect(saved.driverDebrief).toEqual(note); expect(saved.comments).toBe(run.comments);
    expect(saved.tyres).toEqual(run.tyres); expect(saved.fastestLap).toBe(run.fastestLap); expect(saved.recordingPhase).toBe("after");
    await act(async () => button("Back").click()); expect(container.querySelector("audio")!.src).toBe(note.dataUrl);
    await act(async () => button("Done").click()); await act(async () => button("Duplicate last run").click());
    expect(container.querySelector("audio")).toBeNull();
  });
  it("keeps saved audio and written feedback when a replacement is discarded, then removes only confirmed audio", async () => {
    await openRecordedRun(recordWith(makeRun({ driverDebrief: note, comments: "Good traction" })));
    await act(async () => button("Fast driver debrief").click());
    await act(async () => { debriefRecorder.callbacks!.complete({ ...note, recordedAt: "2026-10-12T09:02:00.000Z" }); });
    await act(async () => button("Discard recording").click()); expect(container.querySelector("audio")!.src).toBe(note.dataUrl);
    await act(async () => button("Remove audio note").click()); await act(async () => button("Confirm removal").click());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)); });
    const saved = vi.mocked(saveData).mock.lastCall![0].events[0].sessions[0].runs[0];
    expect(saved.driverDebrief).toBeUndefined(); expect(saved.comments).toBe("Good traction");
  });
  it("retains attached audio for retry and backup when local saving fails", async () => {
    await openRecordedRun(recordWith(makeRun())); await act(async () => { await new Promise(resolve => setTimeout(resolve, 600)); });
    vi.mocked(saveData).mockRejectedValueOnce(new Error("Quota exceeded"));
    await act(async () => button("Fast driver debrief").click()); await act(async () => debriefRecorder.callbacks!.complete(note));
    await act(async () => button("Save audio note").click()); await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)); });
    expect(container.textContent).toContain("Changes could not be saved"); expect(container.querySelector("audio")!.src).toBe(note.dataUrl);
    await act(async () => button("Retry saving").click());
    expect(vi.mocked(saveData).mock.lastCall![0].events[0].sessions[0].runs[0].driverDebrief).toEqual(note);
    expect(container.textContent).not.toContain("Changes could not be saved");
  });
});

describe("mechanic handover screen", () => {
  it("previews, downloads and returns to the same Run without changing its fields", async () => {
    const data = recordWith(makeRun({ comments: "Keep the outside line" }));
    const original = JSON.stringify(data);
    await openRecordedRun(data);
    await act(async () => button("Mechanic handover card").click());
    expect(container.textContent).toContain("Keep the outside line");
    expect(container.querySelector(".handover-images img")).not.toBeNull();
    expect(button("Download handover images").disabled).toBe(false);
    await act(async () => button("Download handover images").click());
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    expect(JSON.stringify(data)).toBe(original);
    await act(async () => button("Back").click());
    expect(inputNamed("Run label")).not.toBeNull();
    expect(container.querySelector(".handover-images")).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });
  it("offers a ready file to native sharing, treats cancellation normally and explains sharing failures", async () => {
    const share = vi.fn().mockRejectedValueOnce(new DOMException("Cancelled", "AbortError")).mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"));
    vi.stubGlobal("navigator", { userAgent: "Test browser", share, canShare: vi.fn(() => true) });
    await openRecordedRun(recordWith(makeRun()));
    await act(async () => button("Mechanic handover card").click());
    await act(async () => button("Share handover card").click());
    expect(share.mock.calls[0][0].files[0]).toBeInstanceOf(File);
    expect(share.mock.calls[0][0].files[0].type).toBe("image/png");
    expect(container.textContent).not.toContain("Sharing could not open");
    await act(async () => button("Share handover card").click());
    expect(container.textContent).toContain("Sharing could not open");
    expect(button("Download handover images").disabled).toBe(false);
  });
  it("keeps an accessible text card available on image failure and supports retry", async () => {
    vi.mocked(handoverImages).mockRejectedValueOnce(new Error("Canvas unavailable"));
    await openRecordedRun(recordWith(makeRun({ comments: "Original feedback" })));
    await act(async () => button("Mechanic handover card").click());
    expect(container.textContent).toContain("The card images could not be created");
    expect(container.textContent).toContain("Original feedback");
    expect(button("Download handover images").disabled).toBe(true);
    await act(async () => button("Retry image creation").click());
    expect(button("Download handover images").disabled).toBe(false);
  });
});

describe("tyre-set recording screens", () => {
  const tyreSet = { id: "set-1", name: "Dry A", compound: "Medium", notes: "", initialLaps: 20, initialHeatCycles: 2, retired: false, createdAt: "2026-08-01", updatedAt: "2026-08-01" };
  it("offers backup protection when tyre sets are the only saved records", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData({ events: [], lastEventId: null, tyreSets: [tyreSet] }));
    await render();
    expect(container.textContent).toContain("Keep a backup of your track days");
  });
  it("creates a tyre set, rejects invalid starting usage, and preserves retired history", async () => {
    await render();
    await act(async () => button("Tyre-set history").click());
    await act(async () => button("Add tyre set").click());
    await editInput("Tyre set name", "Dry A");
    await editInput("Starting laps", "-1");
    await act(async () => container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(container.textContent).toContain("nonnegative whole numbers");
    await editInput("Starting laps", "20");
    await editInput("Starting heat cycles", "2");
    await act(async () => container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(container.textContent).toContain("Includes starting usage: 20 laps · 2 heat cycles");
    await act(async () => button("Retire tyre set").click());
    expect(container.textContent).toContain("Retired");
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 550)); });
    expect(vi.mocked(saveData).mock.lastCall?.[0].tyreSets[0]).toMatchObject({ name: "Dry A", initialLaps: 20, initialHeatCycles: 2, retired: true });
    await act(async () => button("Reactivate tyre set").click());
    expect(container.textContent).toContain("Active");
  });

  it("assigns a set, records a cycle, counts completed usage and resets the cycle on duplication", async () => {
    await openRecordedRun(makeAppData({ tyreSets: [tyreSet] }));
    const picker = container.querySelector<HTMLSelectElement>(".run-tyre-set select")!;
    await act(async () => { picker.value = "set-1"; picker.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(container.textContent).toContain("Recorded age before this Run: 20 laps · 2 heat cycles");
    await act(async () => container.querySelector<HTMLInputElement>(".tyre-cycle input")!.click());
    await act(async () => button("Back").click());
    await act(async () => button("Duplicate last run").click());
    expect(container.querySelector<HTMLSelectElement>(".run-tyre-set select")!.value).toBe("set-1");
    expect(container.querySelector<HTMLInputElement>(".tyre-cycle input")!.checked).toBe(false);
    expect(container.textContent).toContain("Recorded age before this Run: 32 laps · 3 heat cycles");
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 550)); });
    const savedRuns = vi.mocked(saveData).mock.lastCall?.[0].events[0].sessions[0].runs;
    expect(savedRuns?.[0].tyreHeatCycle).toBe(true);
    expect(savedRuns?.[1].tyreHeatCycle).toBe(false);
    await act(async () => {
      const currentPicker = container.querySelector<HTMLSelectElement>(".run-tyre-set select")!;
      currentPicker.value = ""; currentPicker.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelector<HTMLInputElement>(".tyre-cycle input")!.disabled).toBe(true);
  });

  it("opens assigned Run history and returns to the tyre library after editing/completion", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData({ tyreSets: [{ ...tyreSet, retired: true }], events: [makeEvent({ sessions: [makeSession({ runs: [makeRun({ tyreSetId: "set-1" })] })] })] }));
    await render();
    await act(async () => button("Tyre-set history").click());
    await act(async () => container.querySelector(".tyre-set-card summary")!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await act(async () => container.querySelector<HTMLButtonElement>(".tyre-set-card .list-item")!.click());
    expect(container.querySelector<HTMLSelectElement>(".run-tyre-set select")!.textContent).toContain("Dry A · Medium · Retired");
    await act(async () => button("After Run").click());
    await act(async () => button("Done").click());
    expect(container.textContent).toContain("Assigned Run history");
    expect(container.textContent).toContain("Retired");
  });

  it("shows set identity and distinct age before each Run in comparison", async () => {
    const data = makeAppData({ tyreSets: [tyreSet], events: [makeEvent({ sessions: [makeSession({ runs: [makeRun({ tyreSetId: "set-1", laps: "12" }), makeRun({ id: "second", number: 2, tyreSetId: "set-1" })] })] })] });
    vi.mocked(loadData).mockResolvedValue(data);
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => container.querySelector<HTMLButtonElement>("button.list-item")!.click());
    await act(async () => button("Compare runs").click());
    const section = [...container.querySelectorAll(".compare-section")].find(element => element.textContent?.includes("Tyre-set context"))!;
    expect(section.textContent).toContain("Dry A");
    expect(section.textContent).toContain("20");
    expect(section.textContent).toContain("32");
  });
});

function inputNamed(name: string) {
  const element = [...container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")]
    .find((input) => input.getAttribute("aria-label") === name || input.closest("label")?.querySelector("span")?.textContent === name);
  if (!element) throw new Error(`Missing input: ${name}`);
  return element;
}

async function editInput(name: string, value: string) {
  const element = inputNamed(name);
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function openRecordedRun(data: AppData) {
  vi.mocked(loadData).mockResolvedValue(data);
  await render();
  await act(async () => button("Resume recording").click());
  const session = [...container.querySelectorAll<HTMLButtonElement>("button.list-item")].find((element) => element.textContent?.includes("Practice 1"))!;
  await act(async () => session.click());
  const run = [...container.querySelectorAll<HTMLButtonElement>("button.list-item")].find((element) => element.textContent?.includes("Run 01"))!;
  await act(async () => run.click());
}

describe("kart setup guide", () => {
  it("opens from Track tools and returns home", async () => {
    await render();
    const guide = [...container.querySelectorAll<HTMLButtonElement>(".list-item")]
      .find(item => item.querySelector("strong")?.textContent === "Kart setup guide")!;
    await act(async () => guide.click());
    expect(container.querySelector("h1")?.textContent).toBe("Kart setup guide");
    expect(container.querySelector(".setup-sources a")?.getAttribute("href")).toContain("crg-setup-guide.pdf");
    await act(async () => button("Back").click());
    expect(container.textContent).toContain("Track tools");
  });

  it("keeps Run feedback, phase and focus when dismissing the guide", async () => {
    await openRecordedRun(recordWith(makeRun({ recordingPhase: "after" })));
    await editInput("Corner entry", "Pushes at T3 after brake release");
    const trigger = button("Kart setup guide");
    trigger.focus();
    await act(async () => trigger.click());
    expect(container.querySelector("dialog[open]")?.getAttribute("aria-labelledby")).toBeTruthy();
    expect(document.activeElement).toBe(button("Close"));
    await act(async () => button("Close").click());
    expect(document.activeElement).toBe(trigger);
    expect(button("After Run").getAttribute("aria-pressed")).toBe("true");
    expect(inputNamed("Corner entry").value).toBe("Pushes at T3 after brake release");
  });
});

describe("before/after Run recording", () => {
  it("explains invalid lap counts beside the input and removes the warning for zero or blank", async () => {
    await openRecordedRun(recordWith(makeRun({ recordingPhase: "after" })));
    for (const value of ["-5", "2.5", "bad count", "1e2"]) {
      await editInput("Number of laps", value);
      const input = inputNamed("Number of laps");
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(document.getElementById(input.getAttribute("aria-describedby")!)!.textContent).toContain("excluded from lap totals");
      expect(input.value).toBe(value);
    }
    for (const value of ["0", "", "12"]) {
      await editInput("Number of laps", value);
      expect(inputNamed("Number of laps").hasAttribute("aria-invalid")).toBe(false);
      expect(container.textContent).not.toContain("excluded from lap totals");
    }
    await editInput("Number of laps", "-5");
    await act(async () => button("Done").click());
    expect(container.textContent).toContain("Missing or invalid lap counts: 1");
  });
  it("excludes invalid lap counts from Session totals and explains incomplete history", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData({ events: [makeEvent({ sessions: [makeSession({ runs: [makeRun({ laps: "12" }), makeRun({ id: "run-2", number: 2, laps: "-5" }), makeRun({ id: "run-3", number: 3, laps: "2.5" })] })] })] }));
    await render(); await act(async () => button("Resume recording").click());
    await act(async () => container.querySelector<HTMLButtonElement>("button.list-item")!.click());
    const stat = [...container.querySelectorAll(".stat-grid > div")].find(element => element.textContent?.startsWith("Laps"))!;
    expect(stat.textContent).toBe("Laps12");
    expect(container.textContent).toContain("Missing or invalid lap counts: 2. The total is incomplete.");
  });
  it("offers a direct return shortcut for the latest unfinished Run while displaying each Run's phase", async () => {
    const before = createRun(2);
    const after = { ...createRun(3), recordingPhase: "after" as const };
    const completed = { ...createRun(4), completed: true };
    vi.mocked(loadData).mockResolvedValue(makeAppData({ events: [makeEvent({ sessions: [makeSession({ runs: [before, after, completed] })] })] }));
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => container.querySelector<HTMLButtonElement>("button.list-item")!.click());
    const rows = [...container.querySelectorAll("button.list-item")].map((element) => element.textContent);
    expect(rows[0]).toContain("Completed");
    expect(rows[1]).toContain("After Run");
    expect(rows[2]).toContain("Before Run");
    await act(async () => button("Record hot readings · Run 03").click());
    expect(button("After Run").getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Run 03");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    const runs = vi.mocked(saveData).mock.calls.at(-1)![0].events[0].sessions[0].runs;
    expect(runs[0].recordingPhase).toBe("before");
    expect(runs[1].recordingPhase).toBe("after");
    expect(runs[1].completed).toBe(false);
  });

  it("can return directly from preparation, and copying a finished Run starts a fresh preparation", async () => {
    await openRecordedRun(recordWith(createRun(1)));
    await act(async () => button("Back").click());
    await act(async () => button("Record hot readings · Run 01").click());
    expect(button("After Run").getAttribute("aria-pressed")).toBe("true");
    await editInput("Front left Hot pressure", "12.5");
    await act(async () => button("Complete Run 01").click());
    expect(container.textContent).not.toContain("Record hot readings");
    await act(async () => button("Duplicate last run").click());
    expect(button("Before Run").getAttribute("aria-pressed")).toBe("true");
    await act(async () => button("After Run").click());
    expect(inputNamed("Front left Hot pressure").value).toBe("");
  });

  it("keeps preparation and results separate, preserves edits through switches, and saves the return phase", async () => {
    await openRecordedRun(recordWith(createRun(1)));
    expect(button("Before Run").getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector('input[aria-label="Front left Hot pressure"]')).toBeNull();
    expect(container.textContent).not.toContain("Driver feedback");
    await editInput("Front left Cold pressure", "10.5");
    await editInput("Front left Cold temp", "18");
    await editInput("Rear sprocket", "82");
    await act(async () => button("Record after Run").click());
    expect(document.activeElement).toBe(button("After Run"));
    expect(button("After Run").getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector('input[aria-label="Front left Cold pressure"]')).toBeNull();
    expect(container.textContent).toContain("Cold: 10.5 PSI");
    expect(container.textContent).not.toContain("Chassis setup");
    await editInput("Front left Hot pressure", "12.5");
    await editInput("Front left Hot temp", "48");
    await editInput("Fastest lap", "48.21");
    await editInput("General comments", "Better corner exit");
    expect(container.textContent).toContain("Gain: +2.0 PSI");
    await act(async () => button("Before Run").click());
    expect(inputNamed("Front left Cold pressure").value).toBe("10.5");
    expect(inputNamed("Rear sprocket").value).toBe("82");
    await act(async () => button("After Run").click());
    expect(inputNamed("Front left Hot pressure").value).toBe("12.5");
    expect(inputNamed("Fastest lap").value).toBe("48.21");
    expect(inputNamed("General comments").value).toBe("Better corner exit");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    const run = vi.mocked(saveData).mock.calls.at(-1)![0].events[0].sessions[0].runs[0];
    expect(run.recordingPhase).toBe("after");
    expect(run.completed).toBe(false);
    expect(run.tyres.fl).toEqual({ coldPressure: "10.5", coldTemperature: "18", hotPressure: "12.5", hotTemperature: "48" });
  });

  it("reopens a saved return phase with blank results and permits completion without mandatory measurements", async () => {
    await openRecordedRun(recordWith({ ...createRun(1), recordingPhase: "after" }));
    expect(button("After Run").getAttribute("aria-pressed")).toBe("true");
    await act(async () => button("Complete Run 01").click());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    const run = vi.mocked(saveData).mock.calls.at(-1)![0].events[0].sessions[0].runs[0];
    expect(run.completed).toBe(true);
    expect(run.recordingPhase).toBe("after");
    expect(run.tyres.fl.hotPressure).toBe("");
  });

  it("opens a completed legacy Run in results and can review its original cold/setup values", async () => {
    await openRecordedRun(recordWith(makeRun()));
    expect(button("After Run").getAttribute("aria-pressed")).toBe("true");
    expect(inputNamed("Front left Hot pressure").value).toBe("12.5");
    await act(async () => button("Review cold tyres & setup").click());
    expect(inputNamed("Front left Cold pressure").value).toBe("10.0");
    expect(inputNamed("Rear sprocket").value).toBe("82");
    expect(container.textContent).toContain("COMPLETED RUN");
  });
});

async function chooseBaseline(value: string) {
  const select = [...container.querySelectorAll<HTMLSelectElement>("select")]
    .find(element => element.closest("label")?.querySelector("span")?.textContent === "Baseline Run")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

const experimentNotes = { baselineRunId: "baseline", change: "Rear width +5mm", expectation: "Less understeer", outcome: "Better exit, more mid-corner sliding" };
function journalRecords() {
  return makeAppData({ events: [
    makeEvent({ name: "Baseline day", sessions: [makeSession({ runs: [makeRun({ id: "baseline", fastestLap: "49.00" })] })] }),
    makeEvent({ id: "test-event", name: "Test day", track: "Whilton Mill", sessions: [makeSession({
      id: "test-session", condition: "Wet", trackTemperature: "14", runs: [makeRun({ id: "test", fastestLap: "48.21", experiment: experimentNotes })],
    })] }),
  ] });
}

describe("setup experiment journal", () => {
  it("shows an empty journal without inventing experiments on existing Runs", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    await render();
    await act(async () => button("Setup experiment journalChanges, expectations and outcomes across your Runs").click());
    expect(container.textContent).toContain("No setup experiments yet");
  });

  it("preserves baseline and preparation notes across phases, saves the outcome, and excludes self from baseline choices", async () => {
    const test = { ...createRun(1), id: "test" };
    const data = recordWith(test);
    data.events.push(makeEvent({ id: "other-event", name: "Baseline day", sessions: [makeSession({ id: "other-session", runs: [makeRun({ id: "baseline", fastestLap: "49.00" })] })] }));
    await openRecordedRun(data);
    expect(container.querySelector('select option[value="test"]')).toBeNull();
    await chooseBaseline("baseline");
    await editInput("What I changed", experimentNotes.change);
    await editInput("What I expected", experimentNotes.expectation);
    expect(container.textContent).not.toContain("What happened");
    await act(async () => button("After Run").click());
    expect(inputNamed("What I changed").value).toBe(experimentNotes.change);
    await editInput("What happened", experimentNotes.outcome);
    await editInput("Fastest lap", "48.21");
    expect(container.textContent).toContain("0.790 s faster than baseline");
    await act(async () => button("Compare linked Runs").click());
    expect(container.querySelectorAll(".compare-head small")[0]?.textContent).toContain("Baseline day");
    await act(async () => button("Back").click());
    expect(inputNamed("What happened").value).toBe(experimentNotes.outcome);
    await act(async () => button("Before Run").click());
    expect(inputNamed("What I expected").value).toBe(experimentNotes.expectation);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 600)); });
    const saved = vi.mocked(saveData).mock.calls.at(-1)![0].events[0].sessions[0].runs[0];
    expect(saved.experiment).toEqual(experimentNotes);
    expect(saved.completed).toBe(false);
    await chooseBaseline("");
    expect(inputNamed("What I changed").value).toBe(experimentNotes.change);
    expect(container.textContent).not.toContain("Compare linked Runs");
  });

  it("shows cross-Event conditions, searches notes, opens both Runs, and returns comparison to the journal", async () => {
    vi.mocked(loadData).mockResolvedValue(journalRecords());
    await render();
    await act(async () => button("Setup experiment journalChanges, expectations and outcomes across your Runs").click());
    expect(container.textContent).toContain("0.790 s faster than baseline");
    expect(container.textContent).toContain("Not like for like: Dry against Wet");
    expect(container.textContent).toContain("Different circuits or layouts");
    expect(container.textContent).toContain("14 °C");
    await editInput("Search experiments", "no matching notes");
    expect(container.textContent).toContain("No experiments match your search");
    await editInput("Search experiments", "mid-corner");
    expect(container.textContent).toContain(experimentNotes.outcome);
    await act(async () => button("Compare linked Runs").click());
    expect(container.querySelector('[role="table"][aria-label="Run comparison"]')).not.toBeNull();
    await act(async () => button("Back").click());
    expect(container.querySelector(".experiment-journal")).not.toBeNull();
    await act(async () => button("Open baseline Run").click());
    expect(container.querySelector('[aria-label="Test Run"]')?.textContent).toContain("Baseline day");
    expect(inputNamed("Fastest lap").value).toBe("49.00");
    await act(async () => button("Back").click());
    await act(async () => button("Open test Run").click());
    expect(inputNamed("What happened").value).toBe(experimentNotes.outcome);
    await editInput("What happened", "Updated result");
    await act(async () => button("Back").click());
    expect(container.textContent).toContain("Updated result");
  });

  it("retains orphaned notes, permits a replacement baseline, and keeps completed Runs editable", async () => {
    const records = journalRecords();
    records.events[1].sessions[0].runs[0].experiment!.baselineRunId = "deleted-run";
    vi.mocked(loadData).mockResolvedValue(records);
    await render();
    await act(async () => button("Setup experiment journalChanges, expectations and outcomes across your Runs").click());
    expect(container.textContent).toContain("Baseline Run is unavailable");
    expect(container.textContent).toContain(experimentNotes.outcome);
    expect(container.textContent).not.toContain("Compare linked Runs");
    await act(async () => button("Open test Run").click());
    await chooseBaseline("baseline");
    expect(container.textContent).toContain("Compare linked Runs");
    expect(inputNamed("What happened").value).toBe(experimentNotes.outcome);
    expect(container.textContent).toContain("COMPLETED RUN");
  });
});

async function openTimeline(data: AppData) {
  vi.mocked(loadData).mockResolvedValue(data);
  await render();
  await act(async () => button("Resume recording").click());
  const session = [...container.querySelectorAll<HTMLButtonElement>("button.list-item")]
    .find(element => element.textContent?.includes("Practice 1"))!;
  await act(async () => session.click());
  await act(async () => button("Session timeline & charts").click());
}

function briefingRecords() {
  const wetRun = makeRun({ id: "wet-run", number: 2, completed: false, recordingPhase: "after", comments: "Wet setup comments" });
  wetRun.setup.rearSprocket = "84";
  wetRun.setup.axleType = "Soft";
  wetRun.tyres.fl.hotPressure = "11.0";
  const past = makeEvent({ id: "past", name: "Previous test", trackLayoutId: "layout-1", notes: "Previous Event notes", sessions: [
    makeSession({ id: "dry-session", notes: "Dry Session notes" }),
    makeSession({ id: "wet-session", name: "Wet practice", condition: "Wet", trackTemperature: "14", runs: [wetRun, createRun(3)] }),
  ] });
  const current = makeEvent({ id: "current", name: "Return visit", trackLayoutId: "layout-1", startDate: "2026-10-11", sessions: [makeSession({ condition: "Wet", trackTemperature: "15" })] });
  const maps = makeTrackMapData({ layouts: [makeLayout({ markers: [makeMarker({ label: "", cornerNumber: 1, dryNote: "Dry apex note", wetNote: "Wet outside line" })], corners: [{ number: 1, label: "Hairpin", x: 0.4, y: 0.6 }] })], visits: [makeVisit({ eventId: "past", sessionId: "wet-session", condition: "Wet", summary: "Previous wet visit summary" })] });
  return { data: makeAppData({ events: [current, past], lastEventId: "current" }), maps };
}

describe("returning-to-track briefing screens", () => {
  it("opens from an Event, separates condition histories and resolves current corner labels without changing records", async () => {
    const { data, maps } = briefingRecords();
    const snapshot = JSON.stringify({ data, maps });
    vi.mocked(loadData).mockResolvedValue(data);
    vi.mocked(loadTrackMapData).mockResolvedValue(maps);
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => button("Returning-to-track briefing").click());
    const lastVisit = container.querySelector('[aria-labelledby="briefing-last-visit"]')!;
    expect(lastVisit.textContent).toContain("Previous test");
    expect(lastVisit.textContent).toContain("Run 02");
    expect(lastVisit.textContent).toContain("After Run");
    expect(lastVisit.textContent).toContain("Soft");
    expect(lastVisit.textContent).toContain("Previous wet visit summary");
    expect(lastVisit.textContent).toContain("Previous Event notes");
    const reference = container.querySelector('[aria-labelledby="briefing-reference-notes"]')!;
    expect(reference.textContent).toContain("Hairpin");
    expect(reference.textContent).toContain("Dry apex note");
    expect(reference.textContent).not.toContain("Wet outside line");
    const gearing = container.querySelector('[aria-labelledby="briefing-gearing"]')!;
    const pressure = container.querySelector('[aria-labelledby="briefing-pressure"]')!;
    expect(gearing.textContent).toContain("11/82");
    expect(gearing.textContent).not.toContain("11/84");
    expect(pressure.textContent).toContain("front +2.5 psi");
    await act(async () => button("Wet").click());
    expect(gearing.textContent).toContain("11/84");
    expect(gearing.textContent).not.toContain("11/82");
    expect(pressure.textContent).toContain("front +1.0 psi");
    expect(reference.textContent).toContain("Wet outside line");
    expect(reference.textContent).not.toContain("Dry apex note");
    await act(async () => button("Damp").click());
    expect(reference.textContent).toContain("Dry apex note");
    expect(reference.textContent).toContain("Wet outside line");
    expect(gearing.querySelector("table")).toBeNull();
    expect(pressure.querySelector("table")).toBeNull();
    expect(JSON.stringify({ data, maps })).toBe(snapshot);
    await act(async () => button("Back").click());
    expect(container.textContent).toContain("EVENT CONDITIONS");
  });

  it("starts with a Session override and returns to that Session", async () => {
    const { data, maps } = briefingRecords();
    vi.mocked(loadData).mockResolvedValue(data);
    vi.mocked(loadTrackMapData).mockResolvedValue(maps);
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => container.querySelector<HTMLButtonElement>("button.list-item")!.click());
    await act(async () => button("Returning-to-track briefing").click());
    expect(button("Wet").getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Closest recorded track temperature: 14 °C");
    await act(async () => button("Back").click());
    expect(container.textContent).toContain("SESSION SUMMARY");
    await act(async () => button("Back").click());
    await act(async () => button("Returning-to-track briefing").click());
    expect(button("Dry").getAttribute("aria-pressed")).toBe("true");
  });

  it("explains unlinked Events and allows return to edit the Event", async () => {
    vi.mocked(loadData).mockResolvedValue(makeAppData());
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => button("Returning-to-track briefing").click());
    expect(container.textContent).toContain("Edit this Event and choose a saved Track Layout");
    await act(async () => button("Back").click());
    expect(button("Edit event").disabled).toBe(false);
  });

  it("shows reference notes on a first visit and handles an unavailable saved Layout", async () => {
    const { data, maps } = briefingRecords();
    data.events = [data.events[0]];
    vi.mocked(loadData).mockResolvedValue(data);
    vi.mocked(loadTrackMapData).mockResolvedValue(maps);
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => button("Returning-to-track briefing").click());
    expect(container.textContent).toContain("No earlier visit recorded for this Layout yet");
    expect(container.textContent).toContain("Dry apex note");
    await act(async () => root.unmount());
    root = createRoot(container);
    vi.mocked(loadTrackMapData).mockResolvedValue(emptyTrackMapData());
    await render();
    await act(async () => button("Resume recording").click());
    await act(async () => button("Returning-to-track briefing").click());
    expect(container.textContent).toContain("This Event's saved Layout is unavailable");
  });
});

function timelineRecords() {
  const baseline = makeRun({ number: 1, fastestLap: "1:02.500", averageLap: "63.0" });
  baseline.tyres.fl.coldTemperature = "0";
  const gap = { ...createRun(4), id: "gap" };
  const test = makeRun({ id: "test", number: 7, fastestLap: "1:01.500", averageLap: "61.8", completed: false, recordingPhase: "after", comments: "More stable exit" });
  test.tyres.fl.coldPressure = "10.5";
  test.tyres.fl.coldTemperature = "-2";
  test.tyres.fl.hotTemperature = "44";
  test.setup.rearSprocket = "84";
  return makeAppData({ events: [makeEvent({ sessions: [makeSession({ condition: "Wet", trackTemperature: "14", runs: [baseline, gap, test] })] })] });
}

describe("Session timeline and charts", () => {
  it("opens an empty Session timeline and returns safely to recording", async () => {
    await openTimeline(makeAppData({ events: [makeEvent({ sessions: [makeSession({ runs: [] })] })] }));
    expect(container.textContent).toContain("No Runs to show yet");
    expect(container.querySelector(".timeline-chart")).toBeNull();
    await act(async () => button("Back").click());
    expect(button("Add blank Run 01")).toBeDefined();
  });

  it("shows unknown readings without plotting zeros, including a single blank Run", async () => {
    await openTimeline(recordWith(createRun(1)));
    expect(container.textContent).toContain("No usable readings for this chart yet");
    expect(container.querySelector(".timeline-chart")).toBeNull();
    const row = container.querySelector(".timeline-values tbody tr")!;
    expect([...row.querySelectorAll("td")].map(cell => cell.textContent)).toEqual(["—", "—"]);
    expect(container.querySelectorAll(".timeline-run-card")).toHaveLength(1);
    expect(container.textContent).toContain("First recorded Run in this Session");
  });

  it("displays Session context, ordered Run numbers, and chart gaps with usable minute lap times", async () => {
    const records = timelineRecords();
    records.events[0].sessions[0].runs.reverse();
    await openTimeline(records);
    expect(container.textContent).toContain("Wet");
    expect(container.textContent).toContain("14 °C");
    expect([...container.querySelectorAll(".timeline-run-card h3")].map(heading => heading.textContent)).toEqual(["Run 01", "Run 04", "Run 07"]);
    expect(container.querySelectorAll(".timeline-chart circle")).toHaveLength(4);
    expect(container.querySelectorAll(".timeline-chart polyline")).toHaveLength(0);
    const rows = [...container.querySelectorAll(".timeline-values tbody tr")];
    expect(rows[0].textContent).toContain("1:02.500");
    expect([...rows[1].querySelectorAll("td")].map(cell => cell.textContent)).toEqual(["—", "—"]);
    expect(container.querySelectorAll(".timeline-run-card")[2].textContent).toContain("since Run 04");
    expect(container.querySelectorAll(".timeline-run-card")[2].textContent).toContain("Rear sprocket");
    expect(container.querySelectorAll(".timeline-run-card")[2].textContent).toContain("— → 84");
    expect(container.textContent).toContain("More stable exit");
  });

  it("switches pressure/temperature/gearing readings and preserves the selected view through edits and comparison", async () => {
    await openTimeline(timelineRecords());
    await act(async () => button("Pressure gains").click());
    expect(container.querySelector(".timeline-values tbody tr")!.textContent).toContain("+2.5");
    await act(async () => button("Tyre temperatures").click());
    expect(container.querySelector(".timeline-values tbody tr")!.textContent).toContain("48");
    await act(async () => button("Cold tyres").click());
    const first = container.querySelector(".timeline-values tbody tr")!;
    expect(first.querySelector("td")!.textContent).toBe("0");
    const last = [...container.querySelectorAll(".timeline-values tbody tr")].at(-1)!;
    expect(last.querySelector("td")!.textContent).toBe("-2");
    await act(async () => button("Open Run 07").click());
    await editInput("Fastest lap", "1:00.500");
    await act(async () => button("Back").click());
    expect(button("Tyre temperatures").getAttribute("aria-pressed")).toBe("true");
    expect(button("Cold tyres").getAttribute("aria-pressed")).toBe("true");
    await act(async () => button("Lap times").click());
    expect([...container.querySelectorAll(".timeline-values tbody tr")].at(-1)!.textContent).toContain("1:00.500");
    await act(async () => button("Gearing").click());
    expect([...container.querySelectorAll(".timeline-values tbody tr")].at(-1)!.textContent).toContain("7.64");
    await act(async () => button("Compare with Run 04").click());
    expect([...container.querySelectorAll(".compare-head > strong")].map(heading => heading.firstChild?.textContent)).toEqual(["Run 04", "Run 07"]);
    await act(async () => button("Back").click());
    expect(button("Gearing").getAttribute("aria-pressed")).toBe("true");
    await act(async () => button("Open Run 07").click());
    await act(async () => button("Complete Run 07").click());
    expect(container.querySelector(".session-timeline")).not.toBeNull();
    expect(container.querySelectorAll(".timeline-run-card")[2].textContent).toContain("Completed");
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 600)); });
    const saved = vi.mocked(saveData).mock.calls.at(-1)![0].events[0].sessions[0].runs[2];
    expect(saved.fastestLap).toBe("1:00.500");
    expect(saved.completed).toBe(true);
  });

  it("keeps a long timeline scoped to this Session and exposes every Run's values and actions", async () => {
    const runs = Array.from({ length: 24 }, (_, index) => makeRun({ id: `run-${index}`, number: index + 1, fastestLap: String(49 + index / 100) }));
    const data = makeAppData({ events: [makeEvent({ sessions: [makeSession({ runs }), makeSession({ id: "other-session", name: "Qualifying", runs: [makeRun({ id: "other", number: 99 })] })] })] });
    await openTimeline(data);
    expect(container.querySelectorAll(".timeline-run-card")).toHaveLength(24);
    expect(container.querySelectorAll(".timeline-values tbody tr")).toHaveLength(24);
    expect(container.textContent).not.toContain("Run 99");
    expect(button("Open Run 24")).toBeDefined();
    expect([...container.querySelectorAll(".timeline-chart circle title")].some(title => title.textContent?.includes("Run 24"))).toBe(true);
  });
});
