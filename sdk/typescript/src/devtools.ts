import { getSkyWebView, type JsonValue, type SkyUltraRequestOptions, type SkyWebViewAPI } from './index.js';

export const skyUltraDevToolsMethods = [
  'ui.getDeveloperSnapshot',
  'ui.reloadModViews',
  'ui.exportHudMod',
  'ui.manageDiagnosticSample',
  'ui.manageModRuntime',
  'ui.clearBridgeLog',
  'ui.setModViewState',
  'ui.evalInView',
  'ui.recoverInputState',
  'ui.manageCaches',
  'ui.inspectForm',
  'ui.getRuntimeLogTail',
] as const;

export type SkyUltraDevToolsMethod = (typeof skyUltraDevToolsMethods)[number];

export interface SkyUltraDiagnosticFinding {
  severity: 'error' | 'warning' | 'info';
  code: string;
  title: string;
  detail: string;
  fixSnippet?: string;
}

export interface SkyUltraBridgeQueueStats {
  capacity: number;
  byteLimit: number;
  pending: number;
  controlPending: number;
  inFlight: number;
  bytes: number;
  rejected: number;
  delivered: number;
  cancelled: number;
  coalesced: number;
  oldestMs: number;
  maxDispatchMs: number;
}

export interface SkyUltraDeveloperViewRecord {
  handle: number;
  viewId: number;
  configId: string;
  modId: string;
  engine: string;
  layer: 'hud' | 'panel';
  visible: boolean;
  transparent: boolean;
  clickThrough: boolean;
  modal: boolean;
  width: number;
  height: number;
  fpsLimit: number;
  inputScopeDepth: number;
  pendingRequests: number;
  surfaceBytes: number;
  allowedMethods: string[];
  initialUrl: string;
  eventQueue?: SkyUltraBridgeQueueStats;
  responseQueue?: SkyUltraBridgeQueueStats;
  resources?: SkyUltraDeveloperModRecord['resources'];
  suspended?: boolean;
  recovery?: {
    rendererCrashes: number; contextLosses: number; recoveryAttempts: number; stalledBatches: number;
    recovering: boolean; recoveryBlocked: boolean; crashReportsEnabled: boolean; lastFailure: string;
  };
}

export interface SkyUltraDeveloperBridgeEntry {
  seq: number;
  timeMs: number;
  viewId: number;
  modId: string;
  kind: 'request' | 'event' | 'cancel' | 'permission-denied' | 'error' | 'dev-probe';
  method: string;
  status: 'ok' | 'error' | 'denied' | 'pending';
  durationMs: number;
  payloadBytes: number;
  message?: string;
}

export interface SkyUltraDeveloperModRecord {
  id: string;
  name: string;
  version: string;
  folderName: string;
  registered: boolean;
  manifestValid: boolean;
  manifestError?: string;
  entry: string;
  entryExists: boolean;
  hudExists: boolean;
  assetCount: number;
  totalAssetBytes: number;
  missingAssets: string[];
  storage: boolean;
  assetAccess: boolean;
  networkHosts: string[];
  pageRequests: string[];
  activeViewCount: number;
  estimatedSurfaceBytes: number;
  bridgeRequestCount: number;
  bridgeErrorCount: number;
  deniedPermissionCount: number;
  hotReloadCount: number;
  findings: SkyUltraDiagnosticFinding[];
  resources?: {
    maxViews: number; views: number; surfaceByteLimit: number; reservedSurfaceBytes: number;
    messageLimit: number; messageByteLimit: number; eventCount: number; eventBytes: number;
    replyCount: number; replyBytes: number; rejected: number; suspended: boolean;
  };
}

export interface SkyUltraSkyrimMenuRecord {
  name: string;
  depth: number;
  pausesGame: boolean;
  modal: boolean;
  usesCursor: boolean;
  usesMenuContext: boolean;
  inventoryItemMenu: boolean;
}

