import { verifyActiveShims, type ShimVerification } from "./verifyShims.js";
import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SKYULTRA_COMPATIBILITY_MATRIX,
  auditLegacyModSourceForSkyUltra,
  auditSkyUltraManifestObject,
  captureLiveDomInspectorTree,
  clearSkyUltraBridgeLog,
  configureSkyUltraSpatialPlacement,
  detectSkyUltraHotkeyConflicts,
  diagnoseCoexistenceAndLayering,
  diagnoseSkyUltraModRecord,
  generateSkyUltraBridgeCallSnippet,
  generateSkyUltraModScaffold,
  inspectSkyUltraForm,
  manageSkyUltraCaches,
  manageSkyUltraDiagnosticSample,
  manageSkyUltraModRuntime,
  type JsonValue,
  type SkyUltraModRuntimeAction,
  type SkyUltraModScaffoldTemplate,
  playSkyUltraSound,
  projectSkyUltraWorldAnchors,
  readSkyUltraDeveloperSnapshot,
  readSkyUltraRuntimeLogTail,
  recoverSkyUltraInputState,
  reloadSkyUltraModViews,
  runSkyUltraViewProbe,
  setSkyUltraModViewState,
  skyUltraActorBones,
  skyUltraSoundPresets,
  skyUltraSpatialModes,
  summarizeSkyUltraBridgeMethods,
  toggleSkyUltraDomInspector,
  type SkyUltraDeveloperBridgeEntry,
  type SkyUltraDeveloperCacheSnapshot,
  type SkyUltraDeveloperModRecord,
  type SkyUltraDeveloperSnapshot,
  type SkyUltraDomNodeSummary,
  type SkyUltraFormInspectionResult,
  type SkyUltraProjectedAnchor,
  type SkyUltraRuntimeLogTailResult,
  type SkyUltraSpatialMode,
  type SkyWebViewAPI,
} from "@skyultra/sdk";
import { SkyFrame } from "../widgets.js";
import { SkyColorWheel } from "../ColorWheel.js";
import { SkyEquipmentSlot, SkyIcon, SkyEquipmentGlyph, SkyRangeSlider, SkySlider, skyEquipmentSlotIds, skyIconNames } from "../index.js";
import { Icon } from "./icons.js";
import { actorThumbnailQueue, itemThumbnailQueue } from "./itemThumbnails.js";
import { Empty, SectionTitle } from "./pieces.js";

type DevTab = "views" | "bridge" | "mods" | "doctor" | "workbench";
type ViewFilter = "all" | "panel" | "hud" | "visible";
type BridgeFilter = "all" | "errors" | "requests" | "events";
type ModFilter = "all" | "healthy" | "faults" | "active";
type DoctorSeverityFilter = "all" | "error" | "warning" | "info";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
}

function createPreviewFixtureSnapshot(sampleState: "none" | "broken" | "repaired"): SkyUltraDeveloperSnapshot {
  const now = Math.round(performance.now());
  const bridgeLog: SkyUltraDeveloperBridgeEntry[] = [
    {
      seq: 1,
      timeMs: Math.max(10, now - 1400),
      viewId: 1,
      modId: "skyultra.menu",
      kind: "request",
      method: "game.subscribe",
      status: "ok",
      durationMs: 1.4,
      payloadBytes: 112,
    },
    {
      seq: 2,
      timeMs: Math.max(20, now - 950),
      viewId: 1,
      modId: "skyultra.menu",
      kind: "event",
      method: "skyultra.game.update",
      status: "ok",
      durationMs: 0.3,
      payloadBytes: 1840,
    },
    {
      seq: 3,
      timeMs: Math.max(30, now - 420),
      viewId: 1,
      modId: "skyultra.menu",
      kind: "request",
      method: "ui.pageReady",
      status: "ok",
      durationMs: 0.4,
      payloadBytes: 2,
    },
  ];

  if (sampleState === "broken") {
    bridgeLog.unshift({
      seq: 4,
      timeMs: now - 60,
      viewId: 2,
      modId: "samples.broken_mod",
      kind: "permission-denied",
      method: "game.getInventory",
      status: "denied",
      durationMs: 0.2,
      payloadBytes: 34,
      message: "The SkyUltra page request method 'game.getInventory' is not allowed for this view.",
    });
  } else if (sampleState === "repaired") {
    bridgeLog.unshift(
      {
        seq: 5,
        timeMs: now - 40,
        viewId: 2,
        modId: "samples.broken_mod",
        kind: "request",
        method: "game.getInventory",
        status: "ok",
        durationMs: 1.8,
        payloadBytes: 640,
      },
      {
        seq: 6,
        timeMs: now - 20,
        viewId: 2,
        modId: "samples.broken_mod",
        kind: "request",
        method: "ui.pageReady",
        status: "ok",
        durationMs: 0.3,
        payloadBytes: 2,
      },
    );
  }

  const baseMods: Array<Omit<SkyUltraDeveloperModRecord, "findings">> = [
    {
      id: "skyultra.menu",
      name: "SkyUltra",
      version: "0.1.0",
      folderName: "SkyUltraMenu",
      registered: true,
      manifestValid: true,
      entry: "index.html",
      entryExists: true,
      hudExists: true,
      assetCount: 9,
      totalAssetBytes: 612 * 1024,
      missingAssets: [],
      storage: false,
      assetAccess: true,
      networkHosts: [],
      pageRequests: [
        "game.getPlayerSnapshot",
        "game.subscribe",
        "game.unsubscribe",
        "game.getInventory",
        "ui.pageReady",
        "ui.configureWidgets",
        "ui.getDeveloperSnapshot",
      ],
      activeViewCount: 1,
      estimatedSurfaceBytes: 1920 * 1080 * 4,
      bridgeRequestCount: 14,
      bridgeErrorCount: 0,
      deniedPermissionCount: 0,
      hotReloadCount: 0,
    },
  ];

  if (sampleState === "broken") {
    baseMods.push({
      id: "samples.broken_mod",
      name: "Broken Diagnostic Sample",
      version: "0.1.0",
      folderName: "samples.broken_mod",
      registered: true,
      manifestValid: true,
      entry: "index.html",
      entryExists: true,
      hudExists: false,
      assetCount: 2,
      totalAssetBytes: 4200,
      missingAssets: ["assets/missing-emblem.svg"],
      storage: false,
      assetAccess: true,
      networkHosts: [],
      pageRequests: ["game.getPlayerSnapshot"],
      activeViewCount: 1,
      estimatedSurfaceBytes: 640 * 360 * 4,
      bridgeRequestCount: 1,
      bridgeErrorCount: 1,
      deniedPermissionCount: 1,
      hotReloadCount: 0,
    });
  } else if (sampleState === "repaired") {
    baseMods.push({
      id: "samples.broken_mod",
      name: "Broken Diagnostic Sample (Repaired)",
      version: "0.1.1",
      folderName: "samples.broken_mod",
      registered: true,
      manifestValid: true,
      entry: "index.html",
      entryExists: true,
      hudExists: false,
      assetCount: 3,
      totalAssetBytes: 5120,
      missingAssets: [],
      storage: false,
      assetAccess: true,
      networkHosts: [],
      pageRequests: ["game.getPlayerSnapshot", "game.getInventory", "ui.pageReady"],
      activeViewCount: 1,
      estimatedSurfaceBytes: 640 * 360 * 4,
      bridgeRequestCount: 3,
      bridgeErrorCount: 0,
      deniedPermissionCount: 0,
      hotReloadCount: 1,
    });
  }

  return {
    available: true,
    capturedAtMs: now,
    processWorkingSetBytes: 2480 * 1024 * 1024,
    processPrivateBytes: 2110 * 1024 * 1024,
    hotReloadEnabled: true,
    hotReloadTotalCount: sampleState === "repaired" ? 1 : 0,
    lastReloadedMod: sampleState === "repaired" ? "samples.broken_mod" : "",
    hostGpuMs: 0.34,
    compositorGpuMs: 0.19,
    callbackCpuMs: 0.42,
    frameCount: 1840,
    activeSubscriptionCount: 1,
    views: [
      {
        handle: 1,
        viewId: 1,
        configId: "skyultra.menu.main",
        modId: "skyultra.menu",
        engine: "ultralight",
        layer: "panel",
        visible: true,
        transparent: true,
        clickThrough: false,
        modal: true,
        width: 1920,
        height: 1080,
        fpsLimit: 60,
        inputScopeDepth: 1,
        pendingRequests: 0,
        surfaceBytes: 1920 * 1080 * 4,
        allowedMethods: ["game.subscribe", "game.getInventory", "ui.pageReady", "ui.getDeveloperSnapshot"],
        initialUrl: "file:///Data/SkyUltra/SkyUltraMenu/index.html",
      },
      ...(sampleState !== "none"
        ? [
            {
              handle: 2,
              viewId: 2,
              configId: "samples.broken_mod.probe",
              modId: "samples.broken_mod",
              engine: "ultralight",
              layer: "hud" as const,
              visible: false,
              transparent: true,
              clickThrough: true,
              modal: false,
              width: 640,
              height: 360,
              fpsLimit: 30,
              inputScopeDepth: 0,
              pendingRequests: 0,
              surfaceBytes: 640 * 360 * 4,
              allowedMethods:
                sampleState === "broken"
                  ? ["game.getPlayerSnapshot"]
                  : ["game.getPlayerSnapshot", "game.getInventory", "ui.pageReady"],
              initialUrl: "file:///Data/SkyUltra/samples.broken_mod/index.html",
            },
          ]
        : []),
    ],
    mods: baseMods.map((m) => ({
      ...m,
      findings: diagnoseSkyUltraModRecord(m, bridgeLog),
    })),
    bridgeLog,
    skyrimState: {
      gameSessionActive: true,
      gamePaused: true,
      modalMenuOpen: false,
      hasInteractiveView: true,
      worldPausedBySkyUltra: true,
      activeReplacement: "none",
      openMenus: [
        { name: "HUD Menu", depth: 2, pausesGame: false, modal: false, usesCursor: false, usesMenuContext: false, inventoryItemMenu: false },
        { name: "SkyUltraOverlay", depth: 3, pausesGame: false, modal: false, usesCursor: false, usesMenuContext: false, inventoryItemMenu: false },
        { name: "SkyUltraPause", depth: 0, pausesGame: true, modal: false, usesCursor: false, usesMenuContext: false, inventoryItemMenu: false },
      ],
      inputContextStack: ["Gameplay"],
      controls: {
        wheelZoom: true,
        povSwitch: true,
        movement: true,
        looking: true,
        activate: true,
        fighting: true,
        menu: true,
        ignoreKeyboardMouse: false,
        textEntryCount: 0,
      },
      camera: {
        state: "FirstPerson",
        worldFov: 80,
        firstPersonFov: 80,
        isFirstPerson: true,
        isThirdPerson: false,
        isFreeCamera: false,
      },
      playerControls: {
        setupHeldStatesForRelease: false,
        fovSlideMode: false,
        autoMove: false,
        blockPlayerInput: false,
        activateHeld: false,
        togglePovHeld: false,
        attackBlockHeld: false,
        suppressedMouseMask: 0,
      },
      inventory3d: {
        enableUserInput: true,
        startedZoom: false,
        zoomProgress: 0,
        hasLoadTask: false,
        loadedModelCount: 0,
        locked: false,
      },
    },
    subscriptions: [
      {
        handle: 1,
        viewId: 1,
        modId: "skyultra.menu",
        scope: "full",
        intervalMs: 750,
        topics: ["vitals", "equipment", "inventory", "effects", "quests", "followers"],
        lastSequence: 42,
        needsCatchup: false,
      },
    ],
    hotkeys: {
      menu: { keyboard: ["Shift", "F6"], gamepad: [], vr: [] },
      virtualKeyboard: { keyboard: ["Shift", "K"], gamepad: [], vr: [] },
      mods: [],
    },
    caches: {
      itemRamEntries: 24,
      actorRamEntries: 6,
      activePreviewStages: 0,
      pendingExports: 0,
      pendingWorkers: 0,
      diskScanned: false,
      itemDiskFiles: 0,
      itemDiskBytes: 0,
      actorDiskFiles: 0,
      actorDiskBytes: 0,
      memoryHits: 48,
      diskHits: 12,
      urlHits: 19,
      gpuCaptures: 4,
      avx2Active: true,
    },
  };
}

interface CapturedBridgeEvent {
  id: number;
  time: string;
  eventName: string;
  bytes: number;
  preview: string;
}

interface PlaygroundHistoryItem {
  id: number;
  time: string;
  method: string;
  payloadText: string;
  ok: boolean;
  latencyMs: number;
  bytes: number;
  responseText: string;
}

interface LocalStorageEntryItem {
  key: string;
  bytes: number;
  value: string;
}

const OBSERVED_BRIDGE_EVENTS = [
  "skyultra.game.update",
  "skyultra.menuSession",
  "skyultra.visibility",
  "skyultra.virtualKeyboard",
  "skyultra.dev.probe",
  "skyultra.inputToken",
  "skyultra.inventoryMode",
  "skyultra.barterMode",
  "skyultra.magicMode",
  "skyultra.favoritesMode",
  "skyultra.containerMode",
  "skyultra.bookMode",
  "skyultra.bookActivate",
  "skyultra.blacksmithMode",
  "skyultra.enchantingMode",
  "skyultra.alchemyMode",
  "skyultra.sounds",
  "skyultra.hotkey",
] as const;

function readWebViewStorageEntries(): LocalStorageEntryItem[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  const items: LocalStorageEntryItem[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    const value = window.localStorage.getItem(key) ?? "";
    items.push({
      key,
      bytes: (key.length + value.length) * 2,
      value,
    });
  }
  items.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key));
  return items;
}