export interface SkyUltraSkyrimDiagnostics {
  gameSessionActive: boolean;
  gamePaused: boolean;
  modalMenuOpen: boolean;
  hasInteractiveView: boolean;
  worldPausedBySkyUltra: boolean;
  activeReplacement: string;
  openMenus: SkyUltraSkyrimMenuRecord[];
  inputContextStack: string[];
  controls: {
    wheelZoom: boolean;
    povSwitch: boolean;
    movement: boolean;
    looking: boolean;
    activate: boolean;
    fighting: boolean;
    menu: boolean;
    ignoreKeyboardMouse: boolean;
    textEntryCount: number;
  };
  camera: {
    state: string;
    worldFov: number;
    firstPersonFov: number;
    isFirstPerson: boolean;
    isThirdPerson: boolean;
    isFreeCamera: boolean;
  };
  playerControls: {
    setupHeldStatesForRelease: boolean;
    fovSlideMode: boolean;
    autoMove: boolean;
    blockPlayerInput: boolean;
    activateHeld: boolean;
    togglePovHeld: boolean;
    attackBlockHeld: boolean;
    suppressedMouseMask: number;
  };
  inventory3d: {
    enableUserInput: boolean;
    startedZoom: boolean;
    zoomProgress?: number;
    hasLoadTask?: boolean;
    loadedModelCount: number;
    locked?: boolean;
  };
}

export interface SkyUltraDeveloperSubscriptionRecord {
  handle: number;
  viewId: number;
  modId: string;
  scope: 'hud' | 'full';
  intervalMs: number;
  topics: string[];
  lastSequence: number;
  needsCatchup: boolean;
}

export interface SkyUltraDeveloperHotkeyBinding {
  keyboard: string[];
  gamepad: string[];
  vr: string[];
}

export interface SkyUltraDeveloperHotkeySnapshot {
  menu: SkyUltraDeveloperHotkeyBinding;
  virtualKeyboard: SkyUltraDeveloperHotkeyBinding;
  mods: Array<SkyUltraDeveloperHotkeyBinding & { modId: string }>;
}

export interface SkyUltraHotkeyConflict {
  device: 'keyboard' | 'gamepad' | 'vr';
  chord: string;
  owners: string[];
}

export interface SkyUltraDeveloperCacheSnapshot {
  itemRamEntries: number;
  actorRamEntries: number;
  activePreviewStages: number;
  pendingExports: number;
  pendingWorkers: number;
  diskScanned: boolean;
  itemDiskFiles: number;
  itemDiskBytes: number;
  actorDiskFiles: number;
  actorDiskBytes: number;
  memoryHits: number;
  diskHits: number;
  urlHits: number;
  gpuCaptures: number;
  avx2Active: boolean;
}

export interface SkyUltraManageCachesResult {
  ok: boolean;
  action: 'inspect' | 'clear-item-thumbnails' | 'clear-actor-portraits' | 'invalidate-game-data';
  removedCount: number;
  message?: string;
  caches: SkyUltraDeveloperCacheSnapshot;
}

export interface SkyUltraInspectedFormRecord {
  formId: string;
  formIdDec: number;
  formType: string;
  name: string;
  editorId: string;
  sourcePlugin: string;
  lastOverridePlugin: string;
  isDynamic: boolean;
  isLight: boolean;
  value: number;
  weight: number;
  modelPath: string;
  keywords: string[];
  armor?: {
    armorRating: number;
    bipedSlotsMask: number;
    isShield: boolean;
  };
  weapon?: {
    attackDamage: number;
    isBow: boolean;
    isCrossbow: boolean;
  };
  actor?: {
    race: string;
    level: number;
    cell: string;
    x: number;
    y: number;
    z: number;
  };
}

export interface SkyUltraFormInspectionResult {
  found: boolean;
  query: string;
  matches?: Array<{
    formId: string;
    formType: string;
    name: string;
    editorId: string;
  }>;
  form?: SkyUltraInspectedFormRecord | null;
  message?: string;
}

export interface SkyUltraRuntimeLogTailResult {
  available: boolean;
  path: string;
  fileBytes: number;
  totalTailLines: number;
  lines: string[];
  message?: string;
}

export interface SkyUltraRecoverInputResult {
  recovered: boolean;
  actions: string[];
  message?: string;
  skyrimState?: SkyUltraSkyrimDiagnostics;
}

export interface SkyUltraBridgeMethodStat {
  method: string;
  calls: number;
  okCount: number;
  errorCount: number;
  deniedCount: number;
  avgMs: number;
  maxMs: number;
  totalBytes: number;
}

export type SkyUltraModScaffoldTemplate = 'hud-widget' | 'interactive-panel' | 'papyrus-mod';

export interface SkyUltraModScaffoldFile {
  path: string;
  language: 'json' | 'html' | 'javascript' | 'papyrus';
  content: string;
}