export default function DevStudioPage({
  bridge,
  native,
  inspectRequest = null,
}: {
  bridge: SkyWebViewAPI;
  native: boolean;
  inspectRequest?: { modId: string; nonce: number } | null;
}): React.JSX.Element {
  const [tab, setTab] = useState<DevTab>(() => (inspectRequest?.modId ? "doctor" : "views"));
  const [previewSampleState, setPreviewSampleState] = useState<"none" | "broken" | "repaired">("none");
  const [snapshot, setSnapshot] = useState<SkyUltraDeveloperSnapshot>(() => createPreviewFixtureSnapshot("none"));
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [shimResults, setShimResults] = useState<ShimVerification[] | null>(null);
  const [checkingShims, setCheckingShims] = useState(false);
  const shimAbort = useRef<AbortController | null>(null);
  useEffect(() => () => shimAbort.current?.abort(), []);
  const verifyShims = async (): Promise<void> => {
    if (checkingShims) return;
    const controller = new AbortController();
    shimAbort.current = controller;
    setCheckingShims(true);
    setShimResults(null);
    try {
      const result = await verifyActiveShims(window as unknown as Parameters<typeof verifyActiveShims>[0], controller.signal);
      if (!controller.signal.aborted) setShimResults(result);
    } finally {
      if (!controller.signal.aborted) setCheckingShims(false);
    }
  };
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
  const [viewQuery, setViewQuery] = useState("");
  const [bridgeFilter, setBridgeFilter] = useState<BridgeFilter>("all");
  const [bridgeModFilter, setBridgeModFilter] = useState<string>("all");
  const [bridgeQuery, setBridgeQuery] = useState("");
  const [modFilter, setModFilter] = useState<ModFilter>("all");
  const [modQuery, setModQuery] = useState("");
  const [selectedDoctorModId, setSelectedDoctorModId] = useState<string>(
    () => inspectRequest?.modId || "samples.broken_mod",
  );
  const [doctorSeverity, setDoctorSeverity] = useState<DoctorSeverityFilter>("all");
  const [doctorPickerOpen, setDoctorPickerOpen] = useState(false);
  const doctorPickerRef = useRef<HTMLDivElement | null>(null);
  const [migrationModId, setMigrationModId] = useState<string>("author.ported_overlay");
  const [migrationSource, setMigrationSource] = useState<string>(
    `<!-- Paste PrismaUI, MageLight, or custom CEF HTML/JS to audit -->\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel" />\n<script>\n  RegisterJSListener("onPlayerUpdate", (stats) => console.log(stats.health));\n  InteropCall("getPlayerStats", "{}");\n  window.addEventListener("keydown", (e) => { if (e.key === "Escape") window.close(); });\n</script>`,
  );
  const [inspectedViewId, setInspectedViewId] = useState<number | null>(null);
  const [domNodes, setDomNodes] = useState<SkyUltraDomNodeSummary[]>([]);
  const [selectedDomNodeId, setSelectedDomNodeId] = useState<string>("0");
  const [domQuery, setDomQuery] = useState<string>("");
  const [replExpr, setReplExpr] = useState<string>("window.SkyWebView?.bridgeVersion ?? 'ready'");
  const [replOutput, setReplOutput] = useState<string>("Click Run Expression to evaluate against the active view.");
  const [spatialMode, setSpatialMode] = useState<SkyUltraSpatialMode>("screen");
  const [spatialBone, setSpatialBone] = useState<string>("NPC Head [Head]");
  const [projectedAnchors, setProjectedAnchors] = useState<SkyUltraProjectedAnchor[]>([]);

  const [pgMethod, setPgMethod] = useState<string>("game.getPlayerSnapshot");
  const [pgPayloadText, setPgPayloadText] = useState<string>("{}");
  const [pgOutput, setPgOutput] = useState<string>("Choose a bridge method and click Execute Request to inspect live JSON.");
  const [pgLatencyMs, setPgLatencyMs] = useState<number | null>(null);
  const [pgBusy, setPgBusy] = useState<boolean>(false);
  const [pgSnippetTarget, setPgSnippetTarget] = useState<"ts" | "js" | "papyrus">("ts");
  const [pgHistory, setPgHistory] = useState<PlaygroundHistoryItem[]>([]);
  const [recoveringInput, setRecoveringInput] = useState<boolean>(false);
  const [liveEvents, setLiveEvents] = useState<CapturedBridgeEvent[]>([]);
  const [eventStreamPaused, setEventStreamPaused] = useState<boolean>(false);
  const [eventStreamFilter, setEventStreamFilter] = useState<string>("");
  const [dispatchViewId, setDispatchViewId] = useState<number>(1);
  const [dispatchEventName, setDispatchEventName] = useState<string>("skyultra.dev.probe");
  const [dispatchPayloadText, setDispatchPayloadText] = useState<string>('{\n  "source": "devstudio",\n  "ping": true\n}');
  const [scaffoldTemplate, setScaffoldTemplate] = useState<SkyUltraModScaffoldTemplate>("interactive-panel");
  const [selectedScaffoldPath, setSelectedScaffoldPath] = useState<string>("manifest.json");
  const [storageEntries, setStorageEntries] = useState<LocalStorageEntryItem[]>(() => readWebViewStorageEntries());
  const [storageQuery, setStorageQuery] = useState<string>("");
  const [selectedStorageKey, setSelectedStorageKey] = useState<string>("");
  const nextEventSeqRef = useRef<number>(1);
  const nextPgSeqRef = useRef<number>(1);
  const [sandboxColor, setSandboxColor] = useState<string>("#68b5ff");
  const [sandboxSlider, setSandboxSlider] = useState<number>(105);

  const [mbId, setMbId] = useState<string>("author.my_hud");
  const [mbName, setMbName] = useState<string>("My SkyUltra Overlay");
  const [mbVersion, setMbVersion] = useState<string>("1.0.0");
  const [mbEntry, setMbEntry] = useState<string>("Files/index.html");
  const [mbStorage, setMbStorage] = useState<boolean>(false);
  const [mbAssetAccess, setMbAssetAccess] = useState<boolean>(true);
  const [mbRequests, setMbRequests] = useState<string[]>([
    "ui.pageReady",
    "ui.close",
    "ui.setInputScope",
    "game.getPlayerSnapshot",
    "game.subscribe",
  ]);
  const [tokenTick, setTokenTick] = useState<number>(0);
  const [cacheSnapshot, setCacheSnapshot] = useState<SkyUltraDeveloperCacheSnapshot | null>(null);
  const [cacheBusy, setCacheBusy] = useState<boolean>(false);
  const [logTail, setLogTail] = useState<SkyUltraRuntimeLogTailResult | null>(null);
  const [logLevel, setLogLevel] = useState<"all" | "warn" | "error">("all");
  const [logQuery, setLogQuery] = useState<string>("");
  const [logBusy, setLogBusy] = useState<boolean>(false);
  const [formQuery, setFormQuery] = useState<string>("0x00000014");
  const [formBusy, setFormBusy] = useState<boolean>(false);
  const [formResult, setFormResult] = useState<SkyUltraFormInspectionResult | null>(null);
  const [benchmarkSummary, setBenchmarkSummary] = useState<string | null>(null);
  const [tokenOverrideName, setTokenOverrideName] = useState<string>("--sky-accent");
  const [tokenOverrideValue, setTokenOverrideValue] = useState<string>("#dfb15b");
  const [tokenOverrides, setTokenOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!statusNote) return;
    const timer = window.setTimeout(() => setStatusNote(""), 3000);
    return () => window.clearTimeout(timer);
  }, [statusNote]);

  const handleToggleInspector = async (viewId: number): Promise<void> => {
    const nextOpen = inspectedViewId !== viewId;
    const res = await toggleSkyUltraDomInspector({ viewId, open: nextOpen }, bridge);
    if (nextOpen) {
      const captured = captureLiveDomInspectorTree(document.body, 72);
      setDomNodes(captured);
      if (captured[0]) setSelectedDomNodeId(captured[0].id);
      setInspectedViewId(viewId);
    } else {
      setInspectedViewId(null);
    }
    setStatusNote(res.message);
  };

  const handleRunRepl = (): void => {
    if (!replExpr.trim()) return;
    try {
      const result = new Function(`return (${replExpr})`)();
      setReplOutput(typeof result === "string" ? result : JSON.stringify(result, null, 2));
    } catch (err) {
      setReplOutput(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleTestWorldProjection = async (): Promise<void> => {
    const res = await projectSkyUltraWorldAnchors(
      [
        { id: "player-head", referenceId: "0x00000014", bone: spatialBone, offsetZ: 18 },
        { id: "world-marker", x: 120, y: 240, z: 64, bone: "world" },
      ],
      bridge,
    );
    setProjectedAnchors(res.anchors);
    setStatusNote(`Projected ${res.anchors.length} 3D bone/worldspace anchor(s) onto screen coordinates.`);
  };

  const handleSetSpatialMode = async (mode: SkyUltraSpatialMode): Promise<void> => {
    setSpatialMode(mode);
    const res = await configureSkyUltraSpatialPlacement({ mode, bone: spatialBone }, bridge);
    setStatusNote(`Spatial placement mode set to '${res.mode}' (${res.bone}).`);
  };

  const handleViewStateAction = async (
    viewId: number,
    action: "show" | "hide" | "focus" | "probe",
  ): Promise<void> => {
    if (busy) return;
    if (!native) {
      if (action === "show" || action === "hide") {
        setSnapshot((prev) => ({
          ...prev,
          views: prev.views.map((v) => (v.viewId === viewId ? { ...v, visible: action === "show" } : v)),
        }));
      }
      setStatusNote(`Preview mode: queued '${action}' for view #${viewId}.`);
      return;
    }
    setBusy(true);
    try {
      if (action === "probe") {
        const res = await runSkyUltraViewProbe(
          { viewId, eventName: "skyultra.dev.probe", payload: { timestamp: Date.now(), source: "devstudio" } },
          bridge,
        );
        setStatusNote(res.message ?? `Dispatched probe event '${res.eventName ?? "skyultra.dev.probe"}' to view #${viewId}.`);
      } else {
        const res = await setSkyUltraModViewState(
          action === "focus" ? { viewId, focused: true } : { viewId, visible: action === "show" },
          bridge,
        );
        setStatusNote(res.message ?? `Updated view #${viewId} (${action}).`);
        await refreshSnapshot();
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClearBridgeLog = async (): Promise<void> => {
    if (busy) return;
    const modScope = bridgeModFilter === "all" ? undefined : bridgeModFilter;
    if (!native) {
      setSnapshot((prev) => ({
        ...prev,
        bridgeLog: modScope ? prev.bridgeLog.filter((e) => e.modId !== modScope) : [],
      }));
      setStatusNote(`Preview mode: cleared bridge ledger${modScope ? ` for ${modScope}` : ""}.`);
      return;
    }
    setBusy(true);
    try {
      const res = await clearSkyUltraBridgeLog(modScope, bridge);
      setStatusNote(
        `Cleared ${res.removed ?? 0} bridge entry/entries${modScope ? ` for ${modScope}` : ""} (${res.remaining ?? 0} remaining).`,
      );
      await refreshSnapshot();
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const playgroundParseResult = useMemo<{ ok: true; value: JsonValue } | { ok: false; error: string }>(() => {
    const trimmed = pgPayloadText.trim();
    if (!trimmed) return { ok: true, value: {} };
    try {
      return { ok: true, value: JSON.parse(trimmed) as JsonValue };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Invalid JSON payload." };
    }
  }, [pgPayloadText]);

  const handleExecutePlayground = async (
    overrideMethod?: string,
    overridePayloadText?: string,
  ): Promise<void> => {
    const method = (overrideMethod ?? pgMethod).trim();
    if (!method || pgBusy) return;
    let parsedValue: JsonValue;
    const rawText = (overridePayloadText ?? pgPayloadText).trim();
    if (!rawText) {
      parsedValue = {};
    } else if (overridePayloadText === undefined) {
      if (!playgroundParseResult.ok) return;
      parsedValue = playgroundParseResult.value;
    } else {
      try {
        parsedValue = JSON.parse(rawText) as JsonValue;
      } catch (err) {
        setPgOutput(`Error: ${err instanceof Error ? err.message : "Invalid JSON payload."}`);
        return;
      }
    }
    setPgBusy(true);
    const start = performance.now();
    try {
      const response = await bridge.request(method, parsedValue);
      const elapsed = performance.now() - start;
      const serialized = JSON.stringify(response, null, 2);
      setPgLatencyMs(elapsed);
      setPgOutput(serialized);
      setPgHistory((prev) => [
        {
          id: nextPgSeqRef.current++,
          time: new Date().toLocaleTimeString(),
          method,
          payloadText: rawText || "{}",
          ok: true,
          latencyMs: elapsed,
          bytes: serialized.length,
          responseText: serialized,
        },
        ...prev,
      ].slice(0, 15));
      setStatusNote(`Executed ${method} (${elapsed.toFixed(2)} ms).`);
    } catch (err) {
      const elapsed = performance.now() - start;
      const msg = `Error: ${err instanceof Error ? err.message : String(err)}`;
      setPgLatencyMs(elapsed);
      setPgOutput(msg);
      setPgHistory((prev) => [
        {
          id: nextPgSeqRef.current++,
          time: new Date().toLocaleTimeString(),
          method,
          payloadText: rawText || "{}",
          ok: false,
          latencyMs: elapsed,
          bytes: msg.length,
          responseText: msg,
        },
        ...prev,
      ].slice(0, 15));
    } finally {
      setPgBusy(false);
    }
  };

  const handleRecoverInputState = async (restoreCameraControls: boolean): Promise<void> => {
    if (recoveringInput) return;
    if (!native) {
      setSnapshot((prev) => ({
        ...prev,
        skyrimState: prev.skyrimState
          ? {
              ...prev.skyrimState,
              inputContextStack: ["Gameplay"],
              controls: { ...prev.skyrimState.controls, wheelZoom: true, povSwitch: true },
              playerControls: {
                ...prev.skyrimState.playerControls,
                setupHeldStatesForRelease: false,
                fovSlideMode: false,
                activateHeld: false,
                togglePovHeld: false,
                attackBlockHeld: false,
                suppressedMouseMask: 0,
              },
              inventory3d: {
                ...prev.skyrimState.inventory3d,
                startedZoom: false,
                zoomProgress: 0,
                hasLoadTask: false,
                loadedModelCount: 0,
                locked: false,
              },
            }
          : prev.skyrimState,
      }));
      setStatusNote(
        `Preview mode: verified & recovered gameplay input${restoreCameraControls ? " (+ WheelZoom / POVSwitch)" : ""}.`,
      );
      return;
    }
    setRecoveringInput(true);
    try {
      const res = await recoverSkyUltraInputState({ restoreCameraControls }, bridge);
      if (res.skyrimState) {
        setSnapshot((prev) => ({ ...prev, skyrimState: res.skyrimState }));
      }
      setStatusNote(
        res.actions.length > 0
          ? `${res.message ?? "Recovered input state."} [${res.actions.join("; ")}]`
          : (res.message ?? "Verified gameplay input state."),
      );
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setRecoveringInput(false);
    }
  };

  const handleCacheAction = async (
    action: "inspect" | "clear-item-thumbnails" | "clear-actor-portraits" | "invalidate-game-data",
  ): Promise<void> => {
    if (cacheBusy) return;
    if (!native) {
      const base = cacheSnapshot ?? snapshot.caches ?? {
        itemRamEntries: 24,
        actorRamEntries: 6,
        activePreviewStages: 0,
        pendingExports: 0,
        pendingWorkers: 0,
        diskScanned: true,
        itemDiskFiles: 24,
        itemDiskBytes: 312 * 1024,
        actorDiskFiles: 6,
        actorDiskBytes: 94 * 1024,
        memoryHits: 48,
        diskHits: 12,
        urlHits: 19,
        gpuCaptures: 4,
        avx2Active: true,
      };
      if (action === "clear-item-thumbnails") {
        itemThumbnailQueue(bridge).clear();
        setCacheSnapshot({ ...base, diskScanned: true, itemRamEntries: 0, itemDiskFiles: 0, itemDiskBytes: 0 });
        setStatusNote("Preview mode: cleared item thumbnail caches.");
      } else if (action === "clear-actor-portraits") {
        actorThumbnailQueue(bridge).clear();
        setCacheSnapshot({ ...base, diskScanned: true, actorRamEntries: 0, actorDiskFiles: 0, actorDiskBytes: 0 });
        setStatusNote("Preview mode: cleared actor portrait caches.");
      } else {
        setCacheSnapshot({ ...base, diskScanned: true });
        setStatusNote(action === "inspect" ? "Preview mode: scanned caches." : "Preview mode: refreshed shared game data.");
      }
      return;
    }
    setCacheBusy(true);
    try {
      const res = await manageSkyUltraCaches({ action, clearDisk: true }, bridge);
      setCacheSnapshot(res.caches);
      if (action === "clear-item-thumbnails") itemThumbnailQueue(bridge).clear();
      if (action === "clear-actor-portraits") actorThumbnailQueue(bridge).clear();
      setStatusNote(res.message ?? `Completed cache action '${action}'.`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setCacheBusy(false);
    }
  };

  const handleLoadLogTail = async (overrideLevel?: "all" | "warn" | "error", overrideQuery?: string): Promise<void> => {
    if (logBusy) return;
    const targetLevel = overrideLevel ?? logLevel;
    const targetQuery = overrideQuery ?? logQuery;
    if (!native) {
      const sampleLines = [
        "[2026-11-28 21:08:11.102] [info] SkyUltra initialized CEF + Ultralight overlay pipeline.",
        "[2026-11-28 21:08:14.420] [info] Loaded precompiled actor preview shaders from disk cache.",
        "[2026-11-28 21:08:19.805] [warning] Sample warning entry filtered in preview mode.",
      ].filter((line) => {
        const low = line.toLowerCase();
        if (targetLevel === "error") return low.includes("[error]");
        if (targetLevel === "warn") return low.includes("[warning]") || low.includes("[error]");
        return true;
      }).filter((line) => !targetQuery.trim() || line.toLowerCase().includes(targetQuery.trim().toLowerCase()));
      setLogTail({
        available: true,
        path: "My Games/Skyrim Special Edition/SKSE/SkyUltra.log",
        fileBytes: 42810,
        totalTailLines: sampleLines.length,
        lines: sampleLines,
      });
      return;
    }
    setLogBusy(true);
    try {
      const res = await readSkyUltraRuntimeLogTail({ maxLines: 140, level: targetLevel, query: targetQuery }, bridge);
      setLogTail(res);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setLogBusy(false);
    }
  };

  const handleInspectForm = async (overrideQuery?: string): Promise<void> => {
    const q = (overrideQuery ?? formQuery).trim();
    if (!q || formBusy) return;
    if (!native) {
      setFormResult({
        found: true,
        query: q,
        form: {
          formId: "0x00000014",
          formIdDec: 20,
          formType: "ActorCharacter",
          name: "Prisoner",
          editorId: "Player",
          sourcePlugin: "Skyrim.esm",
          lastOverridePlugin: "Skyrim.esm",
          isDynamic: false,
          isLight: false,
          value: 0,
          weight: 0,
          modelPath: "Actors\\Character\\Character Assets\\MaleBody.nif",
          keywords: ["ActorTypeNPC"],
          actor: { race: "Nord", level: 81, cell: "Whiterun", x: 1420.5, y: -840.2, z: 128.0 },
        },
      });
      return;
    }
    setFormBusy(true);
    try {
      const res = await inspectSkyUltraForm(q, bridge);
      setFormResult(res);
      if (!res.found) setStatusNote(res.message ?? `No form found for '${q}'.`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setFormBusy(false);
    }
  };

  const handleBenchmarkPlayground = async (): Promise<void> => {
    const method = pgMethod.trim();
    if (!method || pgBusy || !playgroundParseResult.ok) return;
    setPgBusy(true);
    setBenchmarkSummary(null);
    const payload = playgroundParseResult.value;
    const timings: number[] = [];
    let lastSerialized = "";
    try {
      for (let i = 0; i < 5; i += 1) {
        const t0 = performance.now();
        const response = await bridge.request(method, payload);
        const dt = performance.now() - t0;
        timings.push(dt);
        if (i === 4) lastSerialized = JSON.stringify(response, null, 2);
      }
      const sorted = [...timings].sort((a, b) => a - b);
      const minMs = sorted[0] ?? 0;
      const maxMs = sorted[sorted.length - 1] ?? 0;
      const avgMs = timings.reduce((sum, v) => sum + v, 0) / timings.length;
      const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? maxMs;
      setPgOutput(lastSerialized);
      setPgLatencyMs(avgMs);
      const summary = `5× Benchmark (${method}): min ${minMs.toFixed(2)} ms · avg ${avgMs.toFixed(2)} ms · p95 ${p95Ms.toFixed(2)} ms · max ${maxMs.toFixed(2)} ms · ${formatBytes(lastSerialized.length)}`;
      setBenchmarkSummary(summary);
      setStatusNote(summary);
    } catch (err) {
      setStatusNote(`Benchmark failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setPgBusy(false);
    }
  };

  const cssTokenHost = (): HTMLElement | null =>
    typeof document !== "undefined"
      ? document.querySelector<HTMLElement>(".atlas, [data-sky-palette], [data-theme]") ?? document.documentElement
      : null;

  const handleApplyTokenOverride = (): void => {
    const varName = tokenOverrideName.trim();
    const varVal = tokenOverrideValue.trim();
    if (!varName.startsWith("--sky-") || !varVal) return;
    const hostEl = cssTokenHost();
    if (hostEl) hostEl.style.setProperty(varName, varVal);
    setTokenOverrides((prev) => ({ ...prev, [varName]: varVal }));
    setTokenTick((t) => t + 1);
    setStatusNote(`Applied live CSS override ${varName}: ${varVal}`);
  };

  const handleResetTokenOverrides = (): void => {
    const hostEl = cssTokenHost();
    if (hostEl) {
      for (const varName of Object.keys(tokenOverrides)) {
        hostEl.style.removeProperty(varName);
      }
    }
    setTokenOverrides({});
    setTokenTick((t) => t + 1);
    setStatusNote("Reset all live CSS token overrides.");
  };

  const handleDispatchCustomEvent = async (): Promise<void> => {
    const eventName = dispatchEventName.trim();
    if (!eventName || busy) return;
    let payload: JsonValue = {};
    const trimmed = dispatchPayloadText.trim();
    if (trimmed) {
      try {
        payload = JSON.parse(trimmed) as JsonValue;
      } catch (err) {
        setStatusNote(`Custom event JSON error: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    if (!native) {
      setLiveEvents((prev) => [
        {
          id: nextEventSeqRef.current++,
          time: new Date().toLocaleTimeString(),
          eventName,
          bytes: JSON.stringify(payload).length,
          preview: JSON.stringify(payload),
        },
        ...prev,
      ].slice(0, 60));
      setStatusNote(`Preview mode: dispatched '${eventName}' to view #${dispatchViewId}.`);
      return;
    }
    setBusy(true);
    try {
      const res = await runSkyUltraViewProbe({ viewId: dispatchViewId, eventName, payload }, bridge);
      setStatusNote(res.message ?? `Dispatched '${res.eventName ?? eventName}' to view #${dispatchViewId}.`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const builtManifest = useMemo(
    () => ({
      schemaVersion: 1,
      id: mbId.trim() || "author.my_hud",
      name: mbName.trim() || "My SkyUltra Overlay",
      version: mbVersion.trim() || "1.0.0",
      entry: mbEntry.trim() || "Files/index.html",
      permissions: {
        storage: mbStorage,
        assetAccess: mbAssetAccess,
        networkHosts: [] as string[],
        pageRequests: mbRequests,
      },
    }),
    [mbId, mbName, mbVersion, mbEntry, mbStorage, mbAssetAccess, mbRequests],
  );
  const manifestValidation = useMemo(() => auditSkyUltraManifestObject(builtManifest), [builtManifest]);
  const scaffoldFiles = useMemo(
    () =>
      generateSkyUltraModScaffold({
        id: mbId,
        name: mbName,
        version: mbVersion,
        entry: mbEntry,
        template: scaffoldTemplate,
        pageRequests: mbRequests,
        storage: mbStorage,
        assetAccess: mbAssetAccess,
      }),
    [mbId, mbName, mbVersion, mbEntry, scaffoldTemplate, mbRequests, mbStorage, mbAssetAccess],
  );
  const activeScaffoldFile = useMemo(
    () => scaffoldFiles.find((f) => f.path === selectedScaffoldPath) ?? scaffoldFiles[0] ?? null,
    [scaffoldFiles, selectedScaffoldPath],
  );
  const filteredStorageEntries = useMemo(() => {
    const q = storageQuery.trim().toLowerCase();
    return q ? storageEntries.filter((e) => e.key.toLowerCase().includes(q) || e.value.toLowerCase().includes(q)) : storageEntries;
  }, [storageEntries, storageQuery]);
  const storageTotalBytes = useMemo(
    () => storageEntries.reduce((sum, item) => sum + item.bytes, 0),
    [storageEntries],
  );
  const activeStorageEntry = useMemo(
    () => storageEntries.find((item) => item.key === selectedStorageKey) ?? null,
    [storageEntries, selectedStorageKey],
  );
  const playgroundSnippet = useMemo(
    () =>
      generateSkyUltraBridgeCallSnippet(
        pgSnippetTarget,
        pgMethod.trim() || "game.getPlayerSnapshot",
        playgroundParseResult.ok ? playgroundParseResult.value : {},
      ),
    [pgSnippetTarget, pgMethod, playgroundParseResult],
  );
  const themeTokens = useMemo(() => {
    const tokenNames = [
      "--sky-bg",
      "--sky-surface",
      "--sky-raised",
      "--sky-border",
      "--sky-text",
      "--sky-muted",
      "--sky-accent",
      "--sky-accent-secondary",
      "--sky-gold",
      "--sky-success",
      "--sky-danger",
      "--sky-radius",
      "--sky-glass-blur",
      "--sky-font-display",
      "--sky-font-data",
    ] as const;
    const hostEl =
      typeof document !== "undefined"
        ? document.querySelector<HTMLElement>(".atlas, [data-sky-palette], [data-theme]") ?? document.documentElement
        : null;
    const styles = hostEl && typeof getComputedStyle === "function" ? getComputedStyle(hostEl) : null;
    return tokenNames.map((name) => ({
      name,
      value: styles?.getPropertyValue(name).trim() || "inherit",
    }));
  }, [tab, tokenTick]);
  const coexistenceFindings = useMemo(() => diagnoseCoexistenceAndLayering(snapshot), [snapshot]);
  const hotkeyConflicts = useMemo(() => detectSkyUltraHotkeyConflicts(snapshot.hotkeys), [snapshot.hotkeys]);
  const activeCacheStats = cacheSnapshot ?? snapshot.caches ?? null;
  const migrationAudit = useMemo(
    () => auditLegacyModSourceForSkyUltra(migrationSource, { modId: migrationModId, modName: "Ported SkyUltra Overlay" }),
    [migrationSource, migrationModId],
  );

  useEffect(() => {
    if (!doctorPickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (doctorPickerRef.current && !doctorPickerRef.current.contains(e.target as Node)) {
        setDoctorPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDoctorPickerOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [doctorPickerOpen]);

  const refreshSnapshot = useCallback(async (forceAudit = false) => {
    if (!native) {
      setSnapshot(createPreviewFixtureSnapshot(previewSampleState));
      return;
    }
    try {
      const next = await readSkyUltraDeveloperSnapshot(
        bridge,
        forceAudit ? { forceAudit: true } : undefined,
      );
      setSnapshot(next);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    }
  }, [bridge, native, previewSampleState]);

  useEffect(() => {
    void refreshSnapshot();
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void refreshSnapshot();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [autoRefresh, refreshSnapshot]);

  useEffect(() => {
    if (!inspectRequest?.modId) return;
    const targetId = inspectRequest.modId.trim().toLowerCase();
    if (!targetId) return;
    setTab("doctor");
    setSelectedDoctorModId(targetId);
    setDoctorSeverity("all");
    setStatusNote(`Inspecting mod package '${targetId}' in Broken Mod Doctor.`);
    void refreshSnapshot();
  }, [inspectRequest?.modId, inspectRequest?.nonce, refreshSnapshot]);

  useEffect(() => {
    if (eventStreamPaused || typeof bridge?.on !== "function") return;
    const unsubs = OBSERVED_BRIDGE_EVENTS.map((eventName) =>
      bridge.on(eventName, (payload) => {
        const serialized = typeof payload === "string" ? payload : JSON.stringify(payload ?? {});
        const clipped = serialized.length > 220 ? `${serialized.slice(0, 217)}...` : serialized;
        setLiveEvents((prev) => [
          {
            id: nextEventSeqRef.current++,
            time: new Date().toLocaleTimeString(),
            eventName,
            bytes: serialized.length,
            preview: clipped,
          },
          ...prev,
        ].slice(0, 60));
      }),
    );
    return () => {
      for (const off of unsubs) off();
    };
  }, [bridge, eventStreamPaused]);

  const methodBreakdown = useMemo(
    () => summarizeSkyUltraBridgeMethods(snapshot.bridgeLog),
    [snapshot.bridgeLog],
  );

  const filteredLiveEvents = useMemo(() => {
    const q = eventStreamFilter.trim().toLowerCase();
    if (!q) return liveEvents;
    return liveEvents.filter(
      (ev) => ev.eventName.toLowerCase().includes(q) || ev.preview.toLowerCase().includes(q),
    );
  }, [liveEvents, eventStreamFilter]);

  const totalVramBytes = useMemo(
    () => snapshot.views.reduce((sum, v) => sum + (v.surfaceBytes || 0), 0),
    [snapshot.views],
  );
  const errorModCount = useMemo(
    () => snapshot.mods.filter((m) => m.findings.some((f) => f.severity === "error")).length,
    [snapshot.mods],
  );
  const healthyModCount = useMemo(
    () => snapshot.mods.filter((m) => !m.findings.some((f) => f.severity === "error" || f.severity === "warning")).length,
    [snapshot.mods],
  );
  const faultOrWarnModCount = useMemo(
    () => snapshot.mods.filter((m) => m.findings.some((f) => f.severity === "error" || f.severity === "warning")).length,
    [snapshot.mods],
  );
  const activeViewModCount = useMemo(
    () => snapshot.mods.filter((m) => m.activeViewCount > 0).length,
    [snapshot.mods],
  );
  const deniedTotal = useMemo(
    () => snapshot.bridgeLog.filter((e) => e.status === "denied" || e.status === "error").length,
    [snapshot.bridgeLog],
  );
  const requestTotal = useMemo(
    () => snapshot.bridgeLog.filter((e) => e.kind === "request").length,
    [snapshot.bridgeLog],
  );
  const eventTotal = useMemo(
    () => snapshot.bridgeLog.filter((e) => e.kind === "event").length,
    [snapshot.bridgeLog],
  );
  const bridgeMods = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of snapshot.bridgeLog) {
      if (entry.modId) ids.add(entry.modId);
    }
    return Array.from(ids);
  }, [snapshot.bridgeLog]);

  const filteredViews = useMemo(() => {
    const q = viewQuery.trim().toLowerCase();
    return snapshot.views.filter((v) => {
      if (viewFilter === "panel" && v.layer !== "panel") return false;
      if (viewFilter === "hud" && v.layer !== "hud") return false;
      if (viewFilter === "visible" && !v.visible) return false;
      if (!q) return true;
      return (
        v.configId.toLowerCase().includes(q) ||
        v.modId.toLowerCase().includes(q) ||
        v.engine.toLowerCase().includes(q) ||
        v.initialUrl.toLowerCase().includes(q)
      );
    });
  }, [snapshot.views, viewFilter, viewQuery]);

  const filteredBridgeLog = useMemo(() => {
    const q = bridgeQuery.trim().toLowerCase();
    return snapshot.bridgeLog.filter((entry) => {
      if (bridgeFilter === "errors" && entry.status !== "denied" && entry.status !== "error") return false;
      if (bridgeFilter === "requests" && entry.kind !== "request") return false;
      if (bridgeFilter === "events" && entry.kind !== "event") return false;
      if (bridgeModFilter !== "all" && entry.modId !== bridgeModFilter) return false;
      if (!q) return true;
      return (
        entry.method.toLowerCase().includes(q) ||
        entry.modId.toLowerCase().includes(q) ||
        (entry.message ?? "").toLowerCase().includes(q)
      );
    });
  }, [snapshot.bridgeLog, bridgeFilter, bridgeModFilter, bridgeQuery]);

  const filteredMods = useMemo(() => {
    const q = modQuery.trim().toLowerCase();
    return snapshot.mods.filter((mod) => {
      const hasFaultOrWarn = mod.findings.some((f) => f.severity === "error" || f.severity === "warning");
      if (modFilter === "healthy" && hasFaultOrWarn) return false;
      if (modFilter === "faults" && !hasFaultOrWarn) return false;
      if (modFilter === "active" && mod.activeViewCount === 0) return false;
      if (!q) return true;
      return (
        mod.id.toLowerCase().includes(q) ||
        mod.name.toLowerCase().includes(q) ||
        mod.folderName.toLowerCase().includes(q) ||
        mod.pageRequests.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [snapshot.mods, modFilter, modQuery]);

  const doctorMod = useMemo(() => {
    const needle = selectedDoctorModId.trim().toLowerCase();
    return (
      snapshot.mods.find(
        (m) => m.id.toLowerCase() === needle || m.folderName.toLowerCase() === needle,
      ) ??
      snapshot.mods.find((m) => m.id === "samples.broken_mod") ??
      snapshot.mods[0] ??
      null
    );
  }, [snapshot.mods, selectedDoctorModId]);

  const filteredDoctorFindings = useMemo(() => {
    if (!doctorMod) return [];
    if (doctorSeverity === "all") return doctorMod.findings;
    return doctorMod.findings.filter((f) => f.severity === doctorSeverity);
  }, [doctorMod, doctorSeverity]);

  const handleRuntime = async (modId: string, action: SkyUltraModRuntimeAction): Promise<void> => {
    if (busy || !native) return;
    setBusy(true);
    try {
      const result = await manageSkyUltraModRuntime(modId, action, bridge);
      setStatusNote(result.message ?? (result.accepted ? 'Mod runtime updated.' : 'Mod runtime action declined.'));
      await refreshSnapshot();
    } catch (error) { setStatusNote(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  };
  const runtimeButtons = (modId: string, suspended = false): React.JSX.Element | null =>
    !modId || modId === 'skyultra.menu' ? null : <>
      <button type="button" className="char-stage-btn" disabled={busy || !native}
        title="Suspend unloads the mod's pages. Resume reloads fresh documents and retains native handles."
        onClick={() => void handleRuntime(modId, suspended ? 'resume' : 'suspend')}>
        <Icon name={suspended ? 'play' : 'pause'} size={13} /> {suspended ? 'Resume mod' : 'Suspend mod'}
      </button>
      <button type="button" className="char-stage-btn" disabled={busy || !native}
        title="Unload destroys every view and native handle for this mod. Resume re-enables future creation."
        onClick={() => void handleRuntime(modId, 'unload')}><Icon name="close" size={13} /> Unload mod</button>
    </>;

  const handleReloadMod = async (modId?: string, toggleWatcher?: boolean): Promise<void> => {
    if (busy) return;
    if (!native) {
      setStatusNote(
        toggleWatcher !== undefined
          ? `Preview mode: hot-reload watcher set to ${toggleWatcher ? "ENABLED" : "STANDBY"}.`
          : `Preview mode: simulated hot reload for '${modId ?? "all"}'.`,
      );
      return;
    }
    setBusy(true);
    try {
      const res = await reloadSkyUltraModViews(
        { modId, setHotReloadWatcher: toggleWatcher },
        bridge,
      );
      setStatusNote(
        res.message ??
          `Reloaded ${res.reloadedViewCount} view(s)${modId ? ` for ${modId}` : ""} · Hot-reload watcher ${res.hotReloadEnabled ? "ON" : "OFF"}.`,
      );
      await refreshSnapshot();
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDiagnosticSampleAction = async (action: "deploy-broken" | "repair-and-reload" | "remove"): Promise<void> => {
    if (busy) return;
    if (!native) {
      const nextState = action === "deploy-broken" ? "broken" : action === "repair-and-reload" ? "repaired" : "none";
      setPreviewSampleState(nextState);
      setSnapshot(createPreviewFixtureSnapshot(nextState));
      setSelectedDoctorModId(nextState === "none" ? "skyultra.menu" : "samples.broken_mod");
      setStatusNote(
        action === "deploy-broken"
          ? "Deployed broken sample mod 'samples.broken_mod': caught disallowed 'game.getInventory', missing 'assets/missing-emblem.svg', and missing 'ui.pageReady'!"
          : action === "repair-and-reload"
            ? "Patched manifest.json + restored missing SVG asset + hot-reloaded 'samples.broken_mod' — 0 errors remaining!"
            : "Removed diagnostic sample mod.",
      );
      return;
    }
    setBusy(true);
    try {
      const res = await manageSkyUltraDiagnosticSample(action, bridge);
      setStatusNote(res.message ?? `Completed '${action}' for ${res.modId}.`);
      if (action !== "remove") {
        setSelectedDoctorModId("samples.broken_mod");
      }
      window.setTimeout(() => void refreshSnapshot(), 220);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const bridgeProfiler = useMemo(() => {
    const entries = snapshot.bridgeLog;
    if (!entries.length) {
      return { avgMs: 0, p95Ms: 0, maxMs: 0, slowestMethod: "—", errorRatePct: 0 };
    }
    const durations = entries.map((e) => (Number.isFinite(e.durationMs) ? e.durationMs : 0)).sort((a, b) => a - b);
    const totalMs = durations.reduce((acc, v) => acc + v, 0);
    const p95Index = Math.min(durations.length - 1, Math.floor(durations.length * 0.95));
    const maxEntry = [...entries].sort((a, b) => b.durationMs - a.durationMs)[0];
    const errs = entries.filter((e) => e.status === "denied" || e.status === "error").length;
    return {
      avgMs: totalMs / durations.length,
      p95Ms: durations[p95Index] ?? 0,
      maxMs: maxEntry?.durationMs ?? 0,
      slowestMethod: maxEntry?.method ?? "—",
      errorRatePct: (errs / entries.length) * 100,
    };
  }, [snapshot.bridgeLog]);

  const handleExportDiagnosticBundle = (): void => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      nativeMode: native,
      hostMetrics: {
        processWorkingSetBytes: snapshot.processWorkingSetBytes,
        hostGpuMs: snapshot.hostGpuMs,
        compositorGpuMs: snapshot.compositorGpuMs,
        callbackCpuMs: snapshot.callbackCpuMs,
        hotReloadEnabled: snapshot.hotReloadEnabled,
        hotReloadTotalCount: snapshot.hotReloadTotalCount,
      },
      views: snapshot.views.map((v) => ({
        modId: v.modId,
        configId: v.configId,
        engine: v.engine,
        layer: v.layer,
        visible: v.visible,
        dimensions: `${v.width}x${v.height}`,
        surfaceBytes: v.surfaceBytes,
      })),
      mods: snapshot.mods.map((m) => ({
        id: m.id,
        name: m.name,
        version: m.version,
        findingCount: m.findings.length,
        findings: m.findings,
      })),
      bridgeProfiler,
      methodBreakdown: methodBreakdown.slice(0, 30),
      skyrimState: snapshot.skyrimState ?? null,
      recentErrors: snapshot.bridgeLog.filter((e) => e.status === "denied" || e.status === "error").slice(0, 25),
    };
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      setStatusNote(
        `Exported diagnostic support bundle (${snapshot.views.length} views, ${snapshot.mods.length} mods, ${snapshot.bridgeLog.length} calls) to clipboard.`,
      );
    }
  };

  return (
    <div className="page dev-studio-page">
      <div className="page-lead page-lead--compact">
        <div>
          <span className="eyebrow">MODULE 08 · NATIVE HOST INSPECTOR, BRIDGE TELEMETRY & HOT RELOAD</span>
          <h1>
            Developer Studio<span className="title-period">.</span>
          </h1>
          <p>
            Inspect live Ultralight and CEF surfaces, monitor bridge requests and permission denials in real time, audit
            mod manifests and assets, track per-mod memory and GPU budgets, and hot-reload broken mods inside Skyrim.
          </p>
        </div>
        <div className="hud-studio-header-actions">
          <button
            type="button"
            className={"char-stage-btn" + (autoRefresh ? " char-stage-btn--active" : "")}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            {autoRefresh ? "Live 1.5s Poll: ON" : "Live Poll: PAUSED"}
          </button>
          <button type="button" className="char-stage-btn" onClick={() => void refreshSnapshot()}>
            <Icon name="rotate" size={13} /> Refresh Now
          </button>
          <button
            type="button"
            className="char-stage-btn"
            disabled={Boolean(snapshot.auditPending)}
            onClick={() => void refreshSnapshot(true)}
          >
            <Icon name="archive" size={13} /> {snapshot.auditPending ? "Auditing packages…" : "Re-audit Packages"}
          </button>
          <button
            type="button"
            className={"char-stage-btn" + (snapshot.hotReloadEnabled ? " char-stage-btn--primary" : "")}
            disabled={busy}
            onClick={() => void handleReloadMod(undefined, !snapshot.hotReloadEnabled)}
          >
            Watcher: {snapshot.hotReloadEnabled ? "ACTIVE" : "OFF"}
          </button>
          <button type="button" className="char-stage-btn" onClick={handleExportDiagnosticBundle}>
            <Icon name="download" size={13} /> Export Diagnostic Bundle
          </button>
        </div>
      </div>

      <div className="settings-overview-strip dev-kpi-strip">
        <div className="settings-kpi-pill">
          <small>ACTIVE BROWSER VIEWS</small>
          <strong>{snapshot.views.length} Surfaces</strong>
          <span>{formatBytes(totalVramBytes)} Est. Surface VRAM</span>
        </div>
        <div className="settings-kpi-pill">
          <small>MOD PACKAGES IN DATA/SKYULTRA</small>
          <strong>{snapshot.mods.length} Mods</strong>
          <span>{errorModCount > 0 ? `${errorModCount} mod(s) with errors` : "All manifests healthy"}</span>
        </div>
        <div className="settings-kpi-pill">
          <small>PROCESS RAM & GPU COMPOSITOR</small>
          <strong>{formatBytes(snapshot.processWorkingSetBytes)}</strong>
          <span>
            Host {snapshot.hostGpuMs.toFixed(2)} ms · Comp {snapshot.compositorGpuMs.toFixed(2)} ms · CPU{" "}
            {snapshot.callbackCpuMs.toFixed(2)} ms
          </span>
        </div>
        <div className="settings-kpi-pill">
          <small>BRIDGE TRAFFIC & HOT RELOAD</small>
          <strong>{snapshot.bridgeLog.length} Entries</strong>
          <span>
            {deniedTotal} errors/denials · {snapshot.hotReloadTotalCount} hot reloads
          </span>
        </div>
      </div>

      <div className="char-tab-rail dev-tab-rail" role="tablist" aria-label="Developer Studio sections">
        {(
          [
            { id: "views", label: "Views & Layers", sub: `${snapshot.views.length} Live Surfaces`, icon: "widgets" },
            { id: "bridge", label: "Bridge & Errors", sub: `${deniedTotal} Denials / ${snapshot.bridgeLog.length} Calls`, icon: "performance" },
            { id: "mods", label: "Per-Mod Diagnostics", sub: `${snapshot.mods.length} Packages & Hot Reload`, icon: "inventory" },
            { id: "doctor", label: "Broken Mod Doctor", sub: "Live In-Game Fault Diagnosis", icon: "shield" },
            { id: "workbench", label: "Modder Workbench", sub: "Playground, Manifest & CSS Tokens", icon: "components" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={"char-tab-card" + (tab === item.id ? " is-active" : "")}
            onClick={() => setTab(item.id)}
          >
            <span className="char-tab-card__icon">
              <Icon name={item.icon} size={17} />
            </span>
            <span className="char-tab-card__text">
              <strong>{item.label}</strong>
              <small>{item.sub}</small>
            </span>
          </button>
        ))}
      </div>

      {statusNote && <p className="char-loadout-status-banner">{statusNote}</p>}

      {tab === "views" && (
        <section className="surface dev-section">
          <SectionTitle eyebrow="NATIVE VIEW MANAGER & INPUT SCOPES" title="Active Browser Surfaces">
            <span className="quiet-pill">{snapshot.activeSubscriptionCount} ACTIVE SUBSCRIPTION(S)</span>
          </SectionTitle>

          <div className="dev-filter-toolbar">
            <div className="dev-filter-group" role="group" aria-label="Filter views by layer and visibility">
              {(
                [
                  { id: "all", label: "All Surfaces", count: snapshot.views.length },
                  { id: "panel", label: "Panel Layer", count: snapshot.views.filter((v) => v.layer === "panel").length },
                  { id: "hud", label: "HUD Layer", count: snapshot.views.filter((v) => v.layer === "hud").length },
                  { id: "visible", label: "Visible Only", count: snapshot.views.filter((v) => v.visible).length },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={"dev-filter-pill" + (viewFilter === f.id ? " is-active" : "")}
                  onClick={() => setViewFilter(f.id)}
                >
                  <span>{f.label}</span>
                  <b className="dev-filter-pill__count">{f.count}</b>
                </button>
              ))}
            </div>
            <label className="page-search dev-search-box">
              <Icon name="search" size={15} />
              <input
                aria-label="Filter browser surfaces"
                placeholder="Search by configId, modId, engine, or URL…"
                value={viewQuery}
                onChange={(e) => setViewQuery(e.currentTarget.value)}
              />
              {viewQuery && (
                <button type="button" className="dev-search-clear" onClick={() => setViewQuery("")}>
                  Clear
                </button>
              )}
            </label>
          </div>

          {filteredViews.length === 0 ? (
            <Empty
              title="No matching browser surfaces"
              detail={
                snapshot.views.length === 0
                  ? "Views appear here as SkyUltra or installed mods create HUDs and panels."
                  : "Adjust your layer filter or search query to display active browser surfaces."
              }
              icon="widgets"
            />
          ) : (
            <div className="dev-views-list">
              {filteredViews.map((view) => (
                <article key={`${view.handle}-${view.viewId}`} className="dev-card">
                  <div className="dev-card__head">
                    <div>
                      <div className="dev-badges">
                        <span className="char-preset-pill char-preset-pill--active">
                          {view.layer.toUpperCase()} LAYER
                        </span>
                        <span className="char-preset-pill">{view.engine.toUpperCase()}</span>
                        <span className={"char-preset-pill " + (view.visible ? "is-success-pill" : "")}>
                          {view.visible ? "VISIBLE" : "HIDDEN"}
                        </span>
                        {view.clickThrough && <span className="char-preset-pill">CLICK-THROUGH</span>}
                        {view.modal && <span className="char-preset-pill">MODAL INPUT</span>}
                      </div>
                      <h3>
                        {view.configId || `View #${view.handle}`} <small>({view.modId})</small>
                      </h3>
                      <code className="dev-url">{view.initialUrl}</code>
                    </div>
                    <div className="dev-card__actions">
                      <button
                        type="button"
                        className="char-stage-btn"
                        disabled={busy || (view.modId === "skyultra.menu" && view.visible)}
                        title={
                          view.modId === "skyultra.menu" && view.visible
                            ? "Keep the active SkyUltra Menu visible while inspecting."
                            : view.visible
                              ? "Hide this surface without unloading it"
                              : "Show this surface"
                        }
                        onClick={() => void handleViewStateAction(view.viewId, view.visible ? "hide" : "show")}
                      >
                        <Icon name={view.visible ? "pause" : "play"} size={13} />{" "}
                        {view.visible ? "Hide View" : "Show View"}
                      </button>
                      <button
                        type="button"
                        className="char-stage-btn"
                        disabled={busy}
                        title="Grant native focus to this view"
                        onClick={() => void handleViewStateAction(view.viewId, "focus")}
                      >
                        <Icon name="target" size={13} /> Focus
                      </button>
                      <button
                        type="button"
                        className="char-stage-btn"
                        disabled={busy}
                        title="Emit a diagnostic 'skyultra.dev.probe' event into this view"
                        onClick={() => void handleViewStateAction(view.viewId, "probe")}
                      >
                        <Icon name="bell" size={13} /> Probe
                      </button>
                      <button
                        type="button"
                        className={"char-stage-btn" + (inspectedViewId === view.viewId ? " char-stage-btn--active" : "")}
                        onClick={() => void handleToggleInspector(view.viewId)}
                      >
                        <Icon name="search" size={13} />{" "}
                        {inspectedViewId === view.viewId ? "Close DOM Inspector" : "Open DOM Inspector"}
                      </button>
                      <button
                        type="button"
                        className="char-stage-btn char-stage-btn--primary"
                        disabled={busy}
                        onClick={() => void handleReloadMod(view.modId)}
                      >
                        <Icon name="rotate" size={13} /> Reload View
                      </button>
                      {runtimeButtons(view.modId, view.suspended)}
                    </div>
                  </div>
                  <div className="dev-metrics-row">
                    <span>
                      <small>DIMENSIONS</small>
                      <strong>
                        {view.width} × {view.height}
                      </strong>
                    </span>
                    <span>
                      <small>EST. SURFACE VRAM</small>
                      <strong>{formatBytes(view.surfaceBytes)}</strong>
                    </span>
                    <span>
                      <small>FPS CAP</small>
                      <strong>{view.fpsLimit > 0 ? `${view.fpsLimit} FPS` : view.engine === "cef" ? "DISPLAY / MAX 120" : "ENGINE DEFAULT"}</strong>
                    </span>
                    <span>
                      <small>INPUT SCOPE DEPTH</small>
                      <strong>{view.inputScopeDepth}</strong>
                    </span>
                    <span>
                      <small>IN-FLIGHT REQUESTS</small>
                      <strong>{view.pendingRequests}</strong>
                    </span>
                    <span>
                      <small>ALLOWED METHODS</small>
                      <strong>{view.allowedMethods.length}</strong>
                    </span>
                    {view.recovery && view.engine === 'cef' && <span title={view.recovery.lastFailure || 'No renderer failure recorded.'}>
                      <small>RECOVERY / CONTEXT LOSS</small>
                      <strong>{view.suspended ? 'SUSPENDED' : view.recovery.recoveryBlocked ? 'STOPPED' : view.recovery.recovering ? 'RECOVERING' : 'IDLE'} · {view.recovery.rendererCrashes} / {view.recovery.contextLosses}</strong>
                    </span>}
                    {view.recovery && view.engine === 'cef' && <span title="CEF crash capture requires its optional external configuration.">
                      <small>CRASH REPORTER / STALLED BATCHES</small><strong>{view.recovery.crashReportsEnabled ? 'ENABLED' : 'NOT CONFIGURED'} · {view.recovery.stalledBatches}</strong>
                    </span>}
                    {view.resources && <span title="Estimated primary RGBA surface reservation; excludes browser-internal GPU allocations.">
                      <small>MOD RESOURCE BUDGET</small><strong>{view.resources.views}/{view.resources.maxViews} views · {formatBytes(view.resources.reservedSurfaceBytes)}</strong>
                    </span>}
                    {view.eventQueue && <span title={`${view.eventQueue.controlPending} host controls; ${view.eventQueue.inFlight} in flight; ${view.eventQueue.rejected} rejected; oldest queued ${view.eventQueue.oldestMs.toFixed(1)} ms; longest batch ${view.eventQueue.maxDispatchMs.toFixed(1)} ms`}>
                      <small>PENDING EVENTS</small>
                      <strong>{view.eventQueue.pending} / {view.eventQueue.capacity}</strong>
                    </span>}
                    {view.responseQueue && <span title={`${view.responseQueue.pending} pending replies; ${view.responseQueue.rejected} rejected replies`}>
                      <small>BRIDGE BUFFER</small>
                      <strong>{formatBytes((view.eventQueue?.bytes ?? 0) + view.responseQueue.bytes)}</strong>
                    </span>}
                  </div>

                  {inspectedViewId === view.viewId && (() => {
                    const visibleNodes = domNodes.filter((n) => {
                      const q = domQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        n.tag.toLowerCase().includes(q) ||
                        n.domId.toLowerCase().includes(q) ||
                        n.classes.toLowerCase().includes(q) ||
                        n.textPreview.toLowerCase().includes(q)
                      );
                    });
                    const selectedNode =
                      domNodes.find((n) => n.id === selectedDomNodeId) ?? visibleNodes[0] ?? null;

                    return (
                      <div className="dev-dom-inspector">
                        <div className="dev-dom-inspector__head">
                          <div>
                            <span className="eyebrow">
                              EMBEDDED {view.engine.toUpperCase()} DOM, COMPUTED CSS &amp; REPL INSPECTOR
                            </span>
                            <h4>
                              Inspecting {view.configId} ({domNodes.length} Live Nodes)
                            </h4>
                          </div>
                          <div className="dev-card__actions">
                            <input
                              type="text"
                              className="dev-dom-search"
                              placeholder="Filter DOM nodes by tag, #id, or .class…"
                              value={domQuery}
                              onChange={(e) => setDomQuery(e.currentTarget.value)}
                            />
                            <button
                              type="button"
                              className="char-stage-btn"
                              onClick={() => setDomNodes(captureLiveDomInspectorTree(document.body, 72))}
                            >
                              Rescan DOM
                            </button>
                          </div>
                        </div>

                        <div className="dev-dom-inspector__grid">
                          <div className="dev-dom-tree" role="tree" aria-label="Live DOM Tree">
                            {visibleNodes.map((node) => (
                              <button
                                key={node.id}
                                type="button"
                                className={
                                  "dev-dom-tree__row" + (selectedNode?.id === node.id ? " is-selected" : "")
                                }
                                style={{ paddingLeft: `${Math.min(48, 10 + node.depth * 12)}px` }}
                                onClick={() => setSelectedDomNodeId(node.id)}
                              >
                                <code>
                                  &lt;{node.tag}
                                  {node.domId ? `#${node.domId}` : ""}
                                  {node.classes ? `.${node.classes}` : ""}&gt;
                                </code>
                                <small>
                                  {node.rect.width}×{node.rect.height}
                                </small>
                              </button>
                            ))}
                          </div>

                          <div className="dev-dom-details">
                            {selectedNode && (
                              <div className="dev-dom-computed">
                                <span className="eyebrow">COMPUTED STYLES &amp; BOUNDING BOX</span>
                                <div className="dev-metrics-row" style={{ marginTop: "6px" }}>
                                  <span>
                                    <small>SELECTOR</small>
                                    <strong>
                                      {selectedNode.tag}
                                      {selectedNode.domId ? `#${selectedNode.domId}` : ""}
                                    </strong>
                                  </span>
                                  <span>
                                    <small>BOUNDS</small>
                                    <strong>
                                      {selectedNode.rect.width}×{selectedNode.rect.height} @ ({selectedNode.rect.x},{" "}
                                      {selectedNode.rect.y})
                                    </strong>
                                  </span>
                                  <span>
                                    <small>DISPLAY / POS</small>
                                    <strong>
                                      {selectedNode.computed.display} · {selectedNode.computed.position}
                                    </strong>
                                  </span>
                                  <span>
                                    <small>COLOR</small>
                                    <strong>{selectedNode.computed.color}</strong>
                                  </span>
                                  <span>
                                    <small>FONT</small>
                                    <strong>{selectedNode.computed.font}</strong>
                                  </span>
                                  <span>
                                    <small>CHILDREN</small>
                                    <strong>{selectedNode.childCount}</strong>
                                  </span>
                                </div>
                              </div>
                            )}

                            <div className="dev-dom-repl">
                              <span className="eyebrow">LIVE JAVASCRIPT CONSOLE REPL</span>
                              <div className="dev-dom-repl__bar">
                                <input
                                  type="text"
                                  value={replExpr}
                                  onChange={(e) => setReplExpr(e.currentTarget.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleRunRepl();
                                    }
                                  }}
                                  placeholder="Evaluate JS expression (e.g. window.prismaUI, window.magelight.version)…"
                                />
                                <button type="button" className="char-stage-btn char-stage-btn--primary" onClick={handleRunRepl}>
                                  Run Expression
                                </button>
                              </div>
                              <pre className="dev-dom-repl__output">{replOutput}</pre>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </article>
              ))}
            </div>
          )}

          <SkyFrame
            eyebrow="ON-DEMAND SKYRIM UI STACK, CAMERA, CONTROLMAP & PLAYERCONTROLS INSPECTOR"
            title="Live Skyrim Input & Camera Diagnostics"
            style={{ marginTop: "16px" }}
            actions={
              <div className="dev-card__actions">
                <button
                  type="button"
                  className="char-stage-btn"
                  disabled={recoveringInput}
                  onClick={() => void handleRecoverInputState(false)}
                >
                  <Icon name="shield" size={13} /> {recoveringInput ? "Checking…" : "Recover Input State"}
                </button>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={recoveringInput}
                  title="Cleans stuck held states, stale menu contexts, Inventory3D zoom locks, and re-enables WheelZoom + POVSwitch if disabled."
                  onClick={() => void handleRecoverInputState(true)}
                >
                  <Icon name="rotate" size={13} /> Recover + Restore Wheel/POV
                </button>
              </div>
            }
          >
            {snapshot.skyrimState ? (
              <div className="dev-skyrim-grid">
                <div className="dev-metrics-row">
                  <span>
                    <small>CAMERA STATE &amp; FOV</small>
                    <strong>
                      {snapshot.skyrimState.camera.state} · {snapshot.skyrimState.camera.worldFov.toFixed(0)}° /{" "}
                      {snapshot.skyrimState.camera.firstPersonFov.toFixed(0)}°
                    </strong>
                  </span>
                  <span>
                    <small>ACTIVE SKYULTRA OVERLAY MODE</small>
                    <strong>
                      {snapshot.skyrimState.activeReplacement.toUpperCase()} ·{" "}
                      {snapshot.skyrimState.worldPausedBySkyUltra ? "WORLD PAUSED" : "LIVE WORLD"}
                    </strong>
                  </span>
                  <span
                    title="enableUserInput=ready is Skyrim's normal idle default. Only startedZoom / zoomProgress / loadedModels / loadTask indicate an active or stuck 3D preview lock."
                  >
                    <small>INVENTORY 3D PREVIEW</small>
                    {(() => {
                      const inv3d = snapshot.skyrimState.inventory3d;
                      const inv3dLocked = Boolean(
                        inv3d.locked ??
                          (inv3d.startedZoom ||
                            (inv3d.zoomProgress ?? 0) > 0.01 ||
                            inv3d.loadedModelCount > 0 ||
                            inv3d.hasLoadTask),
                      );
                      return (
                        <strong className={inv3dLocked ? "text-danger" : ""}>
                          {inv3dLocked ? "LOCKED" : "IDLE"} · zoom={String(inv3d.startedZoom)} · models=
                          {inv3d.loadedModelCount} · input={inv3d.enableUserInput ? "ready" : "off"}
                        </strong>
                      );
                    })()}
                  </span>
                  <span>
                    <small>SUPPRESSED MOUSE MASK</small>
                    <strong>0x{snapshot.skyrimState.playerControls.suppressedMouseMask.toString(16)}</strong>
                  </span>
                </div>

                <div className="dev-skyrim-subsection">
                  <small className="dev-subfilter-label">CONTROLMAP ENABLED FLAGS</small>
                  <div className="dev-chip-row">
                    {(
                      [
                        ["wheelZoom", snapshot.skyrimState.controls.wheelZoom],
                        ["povSwitch", snapshot.skyrimState.controls.povSwitch],
                        ["movement", snapshot.skyrimState.controls.movement],
                        ["looking", snapshot.skyrimState.controls.looking],
                        ["activate", snapshot.skyrimState.controls.activate],
                        ["fighting", snapshot.skyrimState.controls.fighting],
                        ["menu", snapshot.skyrimState.controls.menu],
                      ] as const
                    ).map(([label, enabled]) => (
                      <span key={label} className={"dev-flag-pill " + (enabled ? "is-ok" : "is-bad")}>
                        {label}: {enabled ? "ON" : "OFF"}
                      </span>
                    ))}
                    <span
                      className={
                        "dev-flag-pill " + (snapshot.skyrimState.controls.ignoreKeyboardMouse ? "is-warn" : "is-ok")
                      }
                    >
                      ignoreKBM: {snapshot.skyrimState.controls.ignoreKeyboardMouse ? "YES" : "NO"}
                    </span>
                    <span className="dev-flag-pill">textEntry: {snapshot.skyrimState.controls.textEntryCount}</span>
                  </div>
                </div>

                <div className="dev-skyrim-subsection">
                  <small className="dev-subfilter-label">PLAYERCONTROLS HELD &amp; POV FLAGS</small>
                  <div className="dev-chip-row">
                    {(
                      [
                        ["setupHeldRelease", snapshot.skyrimState.playerControls.setupHeldStatesForRelease],
                        ["fovSlideMode", snapshot.skyrimState.playerControls.fovSlideMode],
                        ["blockInput", snapshot.skyrimState.playerControls.blockPlayerInput],
                        ["activateHeld", snapshot.skyrimState.playerControls.activateHeld],
                        ["togglePovHeld", snapshot.skyrimState.playerControls.togglePovHeld],
                        ["attackBlockHeld", snapshot.skyrimState.playerControls.attackBlockHeld],
                      ] as const
                    ).map(([label, active]) => (
                      <span key={label} className={"dev-flag-pill " + (active ? "is-warn" : "is-ok")}>
                        {label}: {active ? "ACTIVE" : "CLEAR"}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="dev-skyrim-subsection">
                  <small className="dev-subfilter-label">
                    CONTROLMAP CONTEXT STACK ({snapshot.skyrimState.inputContextStack.length})
                  </small>
                  <div className="dev-chip-row">
                    {snapshot.skyrimState.inputContextStack.length > 0 ? (
                      snapshot.skyrimState.inputContextStack.map((ctx, idx) => (
                        <code key={`${ctx}-${idx}`} className="dev-perm-chip">
                          {idx + 1}. {ctx}
                        </code>
                      ))
                    ) : (
                      <span className="dev-muted-inline">Empty context stack</span>
                    )}
                  </div>
                </div>

                <div className="dev-skyrim-subsection">
                  <small className="dev-subfilter-label">
                    OPEN SKYRIM IMENU STACK ({snapshot.skyrimState.openMenus.length})
                  </small>
                  <div className="dev-chip-row">
                    {snapshot.skyrimState.openMenus.map((m, idx) => (
                      <span key={`${m.name}-${idx}`} className="dev-flag-pill">
                        <strong>{m.name}</strong>
                        <small>
                          d={m.depth}
                          {m.pausesGame ? " · PAUSE" : ""}
                          {m.modal ? " · MODAL" : ""}
                          {m.usesCursor ? " · CURSOR" : ""}
                          {m.inventoryItemMenu ? " · ITEM" : ""}
                        </small>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="dev-muted-inline">
                Click Refresh Now to capture Skyrim&apos;s live ControlMap, PlayerControls, Camera &amp; UI menu stack.
              </p>
            )}
          </SkyFrame>

          <SkyFrame
            eyebrow="IN-MEMORY & DISK PREVIEW CACHE INVENTORY · AVX2 & SHARED GAME DATA"
            title="Native Thumbnail, Portrait & Data Cache Manager"
            style={{ marginTop: "16px" }}
            actions={
              <div className="dev-card__actions">
                <button
                  type="button"
                  className="char-stage-btn"
                  disabled={cacheBusy}
                  onClick={() => void handleCacheAction("inspect")}
                >
                  <Icon name="search" size={13} /> Scan Disk Cache
                </button>
                <button
                  type="button"
                  className="char-stage-btn"
                  disabled={cacheBusy}
                  onClick={() => void handleCacheAction("invalidate-game-data")}
                >
                  <Icon name="rotate" size={13} /> Refresh Game Data
                </button>
              </div>
            }
          >
            {activeCacheStats ? (
              <>
                <div className="dev-metrics-row">
                  <span>
                    <small>ITEM THUMBNAIL RAM / DISK</small>
                    <strong>
                      {activeCacheStats.itemRamEntries} RAM ·{" "}
                      {activeCacheStats.diskScanned
                        ? `${activeCacheStats.itemDiskFiles} PNGs (${formatBytes(activeCacheStats.itemDiskBytes)})`
                        : "Click Scan Disk"}
                    </strong>
                  </span>
                  <span>
                    <small>ACTOR PORTRAIT RAM / DISK</small>
                    <strong>
                      {activeCacheStats.actorRamEntries} RAM ·{" "}
                      {activeCacheStats.diskScanned
                        ? `${activeCacheStats.actorDiskFiles} PNGs (${formatBytes(activeCacheStats.actorDiskBytes)})`
                        : "Click Scan Disk"}
                    </strong>
                  </span>
                  <span>
                    <small>CACHE HITS (MEM / FILE URL / DISK / GPU)</small>
                    <strong>
                      {activeCacheStats.memoryHits} / {activeCacheStats.urlHits} / {activeCacheStats.diskHits} /{" "}
                      {activeCacheStats.gpuCaptures}
                    </strong>
                  </span>
                  <span>
                    <small>PREVIEW STAGES / QUEUE / AVX2</small>
                    <strong>
                      {activeCacheStats.activePreviewStages} stage(s) · {activeCacheStats.pendingExports} GPU ·{" "}
                      {activeCacheStats.pendingWorkers} I/O · {activeCacheStats.avx2Active ? "AVX2 ON" : "Scalar"}
                    </strong>
                  </span>
                </div>
                <div className="dev-cache-actions">
                  <button
                    type="button"
                    className="char-stage-btn char-stage-btn--primary"
                    disabled={cacheBusy}
                    onClick={() => void handleCacheAction("clear-item-thumbnails")}
                  >
                    <Icon name="rotate" size={13} /> Rebuild Item Thumbnails
                  </button>
                  <button
                    type="button"
                    className="char-stage-btn"
                    disabled={cacheBusy}
                    onClick={() => void handleCacheAction("clear-actor-portraits")}
                  >
                    <Icon name="rotate" size={13} /> Rebuild Actor Portraits
                  </button>
                </div>
              </>
            ) : (
              <p className="dev-muted-inline">Cache statistics will appear on the next snapshot refresh.</p>
            )}
          </SkyFrame>

          <SkyFrame
            eyebrow="GAME-DATA SUBSCRIPTIONS & GLOBAL / PER-MOD HOTKEYS"
            title={`Active Subscriptions (${snapshot.subscriptions?.length ?? snapshot.activeSubscriptionCount}) & Hotkey Registry`}
            style={{ marginTop: "16px" }}
            actions={
              <span className={"dev-status-pill " + (hotkeyConflicts.length > 0 ? "is-error" : "is-ok")}>
                {hotkeyConflicts.length > 0 ? `${hotkeyConflicts.length} HOTKEY CONFLICT(S)` : "NO HOTKEY CONFLICTS"}
              </span>
            }
          >
            <div className="dev-sub-hotkey-grid">
              <div>
                <small className="dev-subfilter-label">SUBSCRIBED MOD VIEWS ({snapshot.subscriptions?.length ?? 0})</small>
                {snapshot.subscriptions && snapshot.subscriptions.length > 0 ? (
                  <div className="dev-method-table" style={{ marginTop: "6px" }}>
                    {snapshot.subscriptions.map((sub) => (
                      <div key={`${sub.handle}-${sub.viewId}`} className="dev-history-item">
                        <span className="dev-status-pill is-ok">{sub.scope.toUpperCase()}</span>
                        <code>{sub.modId || `view:${sub.viewId}`}</code>
                        <small>
                          {sub.intervalMs} ms · seq #{sub.lastSequence} · {sub.topics.join(", ")}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="dev-muted-inline" style={{ marginTop: "6px" }}>
                    No active game.subscribe channels reported.
                  </p>
                )}
              </div>

              <div>
                <small className="dev-subfilter-label">HOTKEY BINDINGS &amp; COLLISION CHECK</small>
                {snapshot.hotkeys ? (
                  <div className="dev-history-list" style={{ marginTop: "6px" }}>
                    <div className="dev-history-item">
                      <strong>SkyUltra Main Menu</strong>
                      <code>
                        {[
                          snapshot.hotkeys.menu.keyboard.join("+"),
                          snapshot.hotkeys.menu.gamepad.join("+"),
                          snapshot.hotkeys.menu.vr.join("+"),
                        ]
                          .filter(Boolean)
                          .join(" | ") || "Unbound"}
                      </code>
                    </div>
                    <div className="dev-history-item">
                      <strong>Virtual Keyboard</strong>
                      <code>
                        {[
                          snapshot.hotkeys.virtualKeyboard.keyboard.join("+"),
                          snapshot.hotkeys.virtualKeyboard.gamepad.join("+"),
                          snapshot.hotkeys.virtualKeyboard.vr.join("+"),
                        ]
                          .filter(Boolean)
                          .join(" | ") || "Unbound"}
                      </code>
                    </div>
                    {snapshot.hotkeys.mods.map((modHk) => (
                      <div key={modHk.modId} className="dev-history-item">
                        <code>{modHk.modId}</code>
                        <small>
                          {[modHk.keyboard.join("+"), modHk.gamepad.join("+"), modHk.vr.join("+")]
                            .filter(Boolean)
                            .join(" | ") || "Unbound"}
                        </small>
                      </div>
                    ))}
                    {hotkeyConflicts.map((conflict) => (
                      <div key={`${conflict.device}-${conflict.chord}`} className="dev-finding-card is-error">
                        <div className="dev-finding-card__top">
                          <span className="dev-status-pill is-error">CONFLICT</span>
                          <code>
                            {conflict.device}: {conflict.chord}
                          </code>
                          <strong>{conflict.owners.join(" vs ")}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="dev-muted-inline" style={{ marginTop: "6px" }}>
                    Hotkey registry appears on next live native snapshot.
                  </p>
                )}
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="NEXT-GEN RUNTIME CAPABILITIES · AUDIO, 3D WORLDSPACE, VR ATGAZE & COMPETITOR SHIMS"
            title="Native Skyrim Audio, 3D Bone Anchors & Drop-In PrismaUI / Magelight Shims"
            style={{ marginTop: "16px" }}
          >
            <div className="dev-capabilities-lab">
              <div className="dev-cap-card">
                <span className="eyebrow">1. NATIVE SKYRIM UI AUDIO BRIDGE (UI.PLAYSOUND)</span>
                <h4>Declarative data-sky-sound &amp; BSAudioManager</h4>
                <p>
                  Plays native Skyrim sound descriptors at the player&apos;s Skyrim UI volume. Add{" "}
                  <code>data-sky-sound=&quot;ok|focus|cancel|equip|gold|shout&quot;</code> to any HTML element.
                </p>
                <div className="hud-live-editor-mode-pills" style={{ marginTop: "8px" }}>
                  {skyUltraSoundPresets.slice(0, 8).map((snd) => (
                    <button
                      key={snd}
                      type="button"
                      className="char-stage-btn"
                      data-sky-sound={snd}
                      onClick={() => {
                        void playSkyUltraSound(snd, bridge).then((res) =>
                          setStatusNote(`Played Skyrim sound '${res.sound}' (${snd}).`),
                        );
                      }}
                    >
                      🔊 {snd}
                    </button>
                  ))}
                </div>
              </div>

              <div className="dev-cap-card">
                <span className="eyebrow">2. 3D WORLDSPACE BONE PROJECTION &amp; VR ATGAZE</span>
                <h4>NiNode Bone Anchors &amp; Spatial Placement</h4>
                <p>
                  Attach web surfaces to 3D actor bones (<code>{spatialBone}</code>) or VR spatial modes (
                  <code>atGaze</code>, <code>worldLocked</code>, <code>leftWrist</code>).
                </p>
                <div className="hud-live-editor-mode-pills" style={{ marginTop: "8px" }}>
                  {skyUltraSpatialModes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={"char-stage-btn" + (spatialMode === m ? " char-stage-btn--active" : "")}
                      onClick={() => void handleSetSpatialMode(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <div className="hud-live-editor-mode-pills" style={{ marginTop: "8px" }}>
                  {skyUltraActorBones.slice(0, 4).map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={"char-stage-btn" + (spatialBone === b ? " char-stage-btn--primary" : "")}
                      onClick={() => setSpatialBone(b)}
                    >
                      {b}
                    </button>
                  ))}
                  <button type="button" className="primary-button" onClick={() => void handleTestWorldProjection()}>
                    Project 3D Bone Anchors
                  </button>
                </div>
                {projectedAnchors.length > 0 && (
                  <div className="dev-metrics-row" style={{ marginTop: "8px" }}>
                    {projectedAnchors.map((a) => (
                      <span key={a.id}>
                        <small>{a.name.toUpperCase()} ({a.bone})</small>
                        <strong>
                          u={a.u.toFixed(2)}, v={a.v.toFixed(2)} · {a.distance}u ({a.onScreen ? "ON SCREEN" : "CLIPPED"})
                        </strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="dev-cap-card">
                <span className="eyebrow">3. DROP-IN PRISMA UI &amp; MAGELIGHT UI SHIMS</span>
                <h4>PrismaUI / MagelightUI Runtime Shims</h4>
                <p>
                  <code>window.prismaUI</code> (<code>InteropCall</code>, <code>RegisterJSListener</code>,{" "}
                  <code>SetOrder</code>) and <code>window.magelight</code> (<code>send</code>, <code>vr.atGaze</code>,{" "}
                  <code>gamepad</code>) are installed in this menu. Other pages opt in through the SDK. Verification checks their host interop and listener round trip.
                </p>
                <div className="hud-live-editor-mode-pills" style={{ marginTop: "8px" }}>
                  <button
                    type="button"
                    className="char-stage-btn char-stage-btn--primary"
                    disabled={checkingShims}
                    onClick={() => void verifyShims()}
                  >
                    {checkingShims ? "Checking shims…" : "Verify Active Shims"}
                  </button>
                  <div role="status" aria-live="polite" aria-atomic="true">
                    {checkingShims && <p>Checking installed APIs and host listener echoes…</p>}
                    {shimResults?.map(result => <p key={result.framework}>
                      <strong>{result.framework}: {result.passed ? "PASS" : "FAILED"}</strong> · {result.message}
                    </p>)}
                  </div>
                </div>
              </div>
            </div>
          </SkyFrame>
        </section>
      )}

      {tab === "bridge" && (
        <section className="surface dev-section">
          <SectionTitle eyebrow="REAL-TIME IPC & PERMISSION LEDGER" title="Bridge Requests, Events & Errors">
            <div className="dev-card__actions">
              <span className="quiet-pill">{filteredBridgeLog.length} SHOWN</span>
              <button
                type="button"
                className={"char-stage-btn" + (!autoRefresh ? " char-stage-btn--active" : "")}
                onClick={() => setAutoRefresh((v) => !v)}
              >
                <Icon name={autoRefresh ? "pause" : "play"} size={13} />
                {autoRefresh ? "Pause Stream" : "Resume Stream"}
              </button>
              <button
                type="button"
                className="char-stage-btn"
                disabled={busy || snapshot.bridgeLog.length === 0}
                onClick={() => void handleClearBridgeLog()}
              >
                <Icon name="close" size={13} /> Clear Ledger
              </button>
              <button
                type="button"
                className="char-stage-btn"
                disabled={filteredBridgeLog.length === 0}
                onClick={() => {
                  const text = JSON.stringify(filteredBridgeLog, null, 2);
                  if (navigator.clipboard) {
                    void navigator.clipboard.writeText(text);
                    setStatusNote(`Copied ${filteredBridgeLog.length} bridge ledger entry/entries as JSON.`);
                  }
                }}
              >
                Copy JSON
              </button>
            </div>
          </SectionTitle>

          <div className="dev-bridge-profiler" aria-label="Bridge latency and error profiler">
            <div className="settings-kpi-pill">
              <small>MEAN BRIDGE LATENCY</small>
              <strong>{bridgeProfiler.avgMs.toFixed(2)} ms</strong>
              <span>Across {snapshot.bridgeLog.length} captured call(s)</span>
            </div>
            <div className="settings-kpi-pill">
              <small>P95 TAIL LATENCY</small>
              <strong>{bridgeProfiler.p95Ms.toFixed(2)} ms</strong>
              <span>Native IPC + Skyrim query turnaround</span>
            </div>
            <div className="settings-kpi-pill">
              <small>PEAK SPIKE METHOD</small>
              <strong>{bridgeProfiler.maxMs.toFixed(2)} ms</strong>
              <span>{bridgeProfiler.slowestMethod}</span>
            </div>
            <div className="settings-kpi-pill">
              <small>DENIAL / ERROR RATE</small>
              <strong>{bridgeProfiler.errorRatePct.toFixed(1)}%</strong>
              <span>{deniedTotal} denied or faulted request(s)</span>
            </div>
          </div>

          <div className="dev-filter-toolbar">
            <div className="dev-filter-group" role="group" aria-label="Filter bridge entries by type">
              {(
                [
                  { id: "all", label: "All Traffic", count: snapshot.bridgeLog.length, danger: false },
                  { id: "errors", label: "Errors & Denied", count: deniedTotal, danger: deniedTotal > 0 },
                  { id: "requests", label: "Requests", count: requestTotal, danger: false },
                  { id: "events", label: "Events", count: eventTotal, danger: false },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={
                    "dev-filter-pill" +
                    (bridgeFilter === f.id ? " is-active" : "") +
                    (f.danger ? " dev-filter-pill--danger" : "")
                  }
                  onClick={() => setBridgeFilter(f.id)}
                >
                  <span>{f.label}</span>
                  <b className="dev-filter-pill__count">{f.count}</b>
                </button>
              ))}
            </div>

            <label className="page-search dev-search-box">
              <Icon name="search" size={15} />
              <input
                aria-label="Filter bridge ledger"
                placeholder="Filter by method (e.g. game.getInventory, skyultra.game.update), modId, or error…"
                value={bridgeQuery}
                onChange={(e) => setBridgeQuery(e.currentTarget.value)}
              />
              {bridgeQuery && (
                <button type="button" className="dev-search-clear" onClick={() => setBridgeQuery("")}>
                  Clear
                </button>
              )}
            </label>
          </div>

          {bridgeMods.length > 1 && (
            <div className="dev-subfilter-row" role="group" aria-label="Filter bridge entries by mod">
              <span className="dev-subfilter-label">MOD SOURCE:</span>
              <button
                type="button"
                className={"dev-filter-pill dev-filter-pill--compact" + (bridgeModFilter === "all" ? " is-active" : "")}
                onClick={() => setBridgeModFilter("all")}
              >
                All Mods
              </button>
              {bridgeMods.map((modId) => (
                <button
                  key={modId}
                  type="button"
                  className={
                    "dev-filter-pill dev-filter-pill--compact" + (bridgeModFilter === modId ? " is-active" : "")
                  }
                  onClick={() => setBridgeModFilter(modId)}
                >
                  {modId}
                </button>
              ))}
            </div>
          )}

          {filteredBridgeLog.length === 0 ? (
            <Empty
              title="No matching bridge entries"
              detail="Trigger UI actions, clear active filters, or deploy the Broken Sample Mod to inspect live bridge traffic."
              icon="performance"
            />
          ) : (
            <div className="dev-bridge-table">
              {filteredBridgeLog.map((entry) => {
                const isBad = entry.status === "denied" || entry.status === "error";
                return (
                  <div key={entry.seq} className={"dev-bridge-row" + (isBad ? " is-error" : "")}>
                    <span className={"dev-status-pill is-" + entry.status}>{entry.status.toUpperCase()}</span>
                    <div className="dev-bridge-row__main">
                      <div>
                        <strong>{entry.method}</strong>
                        <span className="dev-bridge-mod">{entry.modId || `view:${entry.viewId}`}</span>
                        <span className="dev-bridge-kind">{entry.kind}</span>
                      </div>
                      {entry.message && <p className="dev-bridge-error-msg">{entry.message}</p>}
                    </div>
                    <div className="dev-bridge-row__stats">
                      <b>{entry.durationMs.toFixed(2)} ms</b>
                      <small>{formatBytes(entry.payloadBytes)}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <SkyFrame
            eyebrow="ON-DEMAND CLIENT AGGREGATION · CLICK ANY METHOD TO FILTER LEDGER"
            title={`Per-Method Performance Breakdown (${methodBreakdown.length} Method(s))`}
            style={{ marginTop: "6px" }}
          >
            {methodBreakdown.length === 0 ? (
              <p className="dev-muted-inline">No bridge entries recorded yet.</p>
            ) : (
              <div className="dev-method-table" role="table" aria-label="Per-method latency and payload statistics">
                <div className="dev-method-table__head" role="row">
                  <span>METHOD</span>
                  <span>CALLS</span>
                  <span>AVG MS</span>
                  <span>PEAK MS</span>
                  <span>DATA</span>
                  <span>ERR / DENIED</span>
                </div>
                {methodBreakdown.slice(0, 14).map((row) => (
                  <button
                    key={row.method}
                    type="button"
                    className={"dev-method-table__row" + (row.errorCount + row.deniedCount > 0 ? " has-errors" : "")}
                    onClick={() => setBridgeQuery(row.method)}
                    title={`Filter ledger for '${row.method}'`}
                  >
                    <code>{row.method}</code>
                    <b>{row.calls}</b>
                    <span>{row.avgMs.toFixed(2)}</span>
                    <span className={row.maxMs >= 10 ? "text-danger" : ""}>{row.maxMs.toFixed(2)}</span>
                    <span>{formatBytes(row.totalBytes)}</span>
                    <span className={row.errorCount + row.deniedCount > 0 ? "text-danger" : ""}>
                      {row.errorCount + row.deniedCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </SkyFrame>

          <SkyFrame
            eyebrow="ACTIVE WHILE DEV STUDIO IS OPEN · ZERO GAMEPLAY OVERHEAD WHEN CLOSED"
            title={`Live Bridge Event Stream (${filteredLiveEvents.length}) & Custom Event Dispatcher`}
            style={{ marginTop: "6px" }}
            actions={
              <div className="dev-card__actions">
                <button
                  type="button"
                  className={"char-stage-btn" + (eventStreamPaused ? " char-stage-btn--active" : "")}
                  onClick={() => setEventStreamPaused((p) => !p)}
                >
                  <Icon name={eventStreamPaused ? "play" : "pause"} size={13} />{" "}
                  {eventStreamPaused ? "Resume Listener" : "Pause Listener"}
                </button>
                <button
                  type="button"
                  className="char-stage-btn"
                  disabled={liveEvents.length === 0}
                  onClick={() => setLiveEvents([])}
                >
                  Clear Events
                </button>
              </div>
            }
          >
            <div className="dev-event-dispatch-grid">
              <div className="dev-event-dispatch-form">
                <span className="eyebrow">DISPATCH TEST EVENT TO VIEW</span>
                <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                  <small className="dev-subfilter-label">TARGET VIEW ID</small>
                  <select
                    className="settings-mod-input"
                    value={dispatchViewId}
                    onChange={(e) => setDispatchViewId(Number(e.currentTarget.value) || 1)}
                  >
                    {(snapshot.views.length > 0 ? snapshot.views : [{ viewId: 1, configId: "skyultra.menu", modId: "skyultra.menu" }]).map(
                      (v) => (
                        <option key={v.viewId} value={v.viewId}>
                          #{v.viewId} · {v.configId || v.modId}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                  <small className="dev-subfilter-label">EVENT NAME</small>
                  <input
                    type="text"
                    className="settings-mod-input"
                    value={dispatchEventName}
                    onChange={(e) => setDispatchEventName(e.currentTarget.value)}
                  />
                </label>
                <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                  <small className="dev-subfilter-label">EVENT JSON PAYLOAD</small>
                  <textarea
                    rows={3}
                    className="dev-code-box"
                    value={dispatchPayloadText}
                    onChange={(e) => setDispatchPayloadText(e.currentTarget.value)}
                  />
                </label>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={busy || !dispatchEventName.trim()}
                  onClick={() => void handleDispatchCustomEvent()}
                >
                  <Icon name="bell" size={13} /> Dispatch Event
                </button>
              </div>

              <div className="dev-event-stream">
                <div className="dev-event-stream__head">
                  <input
                    type="text"
                    className="settings-mod-input"
                    placeholder="Filter captured skyultra.* events…"
                    value={eventStreamFilter}
                    onChange={(e) => setEventStreamFilter(e.currentTarget.value)}
                  />
                </div>
                <div className="dev-event-stream__list">
                  {filteredLiveEvents.length === 0 ? (
                    <p className="dev-muted-inline">
                      Waiting for incoming events on this view… Dispatch a probe or trigger UI actions to observe live payloads.
                    </p>
                  ) : (
                    filteredLiveEvents.map((ev) => (
                      <div key={ev.id} className="dev-event-stream__row">
                        <div className="dev-event-stream__meta">
                          <strong>{ev.eventName}</strong>
                          <small>
                            {ev.time} · {ev.bytes} B
                          </small>
                        </div>
                        <code>{ev.preview}</code>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="ON-DEMAND NATIVE SKSE LOG TAIL · LAST 64 KB ONLY (ZERO GAMEPLAY OVERHEAD)"
            title="Live SkyUltra.log Tail Viewer"
            style={{ marginTop: "6px" }}
            actions={
              <div className="dev-card__actions">
                {logTail && (
                  <button
                    type="button"
                    className="char-stage-btn"
                    disabled={logTail.lines.length === 0}
                    onClick={() => {
                      if (navigator.clipboard && logTail) {
                        void navigator.clipboard.writeText(logTail.lines.join("\n"));
                        setStatusNote(`Copied ${logTail.lines.length} SkyUltra.log lines to clipboard.`);
                      }
                    }}
                  >
                    Copy Log Tail
                  </button>
                )}
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={logBusy}
                  onClick={() => void handleLoadLogTail()}
                >
                  <Icon name="rotate" size={13} /> {logBusy ? "Loading…" : logTail ? "Refresh Log Tail" : "Load Log Tail"}
                </button>
              </div>
            }
          >
            <div className="dev-filter-toolbar" style={{ marginBottom: "10px" }}>
              <div className="dev-filter-group" role="group" aria-label="Filter SkyUltra.log severity">
                {(
                  [
                    { id: "all", label: "All Lines" },
                    { id: "warn", label: "Warnings+" },
                    { id: "error", label: "Errors Only" },
                  ] as const
                ).map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    className={"dev-filter-pill dev-filter-pill--compact" + (logLevel === lvl.id ? " is-active" : "")}
                    onClick={() => {
                      setLogLevel(lvl.id);
                      void handleLoadLogTail(lvl.id, logQuery);
                    }}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
              <label className="page-search dev-search-box">
                <Icon name="search" size={15} />
                <input
                  aria-label="Filter SkyUltra.log text"
                  placeholder="Filter log tail (e.g. thumbnail, cef, error)…"
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleLoadLogTail(logLevel, e.currentTarget.value);
                    }
                  }}
                />
              </label>
            </div>
            {logTail ? (
              <>
                <p className="dev-muted-inline" style={{ marginBottom: "8px" }}>
                  {logTail.available
                    ? `${logTail.path} · ${formatBytes(logTail.fileBytes)} total · showing ${logTail.lines.length} of ${logTail.totalTailLines} matching tail line(s)`
                    : (logTail.message ?? "SkyUltra.log unavailable.")}
                </p>
                <pre className="dev-log-output">
                  {logTail.lines.length > 0 ? logTail.lines.join("\n") : "No matching lines in tail window."}
                </pre>
              </>
            ) : (
              <p className="dev-muted-inline">
                Click Load Log Tail to inspect warnings, shader cache status, and runtime diagnostics without leaving Skyrim.
              </p>
            )}
          </SkyFrame>
        </section>
      )}

      {tab === "mods" && (
        <section className="surface dev-section">
          <SectionTitle eyebrow="PER-MOD ASSETS, PERMISSIONS, MEMORY & HOT RELOAD" title="Installed & Registered SkyUltra Mods">
            <button
              type="button"
              className="char-stage-btn char-stage-btn--primary"
              disabled={busy}
              onClick={() => void handleReloadMod("all")}
            >
              <Icon name="rotate" size={13} /> Hot Reload All Mod Views
            </button>
          </SectionTitle>

          <div className="dev-filter-toolbar">
            <div className="dev-filter-group" role="group" aria-label="Filter mods by diagnostic health">
              {(
                [
                  { id: "all", label: "All Mods", count: snapshot.mods.length, danger: false },
                  { id: "healthy", label: "Healthy", count: healthyModCount, danger: false },
                  { id: "faults", label: "Faults & Warnings", count: faultOrWarnModCount, danger: errorModCount > 0 },
                  { id: "active", label: "Active Views", count: activeViewModCount, danger: false },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={
                    "dev-filter-pill" +
                    (modFilter === f.id ? " is-active" : "") +
                    (f.danger ? " dev-filter-pill--danger" : "")
                  }
                  onClick={() => setModFilter(f.id)}
                >
                  <span>{f.label}</span>
                  <b className="dev-filter-pill__count">{f.count}</b>
                </button>
              ))}
            </div>

            <label className="page-search dev-search-box">
              <Icon name="search" size={15} />
              <input
                aria-label="Filter installed mods"
                placeholder="Search by mod name, id, folder, or permission…"
                value={modQuery}
                onChange={(e) => setModQuery(e.currentTarget.value)}
              />
              {modQuery && (
                <button type="button" className="dev-search-clear" onClick={() => setModQuery("")}>
                  Clear
                </button>
              )}
            </label>
          </div>

          {filteredMods.length === 0 ? (
            <Empty
              title="No matching mod packages"
              detail="Clear the active filter or export a mod from HUDs & Widgets to inspect it here."
              icon="inventory"
            />
          ) : (
            <div className="dev-mods-grid">
              {filteredMods.map((mod) => {
                const hasErrors = mod.findings.some((f) => f.severity === "error");
                const hasWarnings = !hasErrors && mod.findings.some((f) => f.severity === "warning");
                return (
                  <article
                    key={mod.id || mod.folderName}
                    className={"dev-card" + (hasErrors ? " is-faulty" : hasWarnings ? " is-warning" : "")}
                  >
                    <div className="dev-card__head">
                      <div>
                        <div className="dev-badges">
                          <span
                            className={
                              "char-preset-pill " +
                              (hasErrors
                                ? "is-danger-pill"
                                : hasWarnings
                                  ? "is-warning-pill"
                                  : "is-success-pill")
                            }
                          >
                            {hasErrors ? "DIAGNOSTIC FAULT" : hasWarnings ? "WARNING" : "HEALTHY"}
                          </span>
                          <span className="char-preset-pill">v{mod.version || "0.0.0"}</span>
                          <span className="char-preset-pill">
                            {mod.assetCount} FILES ({formatBytes(mod.totalAssetBytes)})
                          </span>
                        </div>
                        <h3>
                          {mod.name} <small>({mod.id})</small>
                        </h3>
                        <code className="dev-url">
                          Data/SkyUltra/{mod.folderName}/{mod.entry}
                        </code>
                      </div>
                      <div className="dev-card__actions">
                        <button
                          type="button"
                          className="char-stage-btn"
                          onClick={() => {
                            setSelectedDoctorModId(mod.id);
                            setDoctorSeverity("all");
                            setTab("doctor");
                          }}
                        >
                          Inspect in Doctor
                        </button>
                        <button
                          type="button"
                          className="char-stage-btn char-stage-btn--primary"
                          disabled={busy}
                          onClick={() => void handleReloadMod(mod.id)}
                        >
                          <Icon name="rotate" size={13} /> Hot Reload
                        </button>
                        {mod.registered && runtimeButtons(mod.id, mod.resources?.suspended)}
                      </div>
                    </div>

                    <div className="dev-metrics-row">
                      {mod.resources && <>
                        <span><small>RUNTIME</small><strong>{mod.resources.suspended ? 'SUSPENDED' : 'ENABLED'}</strong></span>
                        <span><small>RESERVED VIEWS</small><strong>{mod.resources.views}/{mod.resources.maxViews}</strong></span>
                        <span title="Primary RGBA surface estimate; browser caches and internal GPU allocations are additional."><small>SURFACE RESERVATION</small><strong>{formatBytes(mod.resources.reservedSurfaceBytes)} / {formatBytes(mod.resources.surfaceByteLimit)}</strong></span>
                        <span><small>MOD QUEUES / REJECTIONS</small><strong>{mod.resources.eventCount} events · {mod.resources.replyCount} replies · {mod.resources.rejected} denied</strong></span>
                      </>}
                      <span>
                        <small>ACTIVE VIEWS</small>
                        <strong>{mod.activeViewCount}</strong>
                      </span>
                      <span>
                        <small>SURFACE MEMORY</small>
                        <strong>{formatBytes(mod.estimatedSurfaceBytes)}</strong>
                      </span>
                      <span>
                        <small>BRIDGE CALLS</small>
                        <strong>{mod.bridgeRequestCount}</strong>
                      </span>
                      <span>
                        <small>DENIED / ERRORS</small>
                        <strong className={mod.deniedPermissionCount + mod.bridgeErrorCount > 0 ? "text-danger" : ""}>
                          {mod.deniedPermissionCount + mod.bridgeErrorCount}
                        </strong>
                      </span>
                      <span>
                        <small>HOT RELOADS</small>
                        <strong>{mod.hotReloadCount}</strong>
                      </span>
                      <span>
                        <small>STORAGE / ASSETS</small>
                        <strong>
                          {mod.storage ? "Storage ON" : "No Storage"} · {mod.assetAccess ? "Package" : "Locked"}
                        </strong>
                      </span>
                    </div>

                    <div className="dev-permissions-strip">
                      <small>DECLARED PAGEREQUEST PERMISSIONS ({mod.pageRequests.length}):</small>
                      <div className="dev-perm-chips">
                        {mod.pageRequests.length > 0 ? (
                          mod.pageRequests.map((perm) => (
                            <code key={perm} className="dev-perm-chip">
                              {perm}
                            </code>
                          ))
                        ) : (
                          <span className="text-danger">None declared</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "doctor" && (
        <div className="dev-doctor-layout">
          <SkyFrame
            eyebrow="AUTOMATED PACKAGE & RUNTIME AUDITOR"
            title={`Mod Doctor Report: ${doctorMod?.name ?? "Select a Mod"}`}
            actions={
              <div className="dev-mod-selector" ref={doctorPickerRef}>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={doctorPickerOpen}
                  aria-label="Select mod to diagnose"
                  className={"dev-mod-selector__trigger" + (doctorPickerOpen ? " is-open" : "")}
                  onClick={() => setDoctorPickerOpen((open) => !open)}
                >
                  <span
                    className={
                      "dev-mod-selector__dot " +
                      (doctorMod?.findings.some((f) => f.severity === "error")
                        ? "is-error"
                        : doctorMod?.findings.some((f) => f.severity === "warning")
                          ? "is-warning"
                          : "is-healthy")
                    }
                  />
                  <span className="dev-mod-selector__label">
                    <strong>{doctorMod?.name ?? "Select Mod"}</strong>
                    {doctorMod && <small>{doctorMod.id}</small>}
                  </span>
                  <Icon name="chevron" size={12} />
                </button>

                {doctorPickerOpen && (
                  <div className="dev-mod-selector__menu" role="listbox" aria-label="Installed SkyUltra mods">
                    {snapshot.mods.map((m) => {
                      const modHasErr = m.findings.some((f) => f.severity === "error");
                      const modHasWarn = !modHasErr && m.findings.some((f) => f.severity === "warning");
                      const selected = doctorMod?.id === m.id;
                      return (
                        <button
                          key={m.id || m.folderName}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          className={"dev-mod-selector__option" + (selected ? " is-selected" : "")}
                          onClick={() => {
                            setSelectedDoctorModId(m.id);
                            setDoctorPickerOpen(false);
                          }}
                        >
                          <span
                            className={
                              "dev-mod-selector__dot " +
                              (modHasErr ? "is-error" : modHasWarn ? "is-warning" : "is-healthy")
                            }
                          />
                          <span className="dev-mod-selector__option-copy">
                            <strong>{m.name}</strong>
                            <small>
                              {m.id} · v{m.version || "0.0.0"}
                            </small>
                          </span>
                          <span
                            className={
                              "dev-mod-selector__badge " +
                              (modHasErr ? "is-error" : modHasWarn ? "is-warning" : "is-healthy")
                            }
                          >
                            {modHasErr ? "FAULT" : modHasWarn ? "WARN" : "OK"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            }
          >
            {selectedDoctorModId &&
              doctorMod &&
              doctorMod.id.toLowerCase() !== selectedDoctorModId.toLowerCase() &&
              doctorMod.folderName.toLowerCase() !== selectedDoctorModId.toLowerCase() && (
                <p className="char-loadout-status-banner" style={{ marginBottom: "12px" }}>
                  Package <code>Data/SkyUltra/{selectedDoctorModId}/</code> was not found on disk yet — make sure to click{" "}
                  <strong>Export Working Mod</strong> first, then click <strong>Refresh Now</strong>. Showing{" "}
                  <code>{doctorMod.id}</code> below.
                </p>
              )}

            {doctorMod ? (
              <>
                <div className="dev-card" style={{ marginBottom: "14px" }}>
                  <div className="dev-card__head">
                    <div>
                      <div className="dev-badges">
                        <span
                          className={
                            "char-preset-pill " +
                            (doctorMod.findings.some((f) => f.severity === "error")
                              ? "is-danger-pill"
                              : doctorMod.findings.some((f) => f.severity === "warning")
                                ? "is-warning-pill"
                                : "is-success-pill")
                          }
                        >
                          {doctorMod.findings.some((f) => f.severity === "error")
                            ? "DIAGNOSTIC FAULT"
                            : doctorMod.findings.some((f) => f.severity === "warning")
                              ? "WARNING"
                              : "HEALTHY PACKAGE"}
                        </span>
                        <span className="char-preset-pill">v{doctorMod.version || "0.0.0"}</span>
                        <span className="char-preset-pill">
                          {doctorMod.hudExists ? "PANEL + HUD.HTML" : "PANEL ENTRY"}
                        </span>
                      </div>
                      <h3>
                        {doctorMod.name} <small>({doctorMod.id})</small>
                      </h3>
                      <code className="dev-url">
                        Data/SkyUltra/{doctorMod.folderName}/{doctorMod.entry}
                      </code>
                    </div>
                    <div className="dev-card__actions">
                      <button
                        type="button"
                        className="char-stage-btn"
                        onClick={() => {
                          setModFilter("all");
                          setModQuery(doctorMod.id);
                          setTab("mods");
                        }}
                      >
                        Show in Installed Mods
                      </button>
                      <button
                        type="button"
                        className="char-stage-btn char-stage-btn--primary"
                        disabled={busy}
                        onClick={() => void handleReloadMod(doctorMod.id)}
                      >
                        <Icon name="rotate" size={13} /> Hot Reload Mod
                      </button>
                    </div>
                  </div>
                  <div className="dev-metrics-row">
                    <span>
                      <small>MANIFEST V1</small>
                      <strong>{doctorMod.manifestValid ? "VALID" : "INVALID"}</strong>
                    </span>
                    <span>
                      <small>ENTRY DOCUMENT</small>
                      <strong>{doctorMod.entryExists ? doctorMod.entry : "MISSING"}</strong>
                    </span>
                    <span>
                      <small>HUD OVERLAY</small>
                      <strong>{doctorMod.hudExists ? "hud.html READY" : "NONE"}</strong>
                    </span>
                    <span>
                      <small>PACKAGE ASSETS</small>
                      <strong>
                        {doctorMod.assetCount} files ({formatBytes(doctorMod.totalAssetBytes)})
                      </strong>
                    </span>
                    <span>
                      <small>ACTIVE VIEWS</small>
                      <strong>{doctorMod.activeViewCount}</strong>
                    </span>
                    <span>
                      <small>PERMISSIONS</small>
                      <strong>{doctorMod.pageRequests.length} methods</strong>
                    </span>
                  </div>
                  {doctorMod.pageRequests.length > 0 && (
                    <div className="dev-permissions-strip">
                      <small>DECLARED PAGEREQUEST PERMISSIONS ({doctorMod.pageRequests.length}):</small>
                      <div className="dev-perm-chips">
                        {doctorMod.pageRequests.map((perm) => (
                          <code key={perm} className="dev-perm-chip">
                            {perm}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="dev-doctor-filter-bar" role="group" aria-label="Filter diagnostic findings by severity">
                  {(
                    [
                      { id: "all", label: "All Findings", count: doctorMod.findings.length },
                      {
                        id: "error",
                        label: "Errors",
                        count: doctorMod.findings.filter((f) => f.severity === "error").length,
                      },
                      {
                        id: "warning",
                        label: "Warnings",
                        count: doctorMod.findings.filter((f) => f.severity === "warning").length,
                      },
                      {
                        id: "info",
                        label: "Passed",
                        count: doctorMod.findings.filter((f) => f.severity === "info").length,
                      },
                    ] as const
                  ).map((sev) => (
                    <button
                      key={sev.id}
                      type="button"
                      className={
                        "dev-filter-pill dev-filter-pill--compact" +
                        (doctorSeverity === sev.id ? " is-active" : "") +
                        (sev.id === "error" && sev.count > 0 ? " dev-filter-pill--danger" : "")
                      }
                      onClick={() => setDoctorSeverity(sev.id)}
                    >
                      <span>{sev.label}</span>
                      <b className="dev-filter-pill__count">{sev.count}</b>
                    </button>
                  ))}
                </div>

                {filteredDoctorFindings.length === 0 ? (
                  <Empty
                    title="No findings in this severity tier"
                    detail="Switch back to All Findings to view the full diagnostic audit for this mod."
                    icon="shield"
                  />
                ) : (
                  <div className="dev-findings-list">
                    {filteredDoctorFindings.map((finding, idx) => (
                      <article key={`${finding.code}-${idx}`} className={`dev-finding-card is-${finding.severity}`}>
                        <div className="dev-finding-card__top">
                          <span className={`dev-status-pill is-${finding.severity}`}>
                            {finding.severity.toUpperCase()}
                          </span>
                          <code>{finding.code}</code>
                          <strong>{finding.title}</strong>
                        </div>
                        <p>{finding.detail}</p>
                        {finding.fixSnippet && (
                          <div className="dev-finding-fix">
                            <div className="dev-finding-fix__head">
                              <span>SUGGESTED REMEDIATION</span>
                              <button
                                type="button"
                                className="char-stage-btn char-stage-btn--sm"
                                onClick={() => {
                                  if (navigator.clipboard && finding.fixSnippet) {
                                    void navigator.clipboard.writeText(finding.fixSnippet);
                                    setStatusNote(`Copied remediation snippet for ${finding.code}.`);
                                  }
                                }}
                              >
                                Copy Fix
                              </button>
                            </div>
                            <pre>
                              <code>{finding.fixSnippet}</code>
                            </pre>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <Empty title="No mod selected" detail="Deploy the Broken Sample Mod or select an installed mod above." icon="shield" />
            )}
          </SkyFrame>

          <SkyFrame
            eyebrow="LIVE IN-GAME DIAGNOSTIC DEMONSTRATION"
            title="Broken Sample Mod Lab (samples.broken_mod)"
            footer="Deploys a real broken mod into Data/SkyUltra/samples.broken_mod, captures its live native permission failure and missing asset inside Skyrim, then applies the fix and hot-reloads it live."
          >
            <div className="dev-lab-steps">
              <div className="dev-lab-step">
                <span className="dev-lab-step__num">1</span>
                <div>
                  <strong>Deploy & Execute Broken Sample Mod</strong>
                  <p>
                    Writes <code>Data/SkyUltra/samples.broken_mod/</code> missing <code>game.getInventory</code> and{" "}
                    <code>ui.pageReady</code> permissions and referencing a missing <code>assets/missing-emblem.svg</code>,
                    then opens a probe view so Skyrim logs the real failure.
                  </p>
                </div>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={busy}
                  onClick={() => void handleDiagnosticSampleAction("deploy-broken")}
                >
                  Deploy Broken Mod
                </button>
              </div>

              <div className="dev-lab-step">
                <span className="dev-lab-step__num">2</span>
                <div>
                  <strong>Apply Repair & Hot-Reload In-Game</strong>
                  <p>
                    Updates <code>manifest.json</code> with least-privilege permissions, writes the missing SVG asset, adds{" "}
                    <code>ui.pageReady</code> after paint, and triggers native hot reload without restarting Skyrim.
                  </p>
                </div>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--active"
                  disabled={busy}
                  onClick={() => void handleDiagnosticSampleAction("repair-and-reload")}
                >
                  Repair & Hot Reload
                </button>
              </div>

              <div className="dev-lab-step">
                <span className="dev-lab-step__num">3</span>
                <div>
                  <strong>Clean Up Sample Package</strong>
                  <p>Destroys the probe surface and removes the temporary diagnostic sample folder from disk.</p>
                </div>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--danger"
                  disabled={busy}
                  onClick={() => void handleDiagnosticSampleAction("remove")}
                >
                  Remove Sample
                </button>
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="LIVE D3D11 LAYERING, INPUT SCOPES & PEER MOD COEXISTENCE"
            title="Runtime Coexistence & Ecosystem Matrix"
          >
            <div className="dev-findings-list" style={{ marginBottom: "14px" }}>
              {coexistenceFindings.map((finding, idx) => (
                <article key={`coexist-${finding.code}-${idx}`} className={`dev-finding-card is-${finding.severity}`}>
                  <div className="dev-finding-card__top">
                    <span className={`dev-status-pill is-${finding.severity}`}>{finding.severity.toUpperCase()}</span>
                    <code>{finding.code}</code>
                    <strong>{finding.title}</strong>
                  </div>
                  <p>{finding.detail}</p>
                </article>
              ))}
            </div>
            <div style={{ display: "grid", gap: "10px" }}>
              {SKYULTRA_COMPATIBILITY_MATRIX.map((entry) => (
                <article
                  key={entry.id}
                  className={
                    "dev-finding-card " + (entry.status === "native" ? "is-info" : entry.status === "coexists" ? "is-info" : "is-warning")
                  }
                >
                  <div className="dev-finding-card__top">
                    <span className={`dev-status-pill ${entry.status === "adapter-guided" ? "is-warning" : "is-info"}`}>
                      {entry.status.toUpperCase()}
                    </span>
                    <code>{entry.category.toUpperCase()}</code>
                    <strong>{entry.ecosystem}</strong>
                  </div>
                  <p>
                    <strong>Input:</strong> {entry.inputBehavior}
                  </p>
                  <p>
                    <strong>Layering:</strong> {entry.layeringBehavior}
                  </p>
                  <p>
                    <strong>Migration / Boundary:</strong> {entry.migrationPath}
                  </p>
                </article>
              ))}
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="PORT PRISMAUI, MAGELIGHT & CEF MODS TO SKYULTRA"
            title="Legacy Mod Source & Manifest Migration Scanner"
          >
            <div style={{ display: "grid", gap: "10px", marginBottom: "14px" }}>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <label style={{ fontSize: "12px", opacity: 0.85 }} htmlFor="dev-migration-mod-id">
                  Target SkyUltra Mod ID:
                </label>
                <input
                  id="dev-migration-mod-id"
                  type="text"
                  className="settings-mod-input"
                  value={migrationModId}
                  onChange={(e) => setMigrationModId(e.currentTarget.value)}
                  style={{ maxWidth: "260px" }}
                />
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--sm"
                  onClick={() => {
                    const manifestJson = JSON.stringify(migrationAudit.suggestedManifest, null, 2);
                    if (navigator.clipboard) {
                      void navigator.clipboard.writeText(manifestJson);
                      setStatusNote(`Copied generated manifest.json (${migrationAudit.inferredPageRequests.length} permissions).`);
                    }
                  }}
                >
                  Copy Generated manifest.json
                </button>
              </div>
              <textarea
                rows={6}
                value={migrationSource}
                onChange={(e) => setMigrationSource(e.currentTarget.value)}
                aria-label="Legacy mod HTML or JavaScript source to audit"
                style={{
                  width: "100%",
                  fontFamily: "var(--sky-font-mono, monospace)",
                  fontSize: "12px",
                  padding: "10px 12px",
                  borderRadius: "6px",
                  border: "1px solid var(--sky-line-strong, rgba(232,176,89,0.32))",
                  background: "rgba(8, 9, 12, 0.78)",
                  color: "var(--sky-text, #f5efe6)",
                }}
              />
            </div>

            <div className="dev-findings-list">
              {migrationAudit.findings.map((finding, idx) => (
                <article key={`mig-${finding.code}-${idx}`} className={`dev-finding-card is-${finding.severity}`}>
                  <div className="dev-finding-card__top">
                    <span className={`dev-status-pill is-${finding.severity}`}>{finding.severity.toUpperCase()}</span>
                    <code>{finding.code}</code>
                    <strong>{finding.title}</strong>
                  </div>
                  <p>{finding.detail}</p>
                  {finding.fixSnippet && (
                    <div className="dev-finding-fix">
                      <div className="dev-finding-fix__head">
                        <span>SKYULTRA REPLACEMENT</span>
                      </div>
                      <pre>
                        <code>{finding.fixSnippet}</code>
                      </pre>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </SkyFrame>
        </div>
      )}

      {tab === "workbench" && (
        <div className="dev-section-stack">
          <SkyFrame
            eyebrow="INTERACTIVE BRIDGE PLAYGROUND & CODE GENERATOR"
            title="Live Request Tester & SDK / JS / Papyrus Snippets"
            actions={
              <div className="dev-card__actions">
                {pgLatencyMs !== null && <span className="quiet-pill">{pgLatencyMs.toFixed(2)} ms RTT</span>}
                <button
                  type="button"
                  className="char-stage-btn"
                  disabled={pgBusy || !playgroundParseResult.ok || !pgMethod.trim()}
                  title="Runs the request 5 times sequentially and reports min/avg/p95/max RTT."
                  onClick={() => void handleBenchmarkPlayground()}
                >
                  Benchmark 5×
                </button>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={pgBusy || !playgroundParseResult.ok || !pgMethod.trim()}
                  onClick={() => void handleExecutePlayground()}
                >
                  <Icon name="play" size={13} /> {pgBusy ? "Running…" : "Execute Request"}
                </button>
              </div>
            }
          >
            <div className="workbench-grid">
              <div style={{ display: "grid", gap: "10px" }}>
                <div className="smart-filter-chips" role="group" aria-label="Quick bridge methods">
                  {(
                    [
                      "game.getPlayerSnapshot",
                      "game.getInventory",
                      "game.getSpells",
                      "game.getFavorites",
                      "game.getAlchemySnapshot",
                      "game.getEnchantingSnapshot",
                      "game.getBlacksmithSnapshot",
                      "game.getBarterSnapshot",
                      "game.getContainerSnapshot",
                      "game.getActiveBookSnapshot",
                      "ui.getSettings",
                      "ui.getPerformanceSnapshot",
                      "ui.getDeveloperSnapshot",
                      "ui.recoverInputState",
                    ] as const
                  ).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={"smart-chip" + (pgMethod === m ? " is-active" : "")}
                      onClick={() => {
                        setPgMethod(m);
                        if (m === "game.getInventory") setPgPayloadText('{\n  "limit": 12\n}');
                        else if (m === "ui.recoverInputState") setPgPayloadText('{\n  "restoreCameraControls": false\n}');
                        else setPgPayloadText("{}");
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                  <span className="eyebrow">METHOD NAME</span>
                  <input
                    type="text"
                    className="settings-mod-input"
                    value={pgMethod}
                    onChange={(e) => setPgMethod(e.currentTarget.value)}
                    placeholder="e.g. game.getPlayerSnapshot"
                  />
                </label>
                <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                  <span className="eyebrow">
                    JSON PAYLOAD {playgroundParseResult.ok ? "(VALID JSON)" : `(${playgroundParseResult.error})`}
                  </span>
                  <textarea
                    rows={5}
                    value={pgPayloadText}
                    onChange={(e) => setPgPayloadText(e.currentTarget.value)}
                    style={{
                      width: "100%",
                      fontFamily: "monospace",
                      fontSize: "12px",
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1px solid var(--sky-border)",
                      background: "rgba(8, 9, 12, 0.78)",
                      color: "var(--sky-text)",
                    }}
                  />
                </label>
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span className="eyebrow">RESPONSE JSON</span>
                    <button
                      type="button"
                      className="char-stage-btn char-stage-btn--sm"
                      onClick={() => {
                        if (navigator.clipboard) {
                          void navigator.clipboard.writeText(pgOutput);
                          setStatusNote("Copied Playground response JSON.");
                        }
                      }}
                    >
                      Copy Response
                    </button>
                  </div>
                  <pre className="dev-dom-repl__output" style={{ maxHeight: "220px", overflow: "auto", marginTop: "4px" }}>
                    {pgOutput}
                  </pre>
                  {benchmarkSummary && (
                    <p className="char-loadout-status-banner" style={{ marginTop: "6px" }}>
                      {benchmarkSummary}
                    </p>
                  )}
                </div>
                {pgHistory.length > 0 && (
                  <div className="dev-history-list">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span className="eyebrow">PLAYGROUND REQUEST HISTORY ({pgHistory.length}/15)</span>
                      <button type="button" className="dev-search-clear" onClick={() => setPgHistory([])}>
                        Clear
                      </button>
                    </div>
                    {pgHistory.map((item) => (
                      <div key={item.id} className="dev-history-item">
                        <span className={"dev-status-pill " + (item.ok ? "is-ok" : "is-error")}>
                          {item.ok ? "OK" : "ERR"}
                        </span>
                        <code>{item.method}</code>
                        <small>
                          {item.latencyMs.toFixed(2)} ms · {formatBytes(item.bytes)} · {item.time}
                        </small>
                        <button
                          type="button"
                          className="char-stage-btn char-stage-btn--sm"
                          onClick={() => {
                            setPgMethod(item.method);
                            setPgPayloadText(item.payloadText);
                            setPgOutput(item.responseText);
                            setPgLatencyMs(item.latencyMs);
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          className="char-stage-btn char-stage-btn--sm char-stage-btn--primary"
                          disabled={pgBusy}
                          onClick={() => {
                            setPgMethod(item.method);
                            setPgPayloadText(item.payloadText);
                            void handleExecutePlayground(item.method, item.payloadText);
                          }}
                        >
                          Replay
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gap: "10px", alignContent: "start" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                  <div className="dev-filter-group" role="tablist" aria-label="Snippet language">
                    {(
                      [
                        { id: "ts", label: "TypeScript SDK" },
                        { id: "js", label: "Vanilla JS" },
                        { id: "papyrus", label: "Papyrus Handler" },
                      ] as const
                    ).map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        role="tab"
                        aria-selected={pgSnippetTarget === lang.id}
                        className={"dev-filter-pill dev-filter-pill--compact" + (pgSnippetTarget === lang.id ? " is-active" : "")}
                        onClick={() => setPgSnippetTarget(lang.id)}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="char-stage-btn char-stage-btn--sm"
                    onClick={() => {
                      if (navigator.clipboard) {
                        void navigator.clipboard.writeText(playgroundSnippet);
                        setStatusNote(`Copied ${pgSnippetTarget.toUpperCase()} snippet for '${pgMethod}'.`);
                      }
                    }}
                  >
                    Copy Snippet
                  </button>
                </div>
                <pre className="dev-dom-repl__output" style={{ maxHeight: "340px", overflow: "auto" }}>
                  <code>{playgroundSnippet}</code>
                </pre>
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="ON-DEMAND TESFORM & PLUGIN OVERRIDE LOOKUP"
            title="Live Skyrim FormID & Record Inspector"
            actions={
              <div className="dev-card__actions">
                {formResult?.found && formResult.form && (
                  <button
                    type="button"
                    className="char-stage-btn"
                    onClick={() => {
                      if (navigator.clipboard && formResult.form) {
                        void navigator.clipboard.writeText(JSON.stringify(formResult.form, null, 2));
                        setStatusNote(`Copied record ${formResult.form.formId} JSON.`);
                      }
                    }}
                  >
                    Copy Record JSON
                  </button>
                )}
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={formBusy || !formQuery.trim()}
                  onClick={() => void handleInspectForm()}
                >
                  <Icon name="search" size={13} /> {formBusy ? "Looking up…" : "Inspect Form"}
                </button>
              </div>
            }
          >
            <div style={{ display: "grid", gap: "10px" }}>
              <div className="smart-filter-chips" role="group" aria-label="Quick FormID lookups">
                {(
                  [
                    { label: "Player Ref (0x14)", query: "0x00000014" },
                    { label: "Iron Ingot (0x5ACE4)", query: "0x0005ACE4" },
                    { label: "Gold (0x0F)", query: "0x0000000F" },
                    { label: "Lockpick (0x0A)", query: "0x0000000A" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.query}
                    type="button"
                    className={"smart-chip" + (formQuery === preset.query ? " is-active" : "")}
                    onClick={() => {
                      setFormQuery(preset.query);
                      void handleInspectForm(preset.query);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <input
                  type="text"
                  className="settings-mod-input"
                  style={{ flex: "1 1 280px" }}
                  aria-label="FormID or item/actor/spell name"
                  placeholder="Enter FormID (0x14, 5ACE4) or item/actor/spell name…"
                  value={formQuery}
                  onChange={(e) => setFormQuery(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleInspectForm(e.currentTarget.value);
                    }
                  }}
                />
              </div>
              {formResult?.found && formResult.form ? (
                <>
                  <div className="dev-metrics-row">
                    <span>
                      <small>FORM ID / TYPE</small>
                      <strong>
                        {formResult.form.formId} · {formResult.form.formType}
                      </strong>
                    </span>
                    <span>
                      <small>NAME / EDITOR ID</small>
                      <strong>
                        {formResult.form.name || "(Unnamed)"}{" "}
                        {formResult.form.editorId ? `(${formResult.form.editorId})` : ""}
                      </strong>
                    </span>
                    <span>
                      <small>ORIGIN PLUGIN → OVERRIDE</small>
                      <strong>
                        {formResult.form.sourcePlugin}
                        {formResult.form.lastOverridePlugin !== formResult.form.sourcePlugin
                          ? ` → ${formResult.form.lastOverridePlugin}`
                          : ""}
                      </strong>
                    </span>
                    <span>
                      <small>VALUE / WEIGHT / FLAGS</small>
                      <strong>
                        {formResult.form.value}g · {formResult.form.weight} wt
                        {formResult.form.isLight ? " · ESL" : ""}
                        {formResult.form.isDynamic ? " · Dynamic" : ""}
                      </strong>
                    </span>
                  </div>
                  {formResult.form.modelPath && (
                    <code className="dev-url">Model: {formResult.form.modelPath}</code>
                  )}
                  {formResult.form.actor && (
                    <div className="dev-metrics-row">
                      <span>
                        <small>ACTOR RACE / LEVEL</small>
                        <strong>
                          {formResult.form.actor.race} · Lv {formResult.form.actor.level}
                        </strong>
                      </span>
                      <span>
                        <small>CELL / POSITION</small>
                        <strong>
                          {formResult.form.actor.cell} ({formResult.form.actor.x}, {formResult.form.actor.y},{" "}
                          {formResult.form.actor.z})
                        </strong>
                      </span>
                    </div>
                  )}
                  {formResult.form.armor && (
                    <div className="dev-metrics-row">
                      <span>
                        <small>ARMOR RATING / SHIELD</small>
                        <strong>
                          AR {formResult.form.armor.armorRating} · {formResult.form.armor.isShield ? "Shield" : "Armor"}
                        </strong>
                      </span>
                      <span>
                        <small>BIPED SLOT MASK</small>
                        <strong>0x{formResult.form.armor.bipedSlotsMask.toString(16).toUpperCase()}</strong>
                      </span>
                    </div>
                  )}
                  {formResult.form.weapon && (
                    <div className="dev-metrics-row">
                      <span>
                        <small>BASE DAMAGE / CLASS</small>
                        <strong>
                          {formResult.form.weapon.attackDamage} DMG ·{" "}
                          {formResult.form.weapon.isBow
                            ? "Bow"
                            : formResult.form.weapon.isCrossbow
                              ? "Crossbow"
                              : "Melee/Staff"}
                        </strong>
                      </span>
                    </div>
                  )}
                  {formResult.form.keywords.length > 0 && (
                    <div className="dev-permissions-strip">
                      <small>KEYWORDS ({formResult.form.keywords.length}):</small>
                      <div className="dev-perm-chips">
                        {formResult.form.keywords.map((kw) => (
                          <code key={kw} className="dev-perm-chip">
                            {kw}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}
                  {formResult.matches && formResult.matches.length > 1 && (
                    <div className="dev-chip-row">
                      {formResult.matches.map((m) => (
                        <button
                          key={m.formId}
                          type="button"
                          className="smart-chip"
                          onClick={() => {
                            setFormQuery(m.formId);
                            void handleInspectForm(m.formId);
                          }}
                        >
                          {m.formId} · {m.name} ({m.formType})
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="dev-muted-inline">
                  {formResult?.message ?? "Inspect any loaded FormID, weapon, armor, ingot, NPC, or spell live in Skyrim."}
                </p>
              )}
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="SCHEMAVERSION 1 AUTHORING & LIVE VALIDATION"
            title="Visual manifest.json Builder & Schema Validator"
            actions={
              <div className="dev-card__actions">
                <span className={"dev-status-pill " + (manifestValidation.valid ? "is-ok" : "is-error")}>
                  {manifestValidation.valid ? "SCHEMA VALID" : `${manifestValidation.findings.filter((f) => f.severity === "error").length} ERROR(S)`}
                </span>
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  onClick={() => {
                    const formatted = JSON.stringify(builtManifest, null, 2);
                    if (navigator.clipboard) {
                      void navigator.clipboard.writeText(formatted);
                      setStatusNote(`Copied manifest.json for '${builtManifest.id}' (${mbRequests.length} permissions).`);
                    }
                  }}
                >
                  Copy manifest.json
                </button>
              </div>
            }
          >
            <div className="workbench-grid">
              <div style={{ display: "grid", gap: "10px", alignContent: "start" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
                  <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                    <span className="eyebrow">MOD ID</span>
                    <input
                      type="text"
                      className="settings-mod-input"
                      value={mbId}
                      onChange={(e) => setMbId(e.currentTarget.value)}
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                    <span className="eyebrow">VERSION</span>
                    <input
                      type="text"
                      className="settings-mod-input"
                      value={mbVersion}
                      onChange={(e) => setMbVersion(e.currentTarget.value)}
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                    <span className="eyebrow">DISPLAY NAME</span>
                    <input
                      type="text"
                      className="settings-mod-input"
                      value={mbName}
                      onChange={(e) => setMbName(e.currentTarget.value)}
                    />
                  </label>
                  <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                    <span className="eyebrow">HTML ENTRY</span>
                    <input
                      type="text"
                      className="settings-mod-input"
                      value={mbEntry}
                      onChange={(e) => setMbEntry(e.currentTarget.value)}
                    />
                  </label>
                </div>

                <div className="smart-filter-chips">
                  <button
                    type="button"
                    className={"smart-chip" + (mbAssetAccess ? " is-active" : "")}
                    onClick={() => setMbAssetAccess((v) => !v)}
                  >
                    assetAccess: {mbAssetAccess ? "TRUE" : "FALSE"}
                  </button>
                  <button
                    type="button"
                    className={"smart-chip" + (mbStorage ? " is-active" : "")}
                    onClick={() => setMbStorage((v) => !v)}
                  >
                    storage: {mbStorage ? "TRUE" : "FALSE"}
                  </button>
                </div>

                <div>
                  <span className="eyebrow">PAGEREQUEST PERMISSIONS ({mbRequests.length} SELECTED)</span>
                  <div className="smart-filter-chips" style={{ marginTop: "6px" }}>
                    {(
                      [
                        "ui.pageReady",
                        "ui.close",
                        "ui.setInputScope",
                        "ui.playSound",
                        "ui.getSettings",
                        "ui.updateSettings",
                        "ui.clearBridgeLog",
                        "ui.setModViewState",
                        "ui.evalInView",
                        "game.getPlayerSnapshot",
                        "game.subscribe",
                        "game.unsubscribe",
                        "game.getInventory",
                        "game.renameItem",
                      ] as const
                    ).map((perm) => {
                      const active = mbRequests.includes(perm);
                      return (
                        <button
                          key={perm}
                          type="button"
                          className={"smart-chip" + (active ? " is-active" : "")}
                          aria-pressed={active}
                          onClick={() =>
                            setMbRequests((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]))
                          }
                        >
                          {perm}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {manifestValidation.findings.length > 0 && (
                  <div className="dev-findings-list">
                    {manifestValidation.findings.map((f, idx) => (
                      <article key={`mb-${f.code}-${idx}`} className={`dev-finding-card is-${f.severity}`}>
                        <div className="dev-finding-card__top">
                          <span className={`dev-status-pill is-${f.severity}`}>{f.severity.toUpperCase()}</span>
                          <code>{f.code}</code>
                          <strong>{f.title}</strong>
                        </div>
                        <p>{f.detail}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <span className="eyebrow">GENERATED MANIFEST.JSON PREVIEW</span>
                <pre className="dev-dom-repl__output" style={{ marginTop: "6px", maxHeight: "340px", overflow: "auto" }}>
                  <code>{JSON.stringify(builtManifest, null, 2)}</code>
                </pre>
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="INSTANT RUNNABLE PACKAGE AUTHORING · USES MANIFEST BUILDER FIELDS ABOVE"
            title="Quick Mod Starter Scaffold Generator"
            actions={
              <div className="dev-card__actions">
                {activeScaffoldFile && (
                  <button
                    type="button"
                    className="char-stage-btn"
                    onClick={() => {
                      if (navigator.clipboard) {
                        void navigator.clipboard.writeText(activeScaffoldFile.content);
                        setStatusNote(`Copied ${activeScaffoldFile.path} (${activeScaffoldFile.content.length} chars).`);
                      }
                    }}
                  >
                    <Icon name="copy" size={13} /> Copy {activeScaffoldFile.path}
                  </button>
                )}
                <button
                  type="button"
                  className="char-stage-btn char-stage-btn--primary"
                  disabled={busy || !manifestValidation.valid}
                  onClick={async () => {
                    if (!native) {
                      setStatusNote(
                        `Preview mode: generated ${scaffoldFiles.length} file(s) for Data/SkyUltra/${builtManifest.id}/`,
                      );
                      return;
                    }
                    setBusy(true);
                    try {
                      const res = await bridge.request<{ exported: boolean; directory?: string; message?: string }>(
                        "ui.exportHudMod",
                        {
                          id: builtManifest.id,
                          files: scaffoldFiles.map((f) => ({ path: f.path, content: f.content })),
                        },
                      );
                      setStatusNote(res.message ?? (res.exported ? `Exported ${builtManifest.id}.` : "Export declined."));
                      if (res.exported) void refreshSnapshot(true);
                    } catch (err) {
                      setStatusNote(err instanceof Error ? err.message : String(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Icon name="download" size={13} /> Export Starter to Data/SkyUltra/
                </button>
              </div>
            }
          >
            <div className="dev-scaffold-bar">
              <div className="dev-filter-group" role="group" aria-label="Scaffold template">
                {(
                  [
                    { id: "interactive-panel", label: "Interactive Panel" },
                    { id: "hud-widget", label: "HUD Widget Overlay" },
                    { id: "papyrus-mod", label: "Papyrus + UI Bridge" },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={"dev-filter-pill dev-filter-pill--compact" + (scaffoldTemplate === tpl.id ? " is-active" : "")}
                    onClick={() => setScaffoldTemplate(tpl.id)}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <div className="dev-scaffold-tabs" role="tablist" aria-label="Scaffold files">
                {scaffoldFiles.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    role="tab"
                    aria-selected={activeScaffoldFile?.path === f.path}
                    className={"smart-chip" + (activeScaffoldFile?.path === f.path ? " is-active" : "")}
                    onClick={() => setSelectedScaffoldPath(f.path)}
                  >
                    {f.path}
                  </button>
                ))}
              </div>
            </div>
            {activeScaffoldFile && (
              <pre className="dev-dom-repl__output" style={{ marginTop: "10px", maxHeight: "300px", overflow: "auto" }}>
                <code>{activeScaffoldFile.content}</code>
              </pre>
            )}
          </SkyFrame>

          <SkyFrame
            eyebrow="ON-DEMAND CLIENT WEBVIEW STORAGE & VIEWPORT TELEMETRY"
            title={`WebView localStorage (${storageEntries.length} keys · ${formatBytes(storageTotalBytes)}) & Viewport`}
            actions={
              <div className="dev-card__actions">
                <button
                  type="button"
                  className="char-stage-btn"
                  disabled={storageEntries.length === 0}
                  onClick={() => {
                    if (navigator.clipboard) {
                      void navigator.clipboard.writeText(JSON.stringify(storageEntries, null, 2));
                      setStatusNote(`Copied ${storageEntries.length} localStorage entries as JSON.`);
                    }
                  }}
                >
                  Export Storage JSON
                </button>
                <button
                  type="button"
                  className="char-stage-btn"
                  onClick={() => {
                    const next = readWebViewStorageEntries();
                    setStorageEntries(next);
                    setStatusNote(`Scanned ${next.length} localStorage key(s).`);
                  }}
                >
                  <Icon name="rotate" size={13} /> Refresh Storage
                </button>
              </div>
            }
          >
            <div className="dev-metrics-row" style={{ marginBottom: "10px" }}>
              <span>
                <small>VIEWPORT SIZE</small>
                <strong>
                  {typeof window !== "undefined" ? `${window.innerWidth} × ${window.innerHeight}` : "—"}
                </strong>
              </span>
              <span>
                <small>DEVICE PIXEL RATIO</small>
                <strong>{typeof window !== "undefined" ? `${window.devicePixelRatio}x` : "—"}</strong>
              </span>
              <span>
                <small>LOCALSTORAGE USAGE</small>
                <strong>
                  {storageEntries.length} key(s) · {formatBytes(storageTotalBytes)}
                </strong>
              </span>
            </div>
            <div className="dev-filter-toolbar" style={{ marginBottom: "10px" }}>
              <label className="page-search dev-search-box" style={{ maxWidth: "100%" }}>
                <Icon name="search" size={15} />
                <input
                  aria-label="Filter localStorage keys"
                  placeholder="Filter by key or stored value…"
                  value={storageQuery}
                  onChange={(e) => setStorageQuery(e.currentTarget.value)}
                />
                {storageQuery && (
                  <button type="button" className="dev-search-clear" onClick={() => setStorageQuery("")}>
                    Clear
                  </button>
                )}
              </label>
            </div>
            <div className="dev-storage-grid">
              <div className="dev-storage-list">
                {filteredStorageEntries.length === 0 ? (
                  <p className="dev-muted-inline">No matching localStorage entries in this view.</p>
                ) : (
                  filteredStorageEntries.slice(0, 40).map((item) => (
                    <div
                      key={item.key}
                      className={"dev-storage-row" + (selectedStorageKey === item.key ? " is-selected" : "")}
                    >
                      <button
                        type="button"
                        className="dev-storage-row__btn"
                        onClick={() => setSelectedStorageKey(item.key)}
                      >
                        <code>{item.key}</code>
                        <small>{formatBytes(item.bytes)}</small>
                      </button>
                      <button
                        type="button"
                        className="dev-search-clear"
                        title={`Delete '${item.key}' from localStorage`}
                        onClick={() => {
                          window.localStorage?.removeItem(item.key);
                          setStorageEntries(readWebViewStorageEntries());
                          if (selectedStorageKey === item.key) setSelectedStorageKey("");
                          setStatusNote(`Removed localStorage key '${item.key}'.`);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
              <div className="dev-storage-preview">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                  <span className="eyebrow">
                    {activeStorageEntry ? `VALUE: ${activeStorageEntry.key}` : "SELECT A KEY TO INSPECT"}
                  </span>
                  {activeStorageEntry && (
                    <button
                      type="button"
                      className="char-stage-btn char-stage-btn--sm"
                      onClick={() => {
                        if (navigator.clipboard) {
                          void navigator.clipboard.writeText(activeStorageEntry.value);
                          setStatusNote(`Copied value of '${activeStorageEntry.key}'.`);
                        }
                      }}
                    >
                      Copy Value
                    </button>
                  )}
                </div>
                <pre className="dev-dom-repl__output" style={{ maxHeight: "220px", overflow: "auto", marginTop: "6px" }}>
                  <code>
                    {activeStorageEntry
                      ? (() => {
                          try {
                            return JSON.stringify(JSON.parse(activeStorageEntry.value), null, 2);
                          } catch {
                            return activeStorageEntry.value;
                          }
                        })()
                      : "Click any localStorage key on the left to inspect its formatted value."}
                  </code>
                </pre>
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="ACTIVE THEME COMPUTED STYLES · CLICK ANY TOKEN TO COPY"
            title="Live --sky-* CSS Theme Token Inspector"
            actions={
              <div className="dev-card__actions">
                {Object.keys(tokenOverrides).length > 0 && (
                  <button type="button" className="char-stage-btn" onClick={handleResetTokenOverrides}>
                    Reset Overrides ({Object.keys(tokenOverrides).length})
                  </button>
                )}
                <button type="button" className="char-stage-btn" onClick={() => setTokenTick((t) => t + 1)}>
                  <Icon name="rotate" size={13} /> Sample Tokens
                </button>
              </div>
            }
          >
            <div className="dev-token-override-row">
              <select
                className="settings-mod-input"
                aria-label="Select CSS token to override"
                value={tokenOverrideName}
                onChange={(e) => {
                  const name = e.currentTarget.value;
                  setTokenOverrideName(name);
                  const found = themeTokens.find((t) => t.name === name);
                  if (found) setTokenOverrideValue(found.value);
                }}
              >
                {themeTokens.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                className="settings-mod-input"
                aria-label="CSS token override value"
                placeholder="e.g. #e8b059 or 10px"
                value={tokenOverrideValue}
                onChange={(e) => setTokenOverrideValue(e.currentTarget.value)}
              />
              <button type="button" className="char-stage-btn char-stage-btn--primary" onClick={handleApplyTokenOverride}>
                Apply Live Override
              </button>
              <button type="button" className="char-stage-btn" onClick={handleResetTokenOverrides}>
                Reset
              </button>
            </div>
            <div className="token-swatch-grid">
              {themeTokens.map((tok) => {
                const isColor = /^(#|rgb|hsl|oklch|color)/i.test(tok.value);
                return (
                  <button
                    key={tok.name}
                    type="button"
                    className="token-swatch"
                    title={`Click to copy var(${tok.name})`}
                    onClick={() => {
                      const expr = `var(${tok.name})`;
                      if (navigator.clipboard) {
                        void navigator.clipboard.writeText(expr);
                        setStatusNote(`Copied ${expr} (${tok.value})`);
                      }
                    }}
                  >
                    <span
                      className="token-swatch__chip"
                      style={{ background: isColor ? tok.value : "color-mix(in srgb, var(--sky-accent) 22%, transparent)" }}
                    />
                    <span style={{ display: "grid", minWidth: 0 }}>
                      <code>{tok.name}</code>
                      <small style={{ color: "var(--sky-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {tok.value}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="REUSABLE COLOR WHEEL COMPONENT & LIVE ACCENT SANDBOX"
            title="SkyColorWheel & Live --sky-accent CSS Sandbox"
            actions={
              <button
                type="button"
                className="char-stage-btn char-stage-btn--primary"
                onClick={() => {
                  const snippet = `<SkyColorWheel mode="inline" size={156} label="Accent" value="${sandboxColor}" onChange={setColor} />`;
                  if (navigator.clipboard) {
                    void navigator.clipboard.writeText(snippet);
                    setStatusNote(`Copied ${snippet}`);
                  }
                }}
              >
                <Icon name="copy" size={13} /> Copy JSX
              </button>
            }
          >
            <div className="workbench-color-sandbox">
              <SkyColorWheel
                mode="inline"
                size={156}
                label="Interactive --sky-accent Wheel"
                value={sandboxColor}
                onChange={setSandboxColor}
              />
              <div
                className="workbench-color-sandbox__preview"
                style={{ "--sky-accent": sandboxColor } as React.CSSProperties}
              >
                <span className="eyebrow" style={{ color: sandboxColor }}>
                  LIVE MODDER TOKEN PREVIEW · {sandboxColor.toUpperCase()}
                </span>
                <p>
                  Changes from <code>SkyColorWheel</code> drive custom accents immediately over transparent GPU surfaces or
                  mod panels via CSS variables.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
                  <SkyColorWheel
                    mode="popover"
                    size={146}
                    label="Compact Popover Mode"
                    value={sandboxColor}
                    onChange={setSandboxColor}
                  />
                  <button
                    type="button"
                    className="char-stage-btn char-stage-btn--primary"
                    style={{
                      background: `linear-gradient(180deg, color-mix(in srgb, ${sandboxColor} 88%, #fff), ${sandboxColor})`,
                      borderColor: sandboxColor,
                      color: "#0b111c",
                    }}
                    onClick={() => setStatusNote(`Applied sample accent ${sandboxColor.toUpperCase()} in sandbox.`)}
                  >
                    <Icon name="palette" size={13} /> Sample Accent CTA
                  </button>
                </div>
                <div style={{ "--sky-accent": sandboxColor, display: "grid", gap: "10px", marginTop: "6px" } as React.CSSProperties}>
                  <SkyRangeSlider
                    label="Precision Instrument Slider (SkyRangeSlider)"
                    min={50}
                    max={150}
                    step={5}
                    unit="%"
                    value={sandboxSlider}
                    onValueChange={setSandboxSlider}
                  />
                  <SkySlider
                    aria-label="Compact SkySlider fixture"
                    min={50}
                    max={150}
                    value={sandboxSlider}
                    onChange={(e) => setSandboxSlider(Number(e.currentTarget.value))}
                  />
                </div>
              </div>
            </div>
          </SkyFrame>

          <SkyFrame
            eyebrow="EXPORTED @skyultra/ui ICONOGRAPHY & ARMORY SLOT PLATES · CLICK TO COPY JSX"
            title="@skyultra/ui Sculpted Icons & Armory Slots"
          >
            <div className="workshop-icons-showcase">
              <div className="workshop-equipment-showcase" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", display: "grid", gap: "10px" }}>
                <SkyEquipmentSlot variant="plate" slotKind="body" slot="Body" item="Nordic Cuirass" enchanted />
                <SkyEquipmentSlot variant="plate" slotKind="cape" slot="Cape" bipedSlot="46" item="Traveler Cloak" />
                <SkyEquipmentSlot variant="plate" slotKind="lantern" slot="Lantern" bipedSlot="49" item="Iron Lantern" enchanted />
              </div>
              <div className="workshop-glyph-grid">
                {skyEquipmentSlotIds.map((slotId) => (
                  <button
                    key={slotId}
                    type="button"
                    className="workshop-icon-chip workshop-icon-chip--glyph"
                    title={`Copy <SkyEquipmentGlyph slot="${slotId}" size={28} />`}
                    onClick={() => {
                      const snippet = `<SkyEquipmentGlyph slot="${slotId}" size={28} />`;
                      if (navigator.clipboard) {
                        void navigator.clipboard.writeText(snippet);
                        setStatusNote(`Copied ${snippet}`);
                      }
                    }}
                  >
                    <span className="workshop-icon-chip__well">
                      <SkyEquipmentGlyph slot={slotId} size={24} />
                    </span>
                    <code>{slotId}</code>
                  </button>
                ))}
              </div>
              <div className="workshop-icon-grid">
                {skyIconNames.map((iconName) => (
                  <button
                    key={iconName}
                    type="button"
                    className="workshop-icon-chip"
                    title={`Copy <SkyIcon name="${iconName}" size={18} />`}
                    onClick={() => {
                      const snippet = `<SkyIcon name="${iconName}" size={18} />`;
                      if (navigator.clipboard) {
                        void navigator.clipboard.writeText(snippet);
                        setStatusNote(`Copied ${snippet}`);
                      }
                    }}
                  >
                    <span className="workshop-icon-chip__well">
                      <SkyIcon name={iconName} size={17} />
                    </span>
                    <code>{iconName}</code>
                  </button>
                ))}
              </div>
            </div>
          </SkyFrame>
        </div>
      )}
    </div>
  );
}