export interface SkyUltraModScaffoldInput {
  id: string;
  name: string;
  version?: string;
  entry?: string;
  template: SkyUltraModScaffoldTemplate;
  pageRequests?: readonly string[];
  storage?: boolean;
  assetAccess?: boolean;
}

export interface SkyUltraDeveloperSnapshot {
  available: boolean;
  capturedAtMs: number;
  auditPending?: boolean;
  auditUpdatedAtMs?: number;
  processWorkingSetBytes: number;
  processPrivateBytes: number;
  hotReloadEnabled: boolean;
  hotReloadTotalCount: number;
  lastReloadedMod: string;
  hostGpuMs: number;
  compositorGpuMs: number;
  callbackCpuMs: number;
  frameCount: number;
  activeSubscriptionCount: number;
  views: SkyUltraDeveloperViewRecord[];
  mods: SkyUltraDeveloperModRecord[];
  bridgeLog: SkyUltraDeveloperBridgeEntry[];
  skyrimState?: SkyUltraSkyrimDiagnostics;
  subscriptions?: SkyUltraDeveloperSubscriptionRecord[];
  hotkeys?: SkyUltraDeveloperHotkeySnapshot;
  caches?: SkyUltraDeveloperCacheSnapshot;
}

export interface SkyUltraReloadModResult {
  reloaded: boolean;
  reloadedViewCount: number;
  hotReloadEnabled: boolean;
  message?: string;
}

export const skyUltraModRuntimeActions = ['suspend', 'resume', 'unload'] as const;
export type SkyUltraModRuntimeAction = typeof skyUltraModRuntimeActions[number];
export interface SkyUltraModRuntimeResult {
  accepted: boolean; modId?: string; action?: SkyUltraModRuntimeAction; affectedViews?: number; message?: string;
}
export function manageSkyUltraModRuntime(
  modId: string, action: SkyUltraModRuntimeAction,
  bridge: SkyWebViewAPI = getSkyWebView(), options?: SkyUltraRequestOptions,
): Promise<SkyUltraModRuntimeResult> {
  if (typeof modId !== 'string' || !modId.trim()) throw new TypeError('Expected a mod ID.');
  if (!skyUltraModRuntimeActions.includes(action)) throw new TypeError('Unsupported mod runtime action.');
  return bridge.request<SkyUltraModRuntimeResult>('ui.manageModRuntime', { modId: modId.trim(), action }, options);
}

export interface SkyUltraDiagnosticSampleResult {
  accepted: boolean;
  action: 'deploy-broken' | 'repair-and-reload' | 'remove';
  modId: string;
  viewHandle?: number;
  message?: string;
}

/** Pure diagnostic analyzer for mod records + recent bridge entries (usable both client-side and in tests). */
export function diagnoseSkyUltraModRecord(
  mod: Omit<SkyUltraDeveloperModRecord, 'findings'>,
  bridgeLog: readonly SkyUltraDeveloperBridgeEntry[] = [],
): SkyUltraDiagnosticFinding[] {
  const findings: SkyUltraDiagnosticFinding[] = [];
  if (!mod.manifestValid) {
    findings.push({
      severity: 'error',
      code: 'MANIFEST_INVALID',
      title: 'Manifest schema validation failed',
      detail: mod.manifestError || `Data/SkyUltra/${mod.folderName}/manifest.json could not be parsed as schemaVersion 1.`,
      fixSnippet: `{\n  "schemaVersion": 1,\n  "id": "${mod.folderName.replace(/[^a-z0-9._-]/gi, '_').toLowerCase()}",\n  "name": "${mod.name || mod.folderName}",\n  "version": "0.1.0",\n  "entry": "index.html",\n  "permissions": {\n    "storage": false,\n    "assetAccess": true,\n    "networkHosts": [],\n    "pageRequests": ["ui.pageReady"]\n  }\n}`,
    });
    return findings;
  }

  if (!mod.entryExists) {
    findings.push({
      severity: 'error',
      code: 'ENTRY_MISSING',
      title: `Missing entry document '${mod.entry}'`,
      detail: `manifest.json points to '${mod.entry}', but that file does not exist inside Data/SkyUltra/${mod.folderName}/.`,
      fixSnippet: `"entry": "index.html"`,
    });
  }

  for (const missing of mod.missingAssets) {
    findings.push({
      severity: 'error',
      code: 'ASSET_MISSING',
      title: `Broken package asset reference '${missing}'`,
      detail: `HTML/CSS inside '${mod.id}' references '${missing}', which is missing from the mod package.`,
      fixSnippet: `Verify '${missing}' is copied into public/ or dist/ during vite build.`,
    });
  }

  if (!mod.pageRequests.includes('ui.pageReady')) {
    findings.push({
      severity: 'warning',
      code: 'MISSING_PAGE_READY_PERMISSION',
      title: "Missing 'ui.pageReady' in permissions.pageRequests",
      detail: 'Views should declare and invoke ui.pageReady after first paint so SkyUltra knows startup succeeded without blank-frame stalls.',
      fixSnippet: `"pageRequests": [\n  "ui.pageReady",\n  "game.subscribe"\n]`,
    });
  }

  const deniedMethods = new Set<string>();
  for (const entry of bridgeLog) {
    if (
      entry.modId === mod.id &&
      (entry.kind === 'permission-denied' || entry.status === 'denied') &&
      entry.method &&
      !mod.pageRequests.includes(entry.method)
    ) {
      deniedMethods.add(entry.method);
    }
  }
  if (deniedMethods.size > 0) {
    const merged = Array.from(new Set([...mod.pageRequests, ...deniedMethods]));
    findings.push({
      severity: 'error',
      code: 'PERMISSION_DENIED_RUNTIME',
      title: `Blocked bridge request(s): ${Array.from(deniedMethods).join(', ')}`,
      detail: `At runtime, '${mod.id}' called ${Array.from(deniedMethods).join(', ')} without declaring it in manifest.json permissions.pageRequests.`,
      fixSnippet: `"permissions": {\n  "pageRequests": ${JSON.stringify(merged, null, 2).replace(/\n/g, '\n  ')}\n}`,
    });
  }

  if (mod.totalAssetBytes > 1024 * 1024 * 1024) {
    findings.push({
      severity: 'warning',
      code: 'LARGE_ASSET_FOOTPRINT',
      title: 'Large package asset footprint (> 1 GB)',
      detail: `Package contains ${(mod.totalAssetBytes / (1024 * 1024)).toFixed(1)} MB across ${mod.assetCount} files. This is an advisory package-size warning, not a browser storage quota. Check which assets are actually loaded at startup.`,
    });
  }

  if (findings.length === 0) {
    findings.push({
      severity: 'info',
      code: 'HEALTHY',
      title: 'All manifest, asset & bridge checks passed',
      detail: `${mod.id} v${mod.version} passed static package validation and has zero runtime permission denials.`,
    });
  }
  return findings;
}

const RESERVED_HOST_OUTPUT_FOLDERS = new Set([
  'actors',
  'items',
  'exports',
  'screenshots',
  'cache',
  'logs',
]);

export async function readSkyUltraDeveloperSnapshot(
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions & { forceAudit?: boolean },
): Promise<SkyUltraDeveloperSnapshot> {
  const payload: Record<string, JsonValue> = options?.forceAudit ? { forceAudit: true } : {};
  const raw = await bridge.request<SkyUltraDeveloperSnapshot>('ui.getDeveloperSnapshot', payload, options);
  if (!raw || typeof raw !== 'object' || typeof raw.available !== 'boolean') {
    throw new Error('Invalid developer snapshot response.');
  }
  const bridgeLog = Array.isArray(raw.bridgeLog) ? raw.bridgeLog : [];
  const mods = (Array.isArray(raw.mods) ? raw.mods : [])
    .filter((mod) => {
      const folderKey = String(mod.folderName || mod.id || '').trim().toLowerCase();
      if (!mod.manifestValid && !mod.entryExists && RESERVED_HOST_OUTPUT_FOLDERS.has(folderKey)) {
        return false;
      }
      return true;
    })
    .map((mod) => ({
      ...mod,
      findings:
        Array.isArray(mod.findings) && mod.findings.length > 0
          ? mod.findings
          : diagnoseSkyUltraModRecord(mod, bridgeLog),
    }));
  return {
    ...raw,
    views: Array.isArray(raw.views) ? raw.views : [],
    mods,
    bridgeLog,
  };
}

export async function reloadSkyUltraModViews(
  params: { modId?: string; setHotReloadWatcher?: boolean },
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraReloadModResult> {
  const payload: Record<string, JsonValue> = {};
  if (typeof params.modId === 'string' && params.modId.trim()) {
    payload.modId = params.modId.trim();
  }
  if (typeof params.setHotReloadWatcher === 'boolean') {
    payload.setHotReloadWatcher = params.setHotReloadWatcher;
  }
  return bridge.request<SkyUltraReloadModResult>('ui.reloadModViews', payload, options);
}

export async function manageSkyUltraDiagnosticSample(
  action: 'deploy-broken' | 'repair-and-reload' | 'remove',
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraDiagnosticSampleResult> {
  if (!['deploy-broken', 'repair-and-reload', 'remove'].includes(action)) {
    throw new Error(`Unknown diagnostic sample action '${String(action)}'.`);
  }
  return bridge.request<SkyUltraDiagnosticSampleResult>('ui.manageDiagnosticSample', { action }, options);
}

export interface SkyUltraClearBridgeLogResult {
  cleared: boolean;
  removed?: number;
  remaining?: number;
}

export function clearSkyUltraBridgeLog(
  modId?: string,
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraClearBridgeLogResult> {
  const payload: Record<string, JsonValue> = {};
  if (typeof modId === 'string' && modId.trim()) {
    payload.modId = modId.trim();
  }
  return bridge.request<SkyUltraClearBridgeLogResult>('ui.clearBridgeLog', payload, options);
}

export interface SkyUltraModViewStateInput {
  viewId: number;
  visible?: boolean;
  focused?: boolean;
  reload?: boolean;
}

export interface SkyUltraModViewStateResult {
  updated: boolean;
  viewId?: number;
  visible?: boolean;
  focused?: boolean;
  message?: string;
}

export function setSkyUltraModViewState(
  input: SkyUltraModViewStateInput,
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraModViewStateResult> {
  if (!input || !Number.isInteger(input.viewId) || input.viewId <= 0) {
    throw new TypeError('A positive numeric viewId is required.');
  }
  const payload: Record<string, JsonValue> = { viewId: input.viewId };
  if (typeof input.visible === 'boolean') payload.visible = input.visible;
  if (typeof input.focused === 'boolean') payload.focused = input.focused;
  if (typeof input.reload === 'boolean') payload.reload = input.reload;
  return bridge.request<SkyUltraModViewStateResult>('ui.setModViewState', payload, options);
}

export interface SkyUltraViewProbeInput {
  viewId?: number;
  eventName?: string;
  payload?: JsonValue;
}

export interface SkyUltraViewProbeResult {
  accepted: boolean;
  dispatched: boolean;
  viewId?: number;
  eventName?: string;
  message?: string;
}

export function runSkyUltraViewProbe(
  input: SkyUltraViewProbeInput,
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraViewProbeResult> {
  const payload: Record<string, JsonValue> = {};
  if (typeof input?.viewId === 'number' && Number.isInteger(input.viewId) && input.viewId > 0) {
    payload.viewId = input.viewId;
  }
  if (typeof input?.eventName === 'string' && input.eventName.trim()) {
    payload.eventName = input.eventName.trim().slice(0, 128);
  }
  if (input?.payload !== undefined) {
    payload.payload = input.payload;
  }
  return bridge.request<SkyUltraViewProbeResult>('ui.evalInView', payload, options);
}

/** Generate ready-to-paste TypeScript SDK, Vanilla JS, or Papyrus snippets for a bridge call. */
export function generateSkyUltraBridgeCallSnippet(
  target: 'ts' | 'js' | 'papyrus',
  method: string,
  payload: JsonValue = {},
): string {
  const serialized = JSON.stringify(payload ?? {}, null, 2);
  const compact = JSON.stringify(payload ?? {});
  if (target === 'js') {
    return `const result = await window.SkyWebView.request(${JSON.stringify(method)}, ${serialized});\nconsole.log(result);`;
  }
  if (target === 'papyrus') {
    const escaped = compact.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `Event OnSkyUltraRequest(Int viewHandle, String requestId, String methodName, String paramsJson)\n    If methodName == "${method}"\n        SkyUltraNative.CompletePageRequest(viewHandle, requestId, True, "${escaped}", "")\n    EndIf\nEndEvent`;
  }
  return `import { getSkyWebView } from '@skyultra/sdk';\n\nconst bridge = getSkyWebView();\nconst result = await bridge.request(${JSON.stringify(method)}, ${serialized});`;
}

/** Recover stale ControlMap/PlayerControls/Inventory3DManager gameplay input state after overlay exit. */
export function recoverSkyUltraInputState(
  input: { restoreCameraControls?: boolean } = {},
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraRecoverInputResult> {
  return bridge.request<SkyUltraRecoverInputResult>(
    'ui.recoverInputState',
    { restoreCameraControls: Boolean(input?.restoreCameraControls) },
    options,
  );
}

/** Inspect or purge native thumbnail/portrait caches and force a shared game-data snapshot refresh. */
export function manageSkyUltraCaches(
  input: {
    action: 'inspect' | 'clear-item-thumbnails' | 'clear-actor-portraits' | 'invalidate-game-data';
    clearDisk?: boolean;
  },
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraManageCachesResult> {
  if (!input || !['inspect', 'clear-item-thumbnails', 'clear-actor-portraits', 'invalidate-game-data'].includes(input.action)) {
    throw new TypeError('Unsupported cache management action.');
  }
  return bridge.request<SkyUltraManageCachesResult>(
    'ui.manageCaches',
    {
      action: input.action,
      clearDisk: input.clearDisk !== false,
    },
    options,
  );
}

/** Look up any loaded Skyrim TESForm by hex/decimal FormID or by player inventory/spell/actor name. */
export function inspectSkyUltraForm(
  query: string,
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraFormInspectionResult> {
  if (typeof query !== 'string' || !query.trim()) {
    throw new TypeError('A non-empty FormID or name query is required.');
  }
  return bridge.request<SkyUltraFormInspectionResult>('ui.inspectForm', { query: query.trim() }, options);
}

/** Read a bounded tail of Skyrim's runtime SkyUltra.log on demand. */
export function readSkyUltraRuntimeLogTail(
  input: { maxLines?: number; level?: 'all' | 'warn' | 'error'; query?: string } = {},
  bridge: SkyWebViewAPI = getSkyWebView(),
  options?: SkyUltraRequestOptions,
): Promise<SkyUltraRuntimeLogTailResult> {
  const payload: Record<string, JsonValue> = {
    maxLines: typeof input?.maxLines === 'number' && Number.isFinite(input.maxLines)
      ? Math.max(10, Math.min(400, Math.trunc(input.maxLines)))
      : 120,
    level: input?.level && ['all', 'warn', 'error'].includes(input.level) ? input.level : 'all',
  };
  if (typeof input?.query === 'string' && input.query.trim()) {
    payload.query = input.query.trim();
  }
  return bridge.request<SkyUltraRuntimeLogTailResult>('ui.getRuntimeLogTail', payload, options);
}

/** Detect duplicate key/button chords across SkyUltra menu, virtual keyboard, and registered mod hotkeys. */
export function detectSkyUltraHotkeyConflicts(
  hotkeys?: SkyUltraDeveloperHotkeySnapshot | null,
): SkyUltraHotkeyConflict[] {
  if (!hotkeys) return [];
  const buckets = new Map<string, { device: 'keyboard' | 'gamepad' | 'vr'; chord: string; owners: string[] }>();
  const addOwner = (owner: string, binding?: SkyUltraDeveloperHotkeyBinding) => {
    if (!binding) return;
    for (const device of ['keyboard', 'gamepad', 'vr'] as const) {
      const tokens = Array.isArray(binding[device])
        ? binding[device].map((t) => String(t).trim()).filter(Boolean)
        : [];
      if (tokens.length === 0) continue;
      const sortedNorm = [...tokens].map((t) => t.toLowerCase()).sort();
      const mapKey = `${device}:${sortedNorm.join('+')}`;
      const displayChord = [...tokens].sort().join(' + ');
      let entry = buckets.get(mapKey);
      if (!entry) {
        entry = { device, chord: displayChord, owners: [] };
        buckets.set(mapKey, entry);
      }
      if (!entry.owners.includes(owner)) {
        entry.owners.push(owner);
      }
    }
  };
  addOwner('SkyUltra Main Menu', hotkeys.menu);
  addOwner('Virtual Keyboard', hotkeys.virtualKeyboard);
  if (Array.isArray(hotkeys.mods)) {
    for (const modHk of hotkeys.mods) {
      if (modHk?.modId) addOwner(modHk.modId, modHk);
    }
  }
  const conflicts: SkyUltraHotkeyConflict[] = [];
  for (const item of buckets.values()) {
    if (item.owners.length > 1) {
      conflicts.push(item);
    }
  }
  conflicts.sort((a, b) => a.device.localeCompare(b.device) || a.chord.localeCompare(b.chord));
  return conflicts;
}

/** Aggregate per-method latency, volume, and error breakdown from bridge telemetry entries. */
export function summarizeSkyUltraBridgeMethods(
  entries: readonly SkyUltraDeveloperBridgeEntry[],
): SkyUltraBridgeMethodStat[] {
  const buckets = new Map<
    string,
    {
      calls: number;
      okCount: number;
      errorCount: number;
      deniedCount: number;
      totalMs: number;
      maxMs: number;
      totalBytes: number;
    }
  >();
  for (const entry of entries) {
    const method = entry.method || '(unknown)';
    let row = buckets.get(method);
    if (!row) {
      row = { calls: 0, okCount: 0, errorCount: 0, deniedCount: 0, totalMs: 0, maxMs: 0, totalBytes: 0 };
      buckets.set(method, row);
    }
    row.calls += 1;
    if (entry.status === 'ok') row.okCount += 1;
    else if (entry.status === 'denied') row.deniedCount += 1;
    else if (entry.status === 'error') row.errorCount += 1;
    const ms = Number.isFinite(entry.durationMs) && entry.durationMs >= 0 ? entry.durationMs : 0;
    row.totalMs += ms;
    if (ms > row.maxMs) row.maxMs = ms;
    row.totalBytes += Number.isFinite(entry.payloadBytes) && entry.payloadBytes > 0 ? entry.payloadBytes : 0;
  }
  const out: SkyUltraBridgeMethodStat[] = [];
  for (const [method, row] of buckets.entries()) {
    out.push({
      method,
      calls: row.calls,
      okCount: row.okCount,
      errorCount: row.errorCount,
      deniedCount: row.deniedCount,
      avgMs: Math.round((row.totalMs / Math.max(1, row.calls)) * 100) / 100,
      maxMs: Math.round(row.maxMs * 100) / 100,
      totalBytes: row.totalBytes,
    });
  }
  out.sort((a, b) => (b.maxMs !== a.maxMs ? b.maxMs - a.maxMs : b.calls - a.calls || a.method.localeCompare(b.method)));
  return out;
}

/** Generate a minimal runnable SkyUltra mod starter package (manifest, HTML, JS, optional Papyrus script). */
export function generateSkyUltraModScaffold(input: SkyUltraModScaffoldInput): SkyUltraModScaffoldFile[] {
  const safeId =
    (input.id || 'author.my_mod')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')
      .replace(/^[._-]+/, '')
      .slice(0, 64) || 'author.my_mod';
  const safeName = (input.name || 'My SkyUltra Mod').trim().slice(0, 80) || 'My SkyUltra Mod';
  const safeVersion = /^[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?$/.test((input.version || '').trim())
    ? input.version!.trim()
    : '1.0.0';
  const rawEntry = (input.entry || 'index.html').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  const safeEntry = rawEntry && !rawEntry.includes('..') && rawEntry.endsWith('.html') ? rawEntry : 'index.html';
  const entryDirSlash = safeEntry.includes('/') ? `${safeEntry.slice(0, safeEntry.lastIndexOf('/'))}/` : '';
  const baseRequests = Array.isArray(input.pageRequests) && input.pageRequests.length > 0
    ? [...input.pageRequests]
    : ['ui.pageReady', 'game.getPlayerSnapshot', 'game.subscribe'];
  if (!baseRequests.includes('ui.pageReady')) baseRequests.unshift('ui.pageReady');
  if (input.template === 'hud-widget' && !baseRequests.includes('game.subscribe')) baseRequests.push('game.subscribe');
  if (input.template !== 'hud-widget' && !baseRequests.includes('ui.close')) baseRequests.push('ui.close');

  const manifestObj = {
    schemaVersion: 1,
    id: safeId,
    name: safeName,
    version: safeVersion,
    entry: safeEntry,
    permissions: {
      storage: Boolean(input.storage),
      assetAccess: input.assetAccess !== false,
      networkHosts: [] as string[],
      pageRequests: Array.from(new Set(baseRequests)),
    },
  };

  const scriptRel = 'app.js';
  const isHud = input.template === 'hud-widget';
  const isPapyrus = input.template === 'papyrus-mod';
  const safeHtmlTitle = safeName.replace(/[<>&]/g, '');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHtmlTitle}</title>
  <style>
    :root { color-scheme: dark; font-family: 'Segoe UI', sans-serif; }
    body {
      margin: 0;
      padding: ${isHud ? '18px 22px' : '28px'};
      background: ${isHud ? 'transparent' : 'rgba(11, 16, 24, 0.92)'};
      color: #edf2f8;
    }
    .panel {
      max-width: ${isHud ? '340px' : '560px'};
      padding: 14px 18px;
      border-radius: 10px;
      border: 1px solid rgba(114, 178, 246, 0.36);
      background: rgba(14, 21, 32, ${isHud ? '0.84' : '0.96'});
    }
    .eyebrow { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #7cc0ff; }
    h1 { margin: 4px 0 8px; font-size: 18px; }
    pre { margin: 8px 0 0; font: 12px/1.45 Consolas, monospace; color: #bfd2e8; white-space: pre-wrap; }
    button {
      margin-top: 10px; padding: 6px 12px; border-radius: 6px;
      border: 1px solid #7cc0ff; background: #19314d; color: #eef5ff; cursor: pointer;
    }
  </style>
</head>
<body>
  <main class="panel">
    <div class="eyebrow">${safeId} · v${safeVersion} · ${input.template}</div>
    <h1>${safeHtmlTitle}</h1>
    <pre id="status">Connecting to SkyUltra bridge...</pre>
    ${isHud ? '' : '<button id="close-btn" type="button">Close (Esc)</button>'}
  </main>
  <script src="./${scriptRel}"></script>
</body>
</html>
`;

  const js = `(() => {
  const statusEl = document.getElementById('status');
  const bridge = window.SkyWebView;
  if (!bridge) {
    if (statusEl) statusEl.textContent = 'SkyWebView bridge not found (preview mode).';
    return;
  }

  const updateStatus = (text) => {
    if (statusEl) statusEl.textContent = text;
  };

${isHud ? `  bridge.on('skyultra.game.update', (ev) => {
    const snap = ev && ev.snapshot ? ev.snapshot : null;
    if (!snap) return;
    updateStatus(JSON.stringify({
      name: snap.name,
      level: snap.level,
      health: snap.health,
      magicka: snap.magicka,
      stamina: snap.stamina,
      location: snap.location,
    }, null, 2));
  });

  bridge.request('game.subscribe', {
    scope: 'hud',
    topics: ['vitals'],
    intervalMs: 120,
  }).then((res) => {
    if (res && res.update && res.update.snapshot) {
      updateStatus('Subscribed (' + res.update.snapshot.name + ')');
    }
    return bridge.request('ui.pageReady', {});
  }).catch((err) => updateStatus('Bridge error: ' + err));` : `  bridge.request('game.getPlayerSnapshot', {})
    .then((player) => {
      updateStatus(JSON.stringify(player, null, 2));
      return bridge.request('ui.pageReady', {});
    })
    .catch((err) => updateStatus('Bridge error: ' + err));

  const closeBtn = document.getElementById('close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      bridge.request('ui.close', {}).catch(() => {});
    });
  }`}${isPapyrus ? `

  bridge.on('${safeId}.papyrusEvent', (payload) => {
    updateStatus('Papyrus event:\\n' + JSON.stringify(payload, null, 2));
  });` : ''}
})();
`;

  const files: SkyUltraModScaffoldFile[] = [
    { path: 'manifest.json', language: 'json', content: JSON.stringify(manifestObj, null, 2) + '\n' },
    { path: safeEntry, language: 'html', content: html },
    { path: `${entryDirSlash}${scriptRel}`, language: 'javascript', content: js },
  ];

  if (isPapyrus) {
    const scriptName = `${safeId.replace(/[^A-Za-z0-9]/g, '_').replace(/^_+|_+$/g, '') || 'SkyUltraMod'}Controller`;
    const psc = `Scriptname ${scriptName} extends Quest

Int Property ViewHandle = 0 Auto Hidden

Event OnInit()
    RegisterForModEvent("${safeId}_Open", "OnOpenRequest")
    If !SkyUltraNative.IsAvailable()
        Return
    EndIf
    ViewHandle = SkyUltraNative.CreateView("${safeId}", 420.0, 260.0)
    SkyUltraNative.RegisterPageRequests(ViewHandle, "${baseRequests.join(',')}")
EndEvent

Function PushHelloToUi(String message)
    If ViewHandle != 0
        SkyUltraNative.SendEventJson(ViewHandle, "${safeId}.papyrusEvent", "{\\"message\\":\\"" + message + "\\"}")
    EndIf
EndFunction
`;
    files.push({
      path: `Scripts/Source/${scriptName}.psc`,
      language: 'papyrus',
      content: psc,
    });
  }

  return files;
}
