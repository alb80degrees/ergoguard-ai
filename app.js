// ============================================================================
// ErgoGuard AI Configuration (Phase 3 v2 Refined)
// ============================================================================
const CONFIG = {
  // Active Teachable Machine Pose cloud URL (change to "./my_model/" if local model files are placed in my_model/)
  MODEL_URL: "https://teachablemachine.withgoogle.com/models/Af3zj9XG9/",
  MODEL_VERSION: "v2 (Refined)",
  CONFIDENCE_THRESHOLD: 0.75,    // Suppress posture labels and show Uncertain state below 75%
  ENABLE_SMOOTHING: true,        // 5-frame moving average across class probabilities
  SMOOTHING_WINDOW: 5,
  ENABLE_GEOMETRIC_ASSIST: true, // Hybrid PoseNet keypoint tie-breaker and multi-angle support
  DRIFT_ALERT_SECONDS: 10
};

const CALIBRATION_TARGET_FRAMES = 20;
const CALIBRATION_COUNTDOWN_SECONDS = 2;
const CALIBRATION_FACE_MIN_SCORE = 0.45;
const CALIBRATION_SHOULDER_MIN_SCORE = 0.35;
const STABILITY_WINDOW = 5;
const STABILITY_MAX_DELTA = 14;
const HYSTERESIS_SWITCH_FRAMES = 4;
const DRIFT_REPEAT_CHIME_MS = 10000;

const APP_STATE = {
  IDLE: "IDLE",
  CALIBRATING: "CALIBRATING",
  MONITORING: "MONITORING",
  ERROR: "ERROR"
};

// Canonical Teachable Machine Pose classes and ergonomic guidance
const POSTURE_CLASSES = {
  "01_Upright_Natural": {
    label: "Upright Natural",
    previewLabel: "Upright",
    badge: "\u2713 Aligned",
    tone: "ok",
    isDrift: false,
    shortCue: "Aligned. Keep shoulders relaxed.",
    action: "Aligned posture. Keep your screen at eye level, shoulders relaxed, and feet flat."
  },
  "02_Forward_Head": {
    label: "Forward head",
    badge: "\u25B2 Posture Drift",
    tone: "alert",
    isDrift: true,
    shortCue: "Tuck chin back 2 cm.",
    action: "Forward head detected. Gently tuck your chin back 2 cm, pull shoulders down, and raise your screen closer to eye level."
  },
  "03_Slouched_Back": {
    label: "Slouched back",
    badge: "\u25B2 Posture Drift",
    tone: "alert",
    isDrift: true,
    shortCue: "Sit back and open your chest.",
    action: "Slouched back detected. Sit back against your chair, plant both feet flat, and hold a 10-second chest-opener stretch."
  },
  "04_Side_Lean": {
    label: "Side lean",
    badge: "\u25B2 Posture Drift",
    tone: "alert",
    isDrift: true,
    shortCue: "Level both hips and elbows.",
    action: "Side lean detected. Uncross your legs, balance your weight evenly on both hips, and take weight off your resting elbow."
  }
};

function normalizeClassName(rawName) {
  const trimmed = String(rawName || "").trim();
  if (POSTURE_CLASSES[trimmed]) {
    return trimmed;
  }
  if (trimmed.startsWith("01_")) {
    return "01_Upright_Natural";
  }
  if (trimmed.startsWith("02_")) {
    return "02_Forward_Head";
  }
  if (trimmed.startsWith("03_")) {
    return "03_Slouched_Back";
  }
  if (trimmed.startsWith("04_")) {
    return "04_Side_Lean";
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes("upright") || lower.includes("natural") || lower.includes("neutral")) {
    return "01_Upright_Natural";
  }
  if (lower.includes("forward") || lower.includes("head")) {
    return "02_Forward_Head";
  }
  if (lower.includes("slouch")) {
    return "03_Slouched_Back";
  }
  if (lower.includes("side") || lower.includes("lean")) {
    return "04_Side_Lean";
  }
  return trimmed;
}

function normalizePredictions(predictions) {
  if (!Array.isArray(predictions)) {
    return [];
  }
  return predictions.map(function (pred) {
    return {
      className: normalizeClassName(pred.className),
      probability: pred.probability
    };
  });
}

function resolveCanonicalPostureKey(rawClassName) {
  const canonical = normalizeClassName(rawClassName);
  if (POSTURE_CLASSES[canonical]) {
    return canonical;
  }
  return "02_Forward_Head";
}

function resolvePostureMeta(rawClassName) {
  const key = resolveCanonicalPostureKey(rawClassName);
  return POSTURE_CLASSES[key];
}

function findClassIndex(predictions, targetKey) {
  for (let i = 0; i < predictions.length; i++) {
    if (predictions[i].className === targetKey) {
      return i;
    }
  }
  for (let i = 0; i < predictions.length; i++) {
    if (resolveCanonicalPostureKey(predictions[i].className) === targetKey) {
      return i;
    }
  }
  return -1;
}

// ============================================================================
// Square-Pixel Posture Silhouettes (24 x 24 grid, '#' filled, '.' empty, shared baseline at row 21)
// ============================================================================
const FIGURE_GRID = 24;

const UPRIGHT_FRAME_1 = [
  "........................",
  "........................",
  "..........####..........",
  ".........######.........",
  ".........######.........",
  ".........######.........",
  ".........######.........",
  "..........####..........",
  "........................",
  "....################....",
  "...##################...",
  "...###.##########.###...",
  "...###.##########.###...",
  "...###.##########.###...",
  "...###.##########.###...",
  "...###.##########.###...",
  "...###.##########.###...",
  "...###.##########.###...",
  "...###.##########.###...",
  "....##.##########.##....",
  ".......##########.......",
  ".......##########.......",
  "........................",
  "........................"
];

// Calm breathing rhythm: head lifts one block, torso stays planted on the baseline
const UPRIGHT_FRAME_2 = [
  "........................",
  "..........####..........",
  ".........######.........",
  ".........######.........",
  ".........######.........",
  ".........######.........",
  "..........####..........",
  "........................",
  "........................"
].concat(UPRIGHT_FRAME_1.slice(9));

const QUESTION_GLYPH = [
  ".##.",
  "#..#",
  "...#",
  "..#.",
  ".#..",
  "....",
  ".#.."
];

function overlayGlyph(rows, glyph, x, y) {
  const out = rows.map(function (r) {
    return r.split("");
  });
  for (let gy = 0; gy < glyph.length; gy++) {
    for (let gx = 0; gx < glyph[gy].length; gx++) {
      if (glyph[gy][gx] === "#") {
        out[y + gy][x + gx] = "#";
      }
    }
  }
  return out.map(function (r) {
    return r.join("");
  });
}

const BLOCK_FIGURES = {
  Idle: [UPRIGHT_FRAME_1, UPRIGHT_FRAME_2],

  "01_Upright_Natural": [UPRIGHT_FRAME_1, UPRIGHT_FRAME_2],

  // Side view facing right (torso upwards): straight back, hanging arm, head jutting forward on an angled neck
  "02_Forward_Head": [
    [
      "........................",
      "........................",
      "...............####.....",
      "..............######....",
      "..............######....",
      "..............######....",
      "..............######....",
      "...............####.....",
      "...........#####........",
      ".........#####..........",
      ".....#########..........",
      "....##########..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      ".....##.######..........",
      ".....#########..........",
      ".....#########..........",
      ".....#########..........",
      "........................",
      "........................"
    ],
    [
      "........................",
      "........................",
      "................####....",
      "...............######...",
      "...............######...",
      "...............######...",
      "...............######...",
      "................####....",
      "............#####.......",
      ".........######.........",
      ".....#########..........",
      "....##########..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      "....###.######..........",
      ".....##.######..........",
      ".....#########..........",
      ".....#########..........",
      ".....#########..........",
      "........................",
      "........................"
    ]
  ],

  // Side view facing right (torso upwards): curved C-shaped back, rolled shoulders, hanging arm, low forward head
  "03_Slouched_Back": [
    [
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "................####....",
      "...............######...",
      "........#####..######...",
      "......########.######...",
      ".....################...",
      "....###########.####....",
      "...###########..........",
      "...###.#######..........",
      "...###.#######..........",
      "...###.#######..........",
      "...###.#######..........",
      "....###.######..........",
      "....###.######..........",
      ".....##.######..........",
      "......########..........",
      "......########..........",
      "......########..........",
      "........................",
      "........................"
    ],
    [
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "................####....",
      "........#####..######...",
      "......########.######...",
      ".....#########.######...",
      "....################....",
      "...###########..####....",
      "...###.#######..........",
      "...###.#######..........",
      "...###.#######..........",
      "...###.#######..........",
      "....###.######..........",
      "....###.######..........",
      ".....##.######..........",
      "......########..........",
      "......########..........",
      "......########..........",
      "........................",
      "........................"
    ]
  ],

  // Front view (torso upwards): raised left shoulder, dropped right shoulder, and torso leaning right
  "04_Side_Lean": [
    [
      "........................",
      "........................",
      "..............####......",
      ".............######.....",
      ".............######.....",
      ".............######.....",
      ".............######.....",
      "..............####......",
      "........................",
      "........######..........",
      "......###########.......",
      ".....###.##########.....",
      ".....###.############...",
      "....###.##########.###..",
      "....###.##########.###..",
      "...###.##########.###...",
      "...###.##########.###...",
      "...###.##########.###...",
      "....##.##########.###...",
      ".......##########.##....",
      ".......##########.......",
      ".......##########.......",
      "........................",
      "........................"
    ],
    [
      "........................",
      "........................",
      "...............####.....",
      "..............######....",
      "..............######....",
      "..............######....",
      "..............######....",
      "...............####.....",
      "........................",
      "........######..........",
      "......###########.......",
      ".....###.##########.....",
      ".....###.############...",
      "....###.##########.###..",
      "....###.##########.###..",
      "...###.##########.###...",
      "...###.##########.###...",
      "...###.##########.###...",
      "....##.##########.###...",
      ".......##########.##....",
      ".......##########.......",
      ".......##########.......",
      "........................",
      "........................"
    ]
  ],

  // Upright silhouette with a blocky question mark in the top-right corner
  Uncertain: [
    overlayGlyph(UPRIGHT_FRAME_1, QUESTION_GLYPH, 19, 0),
    overlayGlyph(UPRIGHT_FRAME_1, QUESTION_GLYPH, 19, 1)
  ]
};

// Convert a 24 x 24 grid into a crisp square-pixel SVG (one rect per horizontal run)
function figureRowsToSvg(rows) {
  let rects = "";
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      if (row[x] === "#") {
        const start = x;
        while (x < row.length && row[x] === "#") {
          x++;
        }
        rects += '<rect x="' + start + '" y="' + y + '" width="' + (x - start) + '" height="1"/>';
      } else {
        x++;
      }
    }
  }
  return (
    '<svg viewBox="0 0 ' + FIGURE_GRID + " " + FIGURE_GRID +
    '" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true" focusable="false">' +
    rects +
    "</svg>"
  );
}

// Pre-render every frame once so state switches only swap a cached string
const FIGURE_SVG_CACHE = {};
Object.keys(BLOCK_FIGURES).forEach(function (key) {
  FIGURE_SVG_CACHE[key] = BLOCK_FIGURES[key].map(figureRowsToSvg);
});

// ============================================================================
// Solid-Block Figure Companion Controller (Calm 900ms 2-frame rhythm)
// ============================================================================
function createBlockCompanion() {
  const ALERT_STATES = {
    "02_Forward_Head": true,
    "03_Slouched_Back": true,
    "04_Side_Lean": true
  };

  let workspaceEl = null;
  let landingEl = null;
  let secondaryEl = null;
  let currentKey = "Idle";
  let landingKey = "01_Upright_Natural";
  let frameIndex = 0;
  let loopTimerId = null;
  let reducedMotion = false;
  let activeSurface = "landing"; // "landing" | "workspace" | "none"

  function checkReducedMotion() {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    return false;
  }

  function clearTimer() {
    if (loopTimerId) {
      window.clearInterval(loopTimerId);
      loopTimerId = null;
    }
  }

  function applyToneClass(el, key) {
    if (!el) {
      return;
    }
    el.classList.remove("figure-ok", "figure-alert", "figure-muted");
    if (key === "01_Upright_Natural") {
      el.classList.add("figure-ok");
    } else if (ALERT_STATES[key]) {
      el.classList.add("figure-alert");
    } else if (key === "Uncertain") {
      el.classList.add("figure-muted");
    }
  }

  function renderTo(el, key, idx) {
    if (!el) {
      return;
    }
    const frames = FIGURE_SVG_CACHE[key] || FIGURE_SVG_CACHE.Idle;
    const safeIdx = idx % frames.length;
    el.innerHTML = frames[safeIdx];
  }

  function renderWorkspace(key, idx) {
    applyToneClass(workspaceEl, key);
    renderTo(workspaceEl, key, idx);
    if (secondaryEl) {
      applyToneClass(secondaryEl, key);
      renderTo(secondaryEl, key, idx);
    }
  }

  function startLoop() {
    clearTimer();
    frameIndex = 0;

    if (activeSurface === "landing") {
      const frames = BLOCK_FIGURES[landingKey] || BLOCK_FIGURES["01_Upright_Natural"];
      applyToneClass(landingEl, landingKey);
      renderTo(landingEl, landingKey, 0);
      if (reducedMotion) {
        return;
      }
      loopTimerId = window.setInterval(function () {
        frameIndex = (frameIndex + 1) % frames.length;
        renderTo(landingEl, landingKey, frameIndex);
      }, 900);
      return;
    }

    if (activeSurface === "workspace") {
      renderWorkspace(currentKey, 0);
      if (reducedMotion) {
        return;
      }
      const frames = BLOCK_FIGURES[currentKey] || BLOCK_FIGURES.Idle;
      loopTimerId = window.setInterval(function () {
        frameIndex = (frameIndex + 1) % frames.length;
        renderWorkspace(currentKey, frameIndex);
      }, 900);
    }
  }

  return {
    init: function (wsPre, ldPre) {
      workspaceEl = wsPre;
      landingEl = ldPre;
      reducedMotion = checkReducedMotion();

      if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        const onChange = function (e) {
          reducedMotion = Boolean(e.matches);
          startLoop();
        };
        if (typeof mq.addEventListener === "function") {
          mq.addEventListener("change", onChange);
        }
      }

      renderTo(workspaceEl, "Idle", 0);
      activeSurface = "landing";
      startLoop();
    },

    setSecondaryEl: function (el) {
      secondaryEl = el || null;
      if (secondaryEl) {
        applyToneClass(secondaryEl, currentKey);
        renderTo(secondaryEl, currentKey, reducedMotion ? 0 : frameIndex);
      }
    },

    setReducedMotion: function (flag) {
      reducedMotion = Boolean(flag);
      startLoop();
    },

    setLandingState: function (newKey) {
      if (!BLOCK_FIGURES[newKey]) {
        return;
      }
      landingKey = newKey;
      if (activeSurface === "landing") {
        startLoop();
      } else {
        applyToneClass(landingEl, landingKey);
        renderTo(landingEl, landingKey, 0);
      }
    },

    showLanding: function () {
      currentKey = "Idle";
      activeSurface = "landing";
      renderWorkspace("Idle", 0);
      startLoop();
    },

    showCalibrating: function () {
      currentKey = "Idle";
      activeSurface = "workspace";
      startLoop();
    },

    pauseAll: function () {
      activeSurface = "none";
      clearTimer();
    },

    setState: function (newKey) {
      if (!BLOCK_FIGURES[newKey]) {
        return;
      }
      if (activeSurface === "workspace" && newKey === currentKey) {
        return;
      }
      currentKey = newKey;
      activeSurface = "workspace";
      startLoop();
    }
  };
}

const blockCompanion = createBlockCompanion();

// ============================================================================
// Single Source of Truth Application State
// ============================================================================
const state = {
  appState: APP_STATE.IDLE,
  sessionToken: 0,
  isPaused: false,

  model: null,
  modelPromise: null,
  webcam: null,
  webcamReady: false,
  mirrorCamera: true,
  frameBufferCanvas: null,
  rafId: null,
  bgIntervalId: null,
  bgBusy: false,

  soundEnabled: true,
  repeatChimeEnabled: true,
  audioCtx: null,
  theme: "light",
  reduceMotion: false,

  // Desktop notifications & Document PiP Mini View
  notifEnabled: false,
  lastPostureNotifAt: 0,
  pipWindow: null,
  pipRefs: null,

  // Calibration state
  calibration: null,
  isCapturingBaseline: false,
  calibrationPhase: "idle", // "idle" | "countdown" | "capturing"
  calibrationCountdownSec: 0,
  calibrationCountdownTimerId: null,
  calibrationSamples: [],
  stabilityHistory: [],
  isHoldingStill: false,
  keypointsReady: false,

  // 5-frame moving average buffer + live-only hysteresis state
  smoothingBuffer: [],
  displayedPostureKey: null,
  pendingSwitchKey: null,
  pendingSwitchFrames: 0,

  // 10-second continuous poor posture drift tracking
  driftElapsedMs: 0,
  lastFrameTimestamp: null,
  driftChimeTriggered: false,
  driftAlertActive: false,
  driftRepeatChimeIntervalId: null,
  currentPostureLabel: "Uncertain",
  currentPostureTone: "muted",
  currentShortCue: "Center face and shoulders.",
  currentConfidencePct: null,

  // Session upright summary metrics
  sessionActiveMs: 0,
  sessionUprightMs: 0,
  uprightStreakMs: 0,

  // 20-20-20 micro-break timer (20 minutes = 1200 seconds)
  breakRemainingSec: 20 * 60,
  breakIntervalId: null,
  breakRunning: false,
  breakAlertActive: false,

  // Independent unseen test image evaluator state
  evalFiles: [],
  evalResults: [],

  // Landing (IDLE) interactive 4-class posture preview state
  idlePreviewKey: "01_Upright_Natural",
  idlePreviewUserLocked: false,
  idlePreviewTimerId: null
};

// DOM References
const dom = {
  dynamicFavicon: document.getElementById("dynamic-favicon"),
  aboutOpenBtn: document.getElementById("about-open-btn"),
  aboutDialog: document.getElementById("about-dialog"),
  aboutCloseBtn: document.getElementById("about-close-btn"),

  shortcutsOpenBtn: document.getElementById("shortcuts-open-btn"),
  shortcutsDialog: document.getElementById("shortcuts-dialog"),
  shortcutsCloseBtn: document.getElementById("shortcuts-close-btn"),

  settingsOpenBtn: document.getElementById("settings-open-btn"),
  settingsDialog: document.getElementById("settings-dialog"),
  settingsDoneBtn: document.getElementById("settings-done-btn"),
  themeLightBtn: document.getElementById("theme-light-btn"),
  themeDarkBtn: document.getElementById("theme-dark-btn"),
  settingReduceMotion: document.getElementById("setting-reduce-motion"),
  settingAudio: document.getElementById("setting-audio"),
  settingRepeatChime: document.getElementById("setting-repeat-chime"),
  settingNotifications: document.getElementById("setting-notifications"),
  settingNotifStatus: document.getElementById("setting-notif-status"),
  settingMirror: document.getElementById("setting-mirror"),

  sessionStatusPill: document.getElementById("session-status-pill"),
  sessionStatusText: document.getElementById("session-status-text"),
  topSessionBtn: document.getElementById("top-session-btn"),

  idleScreen: document.getElementById("idle-screen"),
  landingFigureStage: document.getElementById("landing-figure-stage"),
  idlePreviewStateLabel: document.getElementById("idle-preview-state-label"),
  idlePreviewSelector: document.getElementById("idle-preview-selector"),
  idlePreviewTip: document.getElementById("idle-preview-tip"),
  beginCalibrationBtn: document.getElementById("begin-calibration-btn"),

  errorScreen: document.getElementById("error-screen"),
  errorTitle: document.getElementById("error-title"),
  errorDetail: document.getElementById("error-detail"),
  errorRetryBtn: document.getElementById("error-retry-btn"),
  errorBackBtn: document.getElementById("error-back-btn"),

  workspaceScreen: document.getElementById("workspace-screen"),
  webcamCanvas: document.getElementById("webcam-canvas"),
  cameraLoading: document.getElementById("camera-loading"),
  cameraPausedOverlay: document.getElementById("camera-paused-overlay"),
  mirrorToggleBtn: document.getElementById("mirror-toggle-btn"),
  soundToggleBtn: document.getElementById("sound-toggle-btn"),
  pipToggleBtn: document.getElementById("pip-toggle-btn"),
  stripCancelBtn: document.getElementById("strip-cancel-btn"),
  calibratedAngleBadge: document.getElementById("calibrated-angle-badge"),
  controlHint: document.getElementById("control-hint"),

  telemetryNeckRatio: document.getElementById("telemetry-neck-ratio"),
  telemetryShoulderTilt: document.getElementById("telemetry-shoulder-tilt"),
  telemetryFaceDistance: document.getElementById("telemetry-face-distance"),

  companionCard: document.getElementById("companion-card"),
  companionModeTag: document.getElementById("companion-mode-tag"),
  figureStage: document.getElementById("figure-stage"),

  calibrationPanel: document.getElementById("calibration-panel"),
  calStep1: document.getElementById("cal-step-1"),
  calStep2: document.getElementById("cal-step-2"),
  readyFaceBadge: document.getElementById("ready-face-badge"),
  readyShouldersBadge: document.getElementById("ready-shoulders-badge"),
  readyStillBadge: document.getElementById("ready-still-badge"),
  calibrationProgressBlock: document.getElementById("calibration-progress-block"),
  calibrationProgress: document.getElementById("calibration-progress"),
  calibrationBarFill: document.getElementById("calibration-bar-fill"),
  captureBaselineBtn: document.getElementById("capture-baseline-btn"),
  cancelCalibrationBtn: document.getElementById("cancel-calibration-btn"),
  calibrationWaitingNote: document.getElementById("calibration-waiting-note"),

  monitoringPanel: document.getElementById("monitoring-panel"),
  readoutBlock: document.getElementById("readout-block"),
  postureReadout: document.getElementById("posture-readout"),
  postureStatusBadge: document.getElementById("posture-status-badge"),
  driftAlertBanner: document.getElementById("drift-alert-banner"),
  postureAction: document.getElementById("posture-action"),
  confidenceProgressbar: document.getElementById("confidence-progressbar"),
  confidenceFill: document.getElementById("confidence-fill"),
  confidenceMarker: document.getElementById("confidence-marker"),
  confidenceLabel: document.getElementById("confidence-label"),
  confidenceCalTag: document.getElementById("confidence-cal-tag"),

  driftTimerValue: document.getElementById("drift-timer-value"),
  driftBarFill: document.getElementById("drift-bar-fill"),
  driftSubnote: document.getElementById("drift-subnote"),

  breakTimerValue: document.getElementById("break-timer-value"),
  breakRunningBadge: document.getElementById("break-running-badge"),
  breakStartBtn: document.getElementById("break-start-btn"),
  breakPauseBtn: document.getElementById("break-pause-btn"),
  breakResetBtn: document.getElementById("break-reset-btn"),
  breakSubnote: document.getElementById("break-subnote"),

  sessionUprightPct: document.getElementById("session-upright-pct"),
  sessionStreakValue: document.getElementById("session-streak-value"),
  recalibrateBtn: document.getElementById("recalibrate-btn"),
  pauseSessionBtn: document.getElementById("pause-session-btn"),

  geoDebugReadout: document.getElementById("geo-debug-readout"),
  evalFileInput: document.getElementById("eval-file-input"),
  evalMirrorCheckbox: document.getElementById("eval-mirror-checkbox"),
  evalRunBtn: document.getElementById("eval-run-btn"),
  evalDownloadBtn: document.getElementById("eval-download-btn"),
  evalStatusText: document.getElementById("eval-status-text"),
  evalError: document.getElementById("eval-error"),
  evalTableWrapper: document.getElementById("eval-table-wrapper"),
  evalTableBody: document.getElementById("eval-table-body")
};

// ============================================================================
// Persisted Preferences (localStorage with Safe Fallback)
// ============================================================================
const STORAGE_KEYS = {
  THEME: "ergoguard_theme",
  REDUCE_MOTION: "ergoguard_reduce_motion",
  MIRROR: "ergoguard_mirror",
  SOUND: "ergoguard_sound",
  REPEAT_CHIME: "ergoguard_repeat_chime"
};

function applyThemeAndMotion() {
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.setAttribute("data-reduce-motion", String(state.reduceMotion));
  }

  dom.themeLightBtn.setAttribute("aria-pressed", String(state.theme === "light"));
  dom.themeDarkBtn.setAttribute("aria-pressed", String(state.theme === "dark"));
  dom.settingReduceMotion.setAttribute("aria-checked", String(state.reduceMotion));

  blockCompanion.setReducedMotion(state.reduceMotion);
  syncIdlePreviewCycle();
  syncPipThemeAndMotion();
}

function setTheme(nextTheme) {
  state.theme = nextTheme === "dark" ? "dark" : "light";
  savePreferences();
  applyThemeAndMotion();
}

function toggleReduceMotion() {
  state.reduceMotion = !state.reduceMotion;
  savePreferences();
  applyThemeAndMotion();
}

function setButtonLabel(btn, text) {
  if (!btn) {
    return;
  }
  const labelSpan = typeof btn.querySelector === "function" ? btn.querySelector(".btn-label") : null;
  if (labelSpan) {
    labelSpan.textContent = text;
  } else {
    btn.textContent = text;
  }
}

function flashKeyPress(btn) {
  if (!btn || state.reduceMotion) {
    return;
  }
  if (btn._keyFlashTimer) {
    window.clearTimeout(btn._keyFlashTimer);
  }
  btn.classList.add("is-key-pressed");
  btn._keyFlashTimer = window.setTimeout(function () {
    btn.classList.remove("is-key-pressed");
    btn._keyFlashTimer = null;
  }, 140);
}

function syncAudioMirrorControls() {
  dom.mirrorToggleBtn.setAttribute("aria-pressed", String(state.mirrorCamera));
  dom.mirrorToggleBtn.textContent = state.mirrorCamera ? "Mirror: On" : "Mirror: Off";
  dom.settingMirror.setAttribute("aria-checked", String(state.mirrorCamera));

  dom.soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  setButtonLabel(dom.soundToggleBtn, state.soundEnabled ? "Audio: On" : "Audio: Off");
  dom.settingAudio.setAttribute("aria-checked", String(state.soundEnabled));
  if (dom.settingRepeatChime) {
    dom.settingRepeatChime.setAttribute("aria-checked", String(state.repeatChimeEnabled));
  }
}

function loadPreferences() {
  const prefersDark =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  state.theme = prefersDark ? "dark" : "light";
  state.reduceMotion = Boolean(prefersReduced);

  try {
    const savedTheme = window.localStorage.getItem(STORAGE_KEYS.THEME);
    if (savedTheme === "dark" || savedTheme === "light") {
      state.theme = savedTheme;
    }
    const savedMotion = window.localStorage.getItem(STORAGE_KEYS.REDUCE_MOTION);
    if (savedMotion === "true" || savedMotion === "false") {
      state.reduceMotion = savedMotion === "true";
    }
    const savedMirror = window.localStorage.getItem(STORAGE_KEYS.MIRROR);
    if (savedMirror === "true" || savedMirror === "false") {
      state.mirrorCamera = savedMirror === "true";
    }
    const savedSound = window.localStorage.getItem(STORAGE_KEYS.SOUND);
    if (savedSound === "true" || savedSound === "false") {
      state.soundEnabled = savedSound === "true";
    }
    const savedRepeatChime = window.localStorage.getItem(STORAGE_KEYS.REPEAT_CHIME);
    if (savedRepeatChime === "true" || savedRepeatChime === "false") {
      state.repeatChimeEnabled = savedRepeatChime === "true";
    }
  } catch (e) {
    // Ignore storage access errors in private browsing or restricted contexts
  }

  syncAudioMirrorControls();
}

function savePreferences() {
  try {
    window.localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    window.localStorage.setItem(STORAGE_KEYS.REDUCE_MOTION, String(state.reduceMotion));
    window.localStorage.setItem(STORAGE_KEYS.MIRROR, String(state.mirrorCamera));
    window.localStorage.setItem(STORAGE_KEYS.SOUND, String(state.soundEnabled));
    window.localStorage.setItem(STORAGE_KEYS.REPEAT_CHIME, String(state.repeatChimeEnabled));
  } catch (e) {
    // Ignore storage write errors
  }
}

// ============================================================================
// IDLE Interactive 4-Class Posture Companion Preview
// ============================================================================
const PREVIEW_CLASS_ORDER = [
  "01_Upright_Natural",
  "02_Forward_Head",
  "03_Slouched_Back",
  "04_Side_Lean"
];
const IDLE_PREVIEW_INTERVAL_MS = 3500;

function renderIdlePreview(classKey) {
  const key = POSTURE_CLASSES[classKey] ? classKey : "01_Upright_Natural";
  const meta = POSTURE_CLASSES[key];
  state.idlePreviewKey = key;

  blockCompanion.setLandingState(key);

  if (dom.idlePreviewStateLabel) {
    dom.idlePreviewStateLabel.textContent = meta.previewLabel || meta.label;
    dom.idlePreviewStateLabel.className =
      "idle-preview-state " + (meta.tone === "ok" ? "state-ok" : "state-alert");
  }

  if (dom.idlePreviewTip) {
    dom.idlePreviewTip.textContent = meta.action;
  }

  if (dom.idlePreviewSelector && typeof dom.idlePreviewSelector.querySelectorAll === "function") {
    const buttons = dom.idlePreviewSelector.querySelectorAll("[data-preview-class]");
    for (let i = 0; i < buttons.length; i++) {
      const btnKey = buttons[i].getAttribute("data-preview-class");
      buttons[i].setAttribute("aria-pressed", String(btnKey === key));
    }
  }
}

function stopIdlePreviewCycle() {
  if (state.idlePreviewTimerId !== null) {
    window.clearInterval(state.idlePreviewTimerId);
    state.idlePreviewTimerId = null;
  }
}

function syncIdlePreviewCycle() {
  stopIdlePreviewCycle();
  if (
    state.appState !== APP_STATE.IDLE ||
    state.reduceMotion ||
    state.idlePreviewUserLocked
  ) {
    return;
  }

  state.idlePreviewTimerId = window.setInterval(function () {
    if (
      state.appState !== APP_STATE.IDLE ||
      state.reduceMotion ||
      state.idlePreviewUserLocked
    ) {
      stopIdlePreviewCycle();
      return;
    }
    const idx = PREVIEW_CLASS_ORDER.indexOf(state.idlePreviewKey);
    const nextKey = PREVIEW_CLASS_ORDER[(idx + 1) % PREVIEW_CLASS_ORDER.length];
    renderIdlePreview(nextKey);
  }, IDLE_PREVIEW_INTERVAL_MS);
}

function selectIdlePreviewClass(classKey) {
  state.idlePreviewUserLocked = true;
  stopIdlePreviewCycle();
  renderIdlePreview(classKey);
}

// ============================================================================
// Initialization
// ============================================================================
function initApp() {
  loadPreferences();
  blockCompanion.init(dom.figureStage, dom.landingFigureStage);
  renderIdlePreview(state.idlePreviewKey);
  applyThemeAndMotion();
  updateDriftUI(0, false);
  updateBreakTimerUI();
  syncBreakButtons();
  resetSessionSummary();
  updateTelemetryRibbon(null, null);
  updateGeoDebugReadout(null, null);
  syncNotificationUI();
  syncScreenVisibility();
  updateTabPresence();

  // Interactive 4-class posture preview selector on IDLE screen
  if (dom.idlePreviewSelector && typeof dom.idlePreviewSelector.querySelectorAll === "function") {
    const previewBtns = dom.idlePreviewSelector.querySelectorAll("[data-preview-class]");
    for (let i = 0; i < previewBtns.length; i++) {
      previewBtns[i].addEventListener("click", function (event) {
        const targetKey = event.currentTarget.getAttribute("data-preview-class");
        if (targetKey) {
          selectIdlePreviewClass(targetKey);
        }
      });
    }
  }

  // About modal listeners (never interrupts active webcam session)
  dom.aboutOpenBtn.addEventListener("click", openAboutDialog);
  dom.aboutCloseBtn.addEventListener("click", closeAboutDialog);
  dom.aboutDialog.addEventListener("click", function (event) {
    if (event.target === dom.aboutDialog) {
      closeAboutDialog();
    }
  });

  // Shortcuts modal listeners
  dom.shortcutsOpenBtn.addEventListener("click", openShortcutsDialog);
  dom.shortcutsCloseBtn.addEventListener("click", closeShortcutsDialog);
  dom.shortcutsDialog.addEventListener("click", function (event) {
    if (event.target === dom.shortcutsDialog) {
      closeShortcutsDialog();
    }
  });

  // Settings modal listeners (never interrupts active webcam session)
  dom.settingsOpenBtn.addEventListener("click", openSettingsDialog);
  dom.settingsDoneBtn.addEventListener("click", closeSettingsDialog);
  dom.settingsDialog.addEventListener("click", function (event) {
    if (event.target === dom.settingsDialog) {
      closeSettingsDialog();
    }
  });
  dom.themeLightBtn.addEventListener("click", function () { setTheme("light"); });
  dom.themeDarkBtn.addEventListener("click", function () { setTheme("dark"); });
  dom.settingReduceMotion.addEventListener("click", toggleReduceMotion);
  dom.settingAudio.addEventListener("click", toggleSoundAlerts);
  if (dom.settingRepeatChime) {
    dom.settingRepeatChime.addEventListener("click", toggleRepeatChime);
  }
  dom.settingNotifications.addEventListener("click", toggleNotifications);
  dom.settingMirror.addEventListener("click", toggleMirrorCamera);

  // Primary navigation & FSM listeners
  dom.topSessionBtn.addEventListener("click", handleTopAction);
  dom.beginCalibrationBtn.addEventListener("click", beginCalibration);
  dom.errorRetryBtn.addEventListener("click", beginCalibration);
  dom.errorBackBtn.addEventListener("click", stopSessionToIdle);

  // Calibration controls
  dom.captureBaselineBtn.addEventListener("click", startBaselineCapture);
  dom.cancelCalibrationBtn.addEventListener("click", stopSessionToIdle);
  dom.stripCancelBtn.addEventListener("click", stopSessionToIdle);

  // Monitoring & camera controls
  dom.recalibrateBtn.addEventListener("click", enterRecalibration);
  dom.pauseSessionBtn.addEventListener("click", togglePauseSession);
  dom.mirrorToggleBtn.addEventListener("click", toggleMirrorCamera);
  dom.soundToggleBtn.addEventListener("click", toggleSoundAlerts);
  dom.pipToggleBtn.addEventListener("click", toggleMiniView);

  // 20-20-20 break timer listeners
  dom.breakStartBtn.addEventListener("click", startBreakTimer);
  dom.breakPauseBtn.addEventListener("click", pauseBreakTimer);
  dom.breakResetBtn.addEventListener("click", resetBreakTimer);

  // Independent CSV evaluator listeners
  dom.evalFileInput.addEventListener("change", handleEvalFileSelection);
  dom.evalRunBtn.addEventListener("click", runBatchEvaluation);
  dom.evalDownloadBtn.addEventListener("click", downloadEvaluationCSV);

  // Background-tab visibility & keyboard shortcuts
  document.addEventListener("visibilitychange", handleVisibilityChange);
  document.addEventListener("keydown", handleKeyboardShortcuts);
}

function openSettingsDialog() {
  if (!dom.settingsDialog) {
    return;
  }
  syncNotificationUI();
  if (typeof dom.settingsDialog.showModal === "function") {
    if (!dom.settingsDialog.open) {
      dom.settingsDialog.showModal();
    }
  } else {
    dom.settingsDialog.setAttribute("open", "");
  }
}

function closeSettingsDialog() {
  if (!dom.settingsDialog) {
    return;
  }
  if (typeof dom.settingsDialog.close === "function" && dom.settingsDialog.open) {
    dom.settingsDialog.close();
  } else {
    dom.settingsDialog.removeAttribute("open");
  }
}

function openAboutDialog() {
  if (!dom.aboutDialog) {
    return;
  }
  if (typeof dom.aboutDialog.showModal === "function") {
    if (!dom.aboutDialog.open) {
      dom.aboutDialog.showModal();
    }
  } else {
    dom.aboutDialog.setAttribute("open", "");
  }
}

function closeAboutDialog() {
  if (!dom.aboutDialog) {
    return;
  }
  if (typeof dom.aboutDialog.close === "function" && dom.aboutDialog.open) {
    dom.aboutDialog.close();
  } else {
    dom.aboutDialog.removeAttribute("open");
  }
}

function openShortcutsDialog() {
  if (!dom.shortcutsDialog) {
    return;
  }
  if (typeof dom.shortcutsDialog.showModal === "function") {
    if (!dom.shortcutsDialog.open) {
      dom.shortcutsDialog.showModal();
    }
  } else {
    dom.shortcutsDialog.setAttribute("open", "");
  }
}

function closeShortcutsDialog() {
  if (!dom.shortcutsDialog) {
    return;
  }
  if (typeof dom.shortcutsDialog.close === "function" && dom.shortcutsDialog.open) {
    dom.shortcutsDialog.close();
  } else {
    dom.shortcutsDialog.removeAttribute("open");
  }
}

function handleKeyboardShortcuts(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }

  const target = event.target;
  if (target) {
    const tag = String(target.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
      return;
    }
  }

  // '?' opens or closes the quick shortcuts dialog from any screen (unless About/Settings is open)
  if (event.key === "?") {
    if ((dom.aboutDialog && dom.aboutDialog.open) || (dom.settingsDialog && dom.settingsDialog.open)) {
      return;
    }
    event.preventDefault();
    if (dom.shortcutsDialog && dom.shortcutsDialog.open) {
      closeShortcutsDialog();
    } else {
      openShortcutsDialog();
    }
    return;
  }

  if (state.appState !== APP_STATE.MONITORING) {
    return;
  }
  if (
    (dom.aboutDialog && dom.aboutDialog.open) ||
    (dom.settingsDialog && dom.settingsDialog.open) ||
    (dom.shortcutsDialog && dom.shortcutsDialog.open)
  ) {
    return;
  }

  if (event.code === "Space" || event.key === " ") {
    event.preventDefault();
    flashKeyPress(dom.pauseSessionBtn);
    togglePauseSession();
    return;
  }

  const key = String(event.key || "").toLowerCase();
  if (key === "c") {
    flashKeyPress(dom.recalibrateBtn);
    enterRecalibration();
  } else if (key === "m") {
    flashKeyPress(dom.soundToggleBtn);
    toggleSoundAlerts();
  } else if (key === "p") {
    flashKeyPress(dom.pipToggleBtn);
    toggleMiniView();
  }
}

function showControlHint(message, isWarning) {
  if (!dom.controlHint) {
    return;
  }
  if (!message) {
    dom.controlHint.textContent = "";
    dom.controlHint.hidden = true;
    dom.controlHint.classList.remove("is-warning");
    return;
  }
  dom.controlHint.textContent = message;
  dom.controlHint.classList.toggle("is-warning", Boolean(isWarning));
  dom.controlHint.hidden = false;
}

function isPipSupported() {
  return Boolean(
    typeof window !== "undefined" &&
      window.documentPictureInPicture &&
      typeof window.documentPictureInPicture.requestWindow === "function"
  );
}

function handleTopAction() {
  if (state.appState === APP_STATE.IDLE || state.appState === APP_STATE.ERROR) {
    beginCalibration();
  } else {
    stopSessionToIdle();
  }
}

function syncScreenVisibility() {
  const s = state.appState;
  const isMonitoring = s === APP_STATE.MONITORING;

  dom.idleScreen.hidden = s !== APP_STATE.IDLE;
  dom.errorScreen.hidden = s !== APP_STATE.ERROR;
  dom.workspaceScreen.hidden = s !== APP_STATE.CALIBRATING && !isMonitoring;
  dom.calibrationPanel.hidden = s !== APP_STATE.CALIBRATING;
  dom.monitoringPanel.hidden = !isMonitoring;

  dom.stripCancelBtn.hidden = s !== APP_STATE.CALIBRATING;
  dom.pipToggleBtn.hidden = !isMonitoring || !isPipSupported();
  dom.calibratedAngleBadge.hidden = !isMonitoring || !state.calibration;
  dom.cameraPausedOverlay.hidden = !(isMonitoring && state.isPaused);

  if (isMonitoring && !isPipSupported() && dom.controlHint.hidden) {
    showControlHint(
      "Mini view unavailable in this browser. Desktop notifications and tab alerts remain active.",
      false
    );
  } else if (!isMonitoring) {
    showControlHint("", false);
  }

  dom.sessionStatusPill.className = "status-pill";
  if (s === APP_STATE.IDLE) {
    dom.sessionStatusPill.classList.add("status-idle");
    dom.sessionStatusText.textContent = "Ready";
    dom.topSessionBtn.hidden = true;
    syncIdlePreviewCycle();
  } else if (s === APP_STATE.CALIBRATING) {
    stopIdlePreviewCycle();
    dom.sessionStatusPill.classList.add("status-calibrating");
    dom.sessionStatusText.textContent = "Calibrating";
    dom.companionModeTag.textContent = "Calibrating";
    dom.companionModeTag.classList.remove("is-alert");
    dom.topSessionBtn.hidden = false;
    dom.topSessionBtn.textContent = "Stop session";
    dom.topSessionBtn.className = "btn btn-secondary";
  } else if (isMonitoring) {
    stopIdlePreviewCycle();
    if (state.isPaused) {
      dom.sessionStatusPill.classList.add("status-paused");
      dom.sessionStatusText.textContent = "Session paused";
      dom.companionModeTag.textContent = "Paused";
      dom.companionModeTag.classList.remove("is-alert");
      setButtonLabel(dom.pauseSessionBtn, "Resume session");
    } else {
      dom.sessionStatusPill.classList.add("status-active");
      dom.sessionStatusText.textContent = "Session active";
      syncCompanionModeTag();
      setButtonLabel(dom.pauseSessionBtn, "Pause session");
    }
    dom.topSessionBtn.hidden = false;
    dom.topSessionBtn.textContent = "Stop session";
    dom.topSessionBtn.className = "btn btn-secondary";
  } else if (s === APP_STATE.ERROR) {
    stopIdlePreviewCycle();
    dom.sessionStatusPill.classList.add("status-calibrating");
    dom.sessionStatusText.textContent = "Camera error";
    dom.topSessionBtn.hidden = false;
    dom.topSessionBtn.textContent = "Try again";
    dom.topSessionBtn.className = "btn btn-primary";
  }
}

function syncCompanionModeTag() {
  if (!dom.companionModeTag) {
    return;
  }
  if (state.appState !== APP_STATE.MONITORING) {
    dom.companionModeTag.classList.remove("is-alert");
    return;
  }
  if (state.isPaused) {
    dom.companionModeTag.textContent = "Paused";
    dom.companionModeTag.classList.remove("is-alert");
  } else if (state.driftAlertActive) {
    dom.companionModeTag.textContent = "Alert \u00B7 10s";
    dom.companionModeTag.classList.add("is-alert");
  } else {
    dom.companionModeTag.textContent = "Live";
    dom.companionModeTag.classList.remove("is-alert");
  }
}

// ============================================================================
// Deduped Model Loader (Safe for Simultaneous Calibration & CSV Evaluation)
// ============================================================================
function getModelEndpoints() {
  const base = CONFIG.MODEL_URL.endsWith("/") ? CONFIG.MODEL_URL : CONFIG.MODEL_URL + "/";
  return {
    modelURL: base + "model.json",
    metadataURL: base + "metadata.json"
  };
}

function ensureModelLoaded() {
  if (state.model) {
    return Promise.resolve(state.model);
  }
  if (state.modelPromise) {
    return state.modelPromise;
  }
  if (typeof tmPose === "undefined") {
    return Promise.reject(
      new Error("Teachable Machine Pose library failed to load. Check your internet connection for CDN scripts.")
    );
  }

  const { modelURL, metadataURL } = getModelEndpoints();
  state.modelPromise = tmPose
    .load(modelURL, metadataURL)
    .then(function (loadedModel) {
      state.model = loadedModel;
      return loadedModel;
    })
    .catch(function () {
      state.modelPromise = null;
      throw new Error(
        "Model files could not be loaded from " +
          CONFIG.MODEL_URL +
          ". Verify your internet connection or place model.json, metadata.json, and weights.bin inside my_model/."
      );
    });

  return state.modelPromise;
}

// ============================================================================
// Web Audio API Synthesized Chime (Zero external audio files)
// ============================================================================
function unlockAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }
  if (!state.audioCtx) {
    state.audioCtx = new AudioContextClass();
  }
  if (state.audioCtx.state === "suspended") {
    state.audioCtx.resume().catch(function () {});
  }
}

function playToneSequence(notes, stepSec, durationSec, peakGain) {
  if (!state.soundEnabled) {
    return;
  }
  unlockAudioContext();
  if (!state.audioCtx) {
    return;
  }

  const ctx = state.audioCtx;
  const now = ctx.currentTime;

  notes.forEach(function (note, index) {
    const startTime = now + index * stepSec;

    // Layer clean sine + subtle triangle overtone for a crisp, pleasant desk chime
    ["sine", "triangle"].forEach(function (waveType, layerIdx) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const layerGain = layerIdx === 0 ? peakGain : peakGain * 0.28;

      osc.type = waveType;
      osc.frequency.setValueAtTime(note, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(layerGain, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.02);
    });
  });
}

// Distinct 3-note rising-falling ergonomic posture drift chime (E5 -> A5 -> D5)
function playDriftChime() {
  playToneSequence([659.25, 880.0, 587.33], 0.13, 0.34, 0.17);
}

function stopDriftRepeatChime() {
  if (state.driftRepeatChimeIntervalId !== null) {
    window.clearInterval(state.driftRepeatChimeIntervalId);
    state.driftRepeatChimeIntervalId = null;
  }
}

function startDriftRepeatChime() {
  stopDriftRepeatChime();
  if (
    !state.repeatChimeEnabled ||
    !state.soundEnabled ||
    !state.driftAlertActive ||
    state.appState !== APP_STATE.MONITORING ||
    state.isPaused
  ) {
    return;
  }

  state.driftRepeatChimeIntervalId = window.setInterval(function () {
    if (
      !state.repeatChimeEnabled ||
      !state.soundEnabled ||
      !state.driftAlertActive ||
      state.appState !== APP_STATE.MONITORING ||
      state.isPaused
    ) {
      stopDriftRepeatChime();
      return;
    }
    playDriftChime();
  }, DRIFT_REPEAT_CHIME_MS);
}

// Distinct gentle 3-note rising chime for 20-20-20 micro-breaks (C5 -> E5 -> G5)
function playBreakChime() {
  playToneSequence([523.25, 659.25, 783.99], 0.13, 0.36, 0.11);
}

function toggleSoundAlerts() {
  state.soundEnabled = !state.soundEnabled;
  syncAudioMirrorControls();
  savePreferences();
  syncMiniView();
  if (state.soundEnabled) {
    unlockAudioContext();
    if (state.driftAlertActive && state.appState === APP_STATE.MONITORING && !state.isPaused) {
      startDriftRepeatChime();
    }
  } else {
    stopDriftRepeatChime();
  }
}

function toggleRepeatChime() {
  state.repeatChimeEnabled = !state.repeatChimeEnabled;
  syncAudioMirrorControls();
  savePreferences();
  if (state.repeatChimeEnabled && state.soundEnabled && state.driftAlertActive && !state.isPaused) {
    startDriftRepeatChime();
  } else {
    stopDriftRepeatChime();
  }
}

function toggleMirrorCamera() {
  state.mirrorCamera = !state.mirrorCamera;
  syncAudioMirrorControls();
  savePreferences();

  state.smoothingBuffer = [];

  if (state.appState === APP_STATE.CALIBRATING && state.calibrationPhase !== "idle") {
    cancelCalibrationCapture();
  }
}

function togglePauseSession() {
  if (state.appState !== APP_STATE.MONITORING) {
    return;
  }

  state.isPaused = !state.isPaused;
  if (state.isPaused) {
    stopBackgroundLoop();
    stopDriftRepeatChime();
    pauseBreakTimer();
    blockCompanion.pauseAll();
  } else {
    state.lastFrameTimestamp = performance.now();
    startBreakTimer();
    blockCompanion.setState("Uncertain");
    if (document.hidden) {
      startBackgroundLoop(state.sessionToken);
    }
  }
  syncScreenVisibility();
  updateTabPresence();
}

// ============================================================================
// Desktop Notifications (Permission-Safe, 30s Cooldown, Tag Replacement)
// ============================================================================
function setSettingNotifStatus(message) {
  if (!dom.settingNotifStatus) {
    return;
  }
  if (!message) {
    dom.settingNotifStatus.textContent = "";
    dom.settingNotifStatus.hidden = true;
    return;
  }
  dom.settingNotifStatus.textContent = message;
  dom.settingNotifStatus.hidden = false;
}

function syncNotificationUI() {
  if (!dom.settingNotifications) {
    return;
  }
  const supported = typeof window !== "undefined" && "Notification" in window;
  if (!supported) {
    state.notifEnabled = false;
    dom.settingNotifications.disabled = true;
    dom.settingNotifications.setAttribute("aria-checked", "false");
    setSettingNotifStatus("Desktop notifications are not supported in this browser.");
    return;
  }

  if (Notification.permission !== "granted") {
    state.notifEnabled = false;
  }
  dom.settingNotifications.disabled = false;
  dom.settingNotifications.setAttribute("aria-checked", String(state.notifEnabled));
  if (Notification.permission === "denied") {
    setSettingNotifStatus("Browser blocked notifications. Allow them in site settings.");
  } else {
    setSettingNotifStatus("");
  }
}

async function toggleNotifications() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    setSettingNotifStatus("Desktop notifications are not supported in this browser.");
    return;
  }

  if (state.notifEnabled) {
    state.notifEnabled = false;
    syncNotificationUI();
    return;
  }

  let perm = Notification.permission;
  if (perm === "default") {
    try {
      perm = await Notification.requestPermission();
    } catch (e) {
      perm = "denied";
    }
  }

  if (perm === "granted") {
    state.notifEnabled = true;
    syncNotificationUI();
  } else {
    state.notifEnabled = false;
    syncNotificationUI();
    setSettingNotifStatus(
      "Browser blocked notifications. Allow them in site settings to get tab-switch alerts."
    );
  }
}

function firePostureNotification(postureLabel, fixTip) {
  if (
    !state.notifEnabled ||
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  const now = Date.now();
  if (now - state.lastPostureNotifAt < 30000) {
    return;
  }
  state.lastPostureNotifAt = now;

  try {
    const notif = new Notification("Posture check: " + postureLabel, {
      body: fixTip,
      tag: "ergoguard-posture",
      renotify: true
    });
    notif.onclick = function () {
      window.focus();
      notif.close();
    };
  } catch (e) {
    // Ignore browser notification errors
  }
}

function fireBreakNotification() {
  if (
    !state.notifEnabled ||
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  try {
    const notif = new Notification("Time for a 20-second break", {
      body: "Look 20 feet away, drop your shoulders, and blink.",
      tag: "ergoguard-break",
      renotify: true
    });
    notif.onclick = function () {
      window.focus();
      notif.close();
    };
  } catch (e) {
    // Ignore browser notification errors
  }
}

// ============================================================================
// Dynamic Tab Title & Inline SVG Favicon
// ============================================================================
// Same geometric brand mark as the navbar, with the status square recolored live
function buildBrandFavicon(indicatorHex) {
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28'>" +
    "<rect width='28' height='28' rx='6' fill='#141916'/>" +
    "<circle cx='9.75' cy='7.75' r='2.75' fill='#F4F3EF'/>" +
    "<rect x='8' y='12' width='3.5' height='10' rx='0.75' fill='#F4F3EF'/>" +
    "<rect x='8' y='12' width='11' height='3' rx='0.75' fill='#F4F3EF'/>" +
    "<rect x='8' y='16.75' width='7.5' height='2.75' rx='0.75' fill='#F4F3EF'/>" +
    "<rect x='16.5' y='18' width='5' height='5' rx='1.25' fill='" + indicatorHex + "'/>" +
    "</svg>";
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

function updateTabPresence() {
  if (typeof document === "undefined") {
    return;
  }

  let title = "ErgoGuard AI";
  let dotColor = "#3A9A62";

  if (state.appState === APP_STATE.MONITORING) {
    if (state.breakAlertActive) {
      title = "[!] Take a 20s break - ErgoGuard AI";
      dotColor = "#C25A24";
    } else if (state.driftAlertActive) {
      title = "[!] Sit upright - ErgoGuard AI";
      dotColor = "#C25A24";
    } else if (state.currentPostureTone === "ok") {
      title = "ErgoGuard AI";
      dotColor = "#3A9A62";
    } else {
      title = "ErgoGuard AI";
      dotColor = "#8A908B";
    }
  }

  document.title = title;
  if (dom.dynamicFavicon) {
    dom.dynamicFavicon.setAttribute("href", buildBrandFavicon(dotColor));
  }
}

// ============================================================================
// Document Picture-in-Picture (Mini View)
// ============================================================================
function copyStylesToPip(pipDoc) {
  const headLinks = document.querySelectorAll('link[rel="stylesheet"]');
  headLinks.forEach(function (linkEl) {
    const clone = pipDoc.createElement("link");
    clone.rel = "stylesheet";
    clone.href = linkEl.href;
    pipDoc.head.appendChild(clone);
  });
}

function syncPipThemeAndMotion() {
  if (
    state.pipWindow &&
    !state.pipWindow.closed &&
    state.pipWindow.document &&
    state.pipWindow.document.documentElement
  ) {
    state.pipWindow.document.documentElement.setAttribute("data-theme", state.theme);
    state.pipWindow.document.documentElement.setAttribute(
      "data-reduce-motion",
      String(state.reduceMotion)
    );
  }
}

async function toggleMiniView() {
  if (state.appState !== APP_STATE.MONITORING) {
    return;
  }
  if (!isPipSupported()) {
    showControlHint(
      "Mini view unavailable in this browser. Desktop notifications and tab alerts remain active.",
      false
    );
    return;
  }
  if (state.pipWindow && !state.pipWindow.closed) {
    closeMiniView();
    return;
  }

  try {
    const pipWin = await window.documentPictureInPicture.requestWindow({
      width: 332,
      height: 216
    });

    const pipDoc = pipWin.document;
    pipDoc.title = "ErgoGuard AI - Mini view";
    copyStylesToPip(pipDoc);
    if (pipDoc.documentElement) {
      pipDoc.documentElement.setAttribute("data-theme", state.theme);
      pipDoc.documentElement.setAttribute("data-reduce-motion", String(state.reduceMotion));
    }
    pipDoc.body.className = "pip-body";

    const shell = pipDoc.createElement("div");
    shell.className = "pip-shell";

    // Row 1: Micro Header (Status dot + ErgoGuard AI | Confidence + 20-20-20 break timer)
    const headerRow = pipDoc.createElement("div");
    headerRow.className = "pip-header";

    const brandGroup = pipDoc.createElement("div");
    brandGroup.className = "pip-brand";
    const statusDot = pipDoc.createElement("span");
    statusDot.className = "pip-status-dot state-muted";
    statusDot.setAttribute("aria-hidden", "true");
    const brandName = pipDoc.createElement("span");
    brandName.className = "pip-brand-name";
    brandName.textContent = "ErgoGuard AI";
    brandGroup.appendChild(statusDot);
    brandGroup.appendChild(brandName);

    const telemetryGroup = pipDoc.createElement("div");
    telemetryGroup.className = "pip-telemetry";
    const confPill = pipDoc.createElement("span");
    confPill.className = "pip-pill mono-data";
    confPill.textContent = "--";
    confPill.setAttribute("title", "Live confidence");
    const breakPill = pipDoc.createElement("span");
    breakPill.className = "pip-pill pip-break-pill mono-data";
    breakPill.textContent = "20:00";
    breakPill.setAttribute("title", "20-20-20 break timer");
    telemetryGroup.appendChild(confPill);
    telemetryGroup.appendChild(breakPill);

    headerRow.appendChild(brandGroup);
    headerRow.appendChild(telemetryGroup);

    // Row 2: Main Instrument Body (84x84 dark terminal + Posture / Micro-Cue / Drift)
    const mainRow = pipDoc.createElement("div");
    mainRow.className = "pip-main";

    const bezel = pipDoc.createElement("div");
    bezel.className = "pip-bezel";
    const figurePre = pipDoc.createElement("div");
    figurePre.className = "pip-figure";
    figurePre.setAttribute("aria-hidden", "true");
    bezel.appendChild(figurePre);

    const infoCol = pipDoc.createElement("div");
    infoCol.className = "pip-info";

    const titleRow = pipDoc.createElement("div");
    titleRow.className = "pip-title-row";

    const postureEl = pipDoc.createElement("div");
    postureEl.className = "pip-posture";
    postureEl.textContent = state.currentPostureLabel;

    const alertTag = pipDoc.createElement("span");
    alertTag.className = "pip-alert-tag";
    alertTag.textContent = "ALERT \u00B7 10S";
    alertTag.hidden = true;

    titleRow.appendChild(postureEl);
    titleRow.appendChild(alertTag);

    const cueEl = pipDoc.createElement("p");
    cueEl.className = "pip-cue";
    cueEl.textContent = state.currentShortCue;

    const driftBlock = pipDoc.createElement("div");
    driftBlock.className = "pip-drift-block";

    const driftRow = pipDoc.createElement("div");
    driftRow.className = "pip-drift-row";
    const driftLabel = pipDoc.createElement("span");
    driftLabel.textContent = "Drift";
    const driftValue = pipDoc.createElement("span");
    driftValue.className = "mono-data";
    driftValue.textContent = "00s / 10s";
    driftRow.appendChild(driftLabel);
    driftRow.appendChild(driftValue);

    const driftTrack = pipDoc.createElement("div");
    driftTrack.className = "pip-drift-track";
    const driftFill = pipDoc.createElement("div");
    driftFill.className = "pip-drift-fill";
    driftTrack.appendChild(driftFill);

    driftBlock.appendChild(driftRow);
    driftBlock.appendChild(driftTrack);

    infoCol.appendChild(titleRow);
    infoCol.appendChild(cueEl);
    infoCol.appendChild(driftBlock);

    mainRow.appendChild(bezel);
    mainRow.appendChild(infoCol);

    // Row 3: Compact Footer Bar (Audio toggle + 20-20-20 Play/Pause | Return to tab)
    const controlsRow = pipDoc.createElement("div");
    controlsRow.className = "pip-controls";

    const leftControls = pipDoc.createElement("div");
    leftControls.className = "pip-controls-left";

    const muteBtn = pipDoc.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "pip-btn";
    muteBtn.textContent = state.soundEnabled ? "Audio: On" : "Audio: Off";
    muteBtn.addEventListener("click", function () {
      toggleSoundAlerts();
    });

    const breakToggleBtn = pipDoc.createElement("button");
    breakToggleBtn.type = "button";
    breakToggleBtn.className = "pip-btn pip-btn-icon";
    breakToggleBtn.setAttribute("aria-label", "Start 20-20-20 break timer");
    breakToggleBtn.setAttribute("title", "Start 20-20-20 break timer");
    breakToggleBtn.addEventListener("click", function () {
      if (state.breakRunning) {
        pauseBreakTimer();
      } else {
        startBreakTimer();
      }
    });

    leftControls.appendChild(muteBtn);
    leftControls.appendChild(breakToggleBtn);

    const returnBtn = pipDoc.createElement("button");
    returnBtn.type = "button";
    returnBtn.className = "pip-btn";
    returnBtn.textContent = "Return to tab";
    returnBtn.addEventListener("click", function () {
      window.focus();
      closeMiniView();
    });

    controlsRow.appendChild(leftControls);
    controlsRow.appendChild(returnBtn);

    shell.appendChild(headerRow);
    shell.appendChild(mainRow);
    shell.appendChild(controlsRow);
    pipDoc.body.appendChild(shell);

    state.pipWindow = pipWin;
    state.pipRefs = {
      shell: shell,
      statusDot: statusDot,
      confPill: confPill,
      breakPill: breakPill,
      figurePre: figurePre,
      postureEl: postureEl,
      alertTag: alertTag,
      cueEl: cueEl,
      driftValue: driftValue,
      driftFill: driftFill,
      muteBtn: muteBtn,
      breakToggleBtn: breakToggleBtn
    };

    setButtonLabel(dom.pipToggleBtn, "Close mini view");
    blockCompanion.setSecondaryEl(figurePre);
    syncMiniView();

    pipWin.addEventListener("pagehide", cleanupMiniViewRefs);
  } catch (err) {
    showControlHint("Could not open Mini view. Desktop notifications and tab alerts remain active.", false);
  }
}

function cleanupMiniViewRefs() {
  blockCompanion.setSecondaryEl(null);
  state.pipWindow = null;
  state.pipRefs = null;
  if (dom.pipToggleBtn) {
    setButtonLabel(dom.pipToggleBtn, "Mini view");
  }
}

function closeMiniView() {
  const win = state.pipWindow;
  cleanupMiniViewRefs();
  if (win && !win.closed) {
    try {
      win.close();
    } catch (e) {
      // Ignore close errors
    }
  }
}

const PIP_PLAY_ICON_SVG =
  '<svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M3 2.2v7.6L10 6 3 2.2z"/></svg>';
const PIP_PAUSE_ICON_SVG =
  '<svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="2.5" y="2.2" width="2.5" height="7.6" rx="0.5"/><rect x="7" y="2.2" width="2.5" height="7.6" rx="0.5"/></svg>';

function syncMiniView() {
  if (!state.pipRefs) {
    return;
  }

  const refs = state.pipRefs;
  const isAlert = state.driftAlertActive;

  refs.shell.classList.toggle("drift-alert-active", isAlert);
  refs.statusDot.className = "pip-status-dot state-" + state.currentPostureTone;
  refs.confPill.textContent =
    typeof state.currentConfidencePct === "number" ? state.currentConfidencePct + "%" : "--";

  const breakMins = Math.floor(state.breakRemainingSec / 60);
  const breakSecs = state.breakRemainingSec % 60;
  refs.breakPill.textContent =
    String(breakMins).padStart(2, "0") + ":" + String(breakSecs).padStart(2, "0");
  refs.breakPill.classList.toggle("is-running", state.breakRunning && !state.breakAlertActive);
  refs.breakPill.classList.toggle("is-alert", state.breakAlertActive);

  refs.postureEl.textContent = state.currentPostureLabel;
  refs.postureEl.className = "pip-posture state-" + state.currentPostureTone;
  refs.alertTag.hidden = !isAlert;
  refs.cueEl.textContent = state.currentShortCue;

  const targetSec = CONFIG.DRIFT_ALERT_SECONDS;
  const currentSec = Math.min(targetSec, Math.floor(state.driftElapsedMs / 1000));
  const pct = Math.min(100, (state.driftElapsedMs / (targetSec * 1000)) * 100);
  refs.driftValue.textContent =
    String(currentSec).padStart(2, "0") + "s / " + String(targetSec).padStart(2, "0") + "s";
  refs.driftFill.style.width = pct.toFixed(1) + "%";

  refs.muteBtn.textContent = state.soundEnabled ? "Audio: On" : "Audio: Off";
  refs.breakToggleBtn.innerHTML = state.breakRunning ? PIP_PAUSE_ICON_SVG : PIP_PLAY_ICON_SVG;
  const breakActionLabel = state.breakRunning
    ? "Pause 20-20-20 break timer"
    : "Start 20-20-20 break timer";
  refs.breakToggleBtn.setAttribute("aria-label", breakActionLabel);
  refs.breakToggleBtn.setAttribute("title", breakActionLabel);
}

// ============================================================================
// Background-Tab Resilience (visibilitychange rAF <-> setInterval fallback)
// ============================================================================
function startBackgroundLoop(token) {
  stopBackgroundLoop();
  if (
    token !== state.sessionToken ||
    state.appState !== APP_STATE.MONITORING ||
    state.isPaused ||
    !state.webcam
  ) {
    return;
  }

  state.bgIntervalId = window.setInterval(function () {
    if (
      token !== state.sessionToken ||
      state.appState !== APP_STATE.MONITORING ||
      state.isPaused ||
      !state.webcam ||
      state.bgBusy
    ) {
      return;
    }

    const now = performance.now();
    const deltaMs = state.lastFrameTimestamp ? Math.min(now - state.lastFrameTimestamp, 1200) : 800;
    state.lastFrameTimestamp = now;

    state.bgBusy = true;
    state.webcam.update();
    processLiveFrame(deltaMs, token)
      .catch(function () {})
      .finally(function () {
        state.bgBusy = false;
      });
  }, 800);
}

function stopBackgroundLoop() {
  if (state.bgIntervalId !== null) {
    window.clearInterval(state.bgIntervalId);
    state.bgIntervalId = null;
  }
  state.bgBusy = false;
}

function handleVisibilityChange() {
  const token = state.sessionToken;
  if (state.appState !== APP_STATE.MONITORING || state.isPaused || !state.webcam) {
    stopBackgroundLoop();
    return;
  }

  if (document.hidden) {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.lastFrameTimestamp = performance.now();
    startBackgroundLoop(token);
  } else {
    stopBackgroundLoop();
    state.lastFrameTimestamp = performance.now();
    if (!state.rafId) {
      state.rafId = window.requestAnimationFrame(function (ts) {
        webcamLoop(ts, token);
      });
    }
  }
}

// ============================================================================
// Session Upright Summary (Quiet Single-Line Metric)
// ============================================================================
function resetSessionSummary() {
  state.sessionActiveMs = 0;
  state.sessionUprightMs = 0;
  state.uprightStreakMs = 0;
  renderSessionSummary();
}

function updateSessionSummary(bestPrediction, isUncertain, deltaMs) {
  if (state.appState !== APP_STATE.MONITORING || state.isPaused || isUncertain) {
    return;
  }

  const meta = resolvePostureMeta(bestPrediction.className);
  state.sessionActiveMs += deltaMs;
  if (!meta.isDrift) {
    state.sessionUprightMs += deltaMs;
    state.uprightStreakMs += deltaMs;
  } else {
    state.uprightStreakMs = 0;
  }
  renderSessionSummary();
}

function renderSessionSummary() {
  if (!dom.sessionUprightPct || !dom.sessionStreakValue) {
    return;
  }
  const pct =
    state.sessionActiveMs > 0
      ? Math.round((state.sessionUprightMs / state.sessionActiveMs) * 100)
      : 0;
  const totalSec = Math.floor(state.uprightStreakMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;

  dom.sessionUprightPct.textContent = pct + "%";
  dom.sessionStreakValue.textContent =
    String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
}

// ============================================================================
// FSM Transitions: IDLE -> CALIBRATING -> MONITORING / ERROR
// ============================================================================
async function beginCalibration() {
  if (state.appState === APP_STATE.CALIBRATING) {
    return;
  }

  unlockAudioContext();
  const token = ++state.sessionToken;

  state.appState = APP_STATE.CALIBRATING;
  state.isPaused = false;
  state.webcamReady = false;
  state.calibration = null;
  cancelCalibrationCapture();
  state.stabilityHistory = [];
  state.isHoldingStill = false;
  state.keypointsReady = false;
  state.smoothingBuffer = [];
  state.displayedPostureKey = null;
  state.pendingSwitchKey = null;
  state.pendingSwitchFrames = 0;
  state.currentConfidencePct = null;
  resetDriftState();
  resetBreakTimer();
  updateTelemetryRibbon(null, null);

  syncScreenVisibility();
  updateReadinessUI(false, false, false);
  updateCalibrationControlsUI();
  blockCompanion.showCalibrating();

  dom.cameraLoading.hidden = false;
  dom.cameraLoading.textContent = "Loading pose model and requesting camera access...";

  try {
    await ensureModelLoaded();
    if (token !== state.sessionToken) {
      return;
    }

    const width = 480;
    const height = 360;
    const webcam = new tmPose.Webcam(width, height, false);

    try {
      await webcam.setup();
      await webcam.play();
    } catch (camErr) {
      stopWebcamInstance(webcam);
      throw buildCameraError(camErr);
    }

    if (token !== state.sessionToken) {
      stopWebcamInstance(webcam);
      return;
    }

    state.webcam = webcam;
    state.webcamReady = true;
    dom.webcamCanvas.width = width;
    dom.webcamCanvas.height = height;

    if (!state.frameBufferCanvas) {
      state.frameBufferCanvas = document.createElement("canvas");
    }
    state.frameBufferCanvas.width = width;
    state.frameBufferCanvas.height = height;

    dom.cameraLoading.hidden = true;
    state.lastFrameTimestamp = performance.now();
    state.rafId = window.requestAnimationFrame(function (ts) {
      webcamLoop(ts, token);
    });
  } catch (err) {
    if (token !== state.sessionToken) {
      return;
    }
    enterErrorState(
      err.title || "Unable to start calibration.",
      err.detail || err.message || "Allow camera access in your browser settings and select Try Again."
    );
  }
}

function cancelCalibrationCapture() {
  if (state.calibrationCountdownTimerId !== null) {
    window.clearInterval(state.calibrationCountdownTimerId);
    state.calibrationCountdownTimerId = null;
  }
  state.calibrationPhase = "idle";
  state.calibrationCountdownSec = 0;
  state.isCapturingBaseline = false;
  state.calibrationSamples = [];
  if (dom.calibrationBarFill) {
    dom.calibrationBarFill.style.width = "0%";
  }
  updateCalibrationControlsUI();
}

function startBaselineCapture() {
  if (
    state.appState !== APP_STATE.CALIBRATING ||
    !state.webcamReady ||
    !state.keypointsReady ||
    state.calibrationPhase !== "idle"
  ) {
    return;
  }

  const token = state.sessionToken;
  state.calibrationPhase = "countdown";
  state.calibrationCountdownSec = CALIBRATION_COUNTDOWN_SECONDS;
  state.isCapturingBaseline = false;
  state.calibrationSamples = [];
  updateCalibrationControlsUI();

  state.calibrationCountdownTimerId = window.setInterval(function () {
    if (token !== state.sessionToken || state.appState !== APP_STATE.CALIBRATING) {
      cancelCalibrationCapture();
      return;
    }

    state.calibrationCountdownSec -= 1;
    if (state.calibrationCountdownSec <= 0) {
      window.clearInterval(state.calibrationCountdownTimerId);
      state.calibrationCountdownTimerId = null;
      state.calibrationPhase = "capturing";
      state.isCapturingBaseline = true;
      state.calibrationSamples = [];
    }
    updateCalibrationControlsUI();
  }, 1000);
}

function enterMonitoring() {
  if (state.appState !== APP_STATE.CALIBRATING || !state.calibration) {
    return;
  }

  state.appState = APP_STATE.MONITORING;
  state.isPaused = false;
  state.isCapturingBaseline = false;
  state.calibrationSamples = [];
  state.smoothingBuffer = [];
  state.displayedPostureKey = null;
  state.pendingSwitchKey = null;
  state.pendingSwitchFrames = 0;
  state.currentConfidencePct = null;
  resetDriftState();
  state.lastFrameTimestamp = performance.now();

  // Derive camera angle badge from calibrated shoulder-to-eye ratio
  const widthToEyeRatio =
    state.calibration.baseShoulderWidth / Math.max(state.calibration.baseEyeDist, 1);
  const angleLabel = widthToEyeRatio < 2.65 ? "45\u00B0 angle" : "Front angle";
  dom.calibratedAngleBadge.textContent = "\u2713 Calibrated: " + angleLabel;

  dom.postureReadout.textContent = "Uncertain";
  dom.postureReadout.className = "posture-readout state-muted";
  dom.postureStatusBadge.textContent = "Low Confidence";
  dom.postureStatusBadge.className = "posture-badge badge-muted";
  dom.postureAction.textContent =
    "Center your upper body in the frame and check your lighting.";
  dom.confidenceLabel.textContent = "0% Confidence";
  dom.confidenceFill.style.width = "0%";
  dom.confidenceFill.className = "gauge-fill fill-muted";
  dom.confidenceMarker.style.left = "0%";
  dom.confidenceMarker.className = "gauge-marker";
  dom.confidenceProgressbar.setAttribute("aria-valuenow", "0");

  syncScreenVisibility();
  blockCompanion.setState("Uncertain");
  updateTabPresence();

  if (!state.breakRunning) {
    startBreakTimer();
  }
  if (document.hidden) {
    handleVisibilityChange();
  }
}

function enterRecalibration() {
  if (state.appState !== APP_STATE.MONITORING || !state.webcamReady) {
    return;
  }

  stopBackgroundLoop();
  state.appState = APP_STATE.CALIBRATING;
  state.isPaused = false;
  state.calibration = null;
  cancelCalibrationCapture();
  state.stabilityHistory = [];
  state.isHoldingStill = false;
  state.keypointsReady = false;
  state.smoothingBuffer = [];
  state.displayedPostureKey = null;
  state.pendingSwitchKey = null;
  state.pendingSwitchFrames = 0;
  state.currentConfidencePct = null;
  resetDriftState();
  pauseBreakTimer();

  syncScreenVisibility();
  updateReadinessUI(false, false, false);
  updateCalibrationControlsUI();
  blockCompanion.showCalibrating();
  updateTabPresence();
}

function enterErrorState(title, detail) {
  state.sessionToken += 1;
  cancelLoop();
  closeMiniView();
  cleanupWebcam();
  pauseBreakTimer();

  state.appState = APP_STATE.ERROR;
  state.isPaused = false;
  state.webcamReady = false;
  state.calibration = null;
  cancelCalibrationCapture();
  state.stabilityHistory = [];
  state.isHoldingStill = false;
  state.keypointsReady = false;
  state.smoothingBuffer = [];
  state.displayedPostureKey = null;
  state.pendingSwitchKey = null;
  state.pendingSwitchFrames = 0;
  state.currentConfidencePct = null;
  resetDriftState();
  updateTelemetryRibbon(null, null);
  updateGeoDebugReadout(null, null);

  dom.errorTitle.textContent = title;
  dom.errorDetail.textContent = detail;
  blockCompanion.pauseAll();
  syncScreenVisibility();
  updateTabPresence();
}

function stopSessionToIdle() {
  state.sessionToken += 1;
  cancelLoop();
  closeMiniView();
  cleanupWebcam();

  state.appState = APP_STATE.IDLE;
  state.isPaused = false;
  state.webcamReady = false;
  state.calibration = null;
  cancelCalibrationCapture();
  state.stabilityHistory = [];
  state.isHoldingStill = false;
  state.keypointsReady = false;
  state.smoothingBuffer = [];
  state.displayedPostureKey = null;
  state.pendingSwitchKey = null;
  state.pendingSwitchFrames = 0;
  state.currentConfidencePct = null;
  state.lastFrameTimestamp = null;

  resetDriftState();
  resetBreakTimer();
  resetSessionSummary();
  updateTelemetryRibbon(null, null);
  updateGeoDebugReadout(null, null);
  clearCanvas();

  blockCompanion.showLanding();
  syncScreenVisibility();
  updateTabPresence();
}

function cancelLoop() {
  stopBackgroundLoop();
  if (state.rafId) {
    window.cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
}

function stopWebcamInstance(webcamInstance) {
  if (!webcamInstance) {
    return;
  }
  try {
    if (webcamInstance.webcam && webcamInstance.webcam.srcObject) {
      const tracks = webcamInstance.webcam.srcObject.getTracks();
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].stop();
      }
      webcamInstance.webcam.srcObject = null;
    }
  } catch (e) {
    // Ignore track teardown errors if stream was never initialized
  }
  try {
    webcamInstance.stop();
  } catch (e) {
    // Ignore tmPose cleanup errors
  }
}

function cleanupWebcam() {
  if (state.webcam) {
    stopWebcamInstance(state.webcam);
    state.webcam = null;
  }
}

function clearCanvas() {
  const ctx = dom.webcamCanvas && dom.webcamCanvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, dom.webcamCanvas.width, dom.webcamCanvas.height);
  }
}

function buildCameraError(camErr) {
  const errName = camErr && camErr.name ? camErr.name : "";
  if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
    return {
      title: "Camera access is blocked.",
      detail:
        "Open site permissions in your browser address bar, set Camera to Allow for this page, and select Try Again."
    };
  }
  if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
    return {
      title: "No camera detected.",
      detail:
        "Connect a webcam or enable your built-in laptop camera in system settings, then select Try Again."
    };
  }
  if (errName === "NotReadableError" || errName === "TrackStartError") {
    return {
      title: "Camera is currently in use.",
      detail:
        "Close other video apps or browser tabs that are using your webcam, then select Try Again."
    };
  }
  return {
    title: "Camera could not be started.",
    detail:
      "Allow camera access in your browser address bar settings (HTTPS or localhost is required for browser camera access), then select Try Again."
  };
}

// ============================================================================
// PoseNet Keypoint Extraction & Mandatory 10-Frame Calibration Gate
// ============================================================================
const FACE_KEYPOINT_MIN_SCORE = 0.35;
const SHOULDER_KEYPOINT_MIN_SCORE = 0.25;

function inspectKeypointReadiness(pose) {
  if (!pose || !Array.isArray(pose.keypoints)) {
    return { faceReady: false, shouldersReady: false };
  }

  const scores = {};
  for (let i = 0; i < pose.keypoints.length; i++) {
    const kp = pose.keypoints[i];
    if (kp && typeof kp.score === "number") {
      scores[kp.part] = kp.score;
    }
  }

  return {
    faceReady: Boolean(
      scores.nose >= CALIBRATION_FACE_MIN_SCORE &&
        scores.leftEye >= CALIBRATION_FACE_MIN_SCORE &&
        scores.rightEye >= CALIBRATION_FACE_MIN_SCORE
    ),
    shouldersReady: Boolean(
      scores.leftShoulder >= CALIBRATION_SHOULDER_MIN_SCORE &&
        scores.rightShoulder >= CALIBRATION_SHOULDER_MIN_SCORE
    )
  };
}

function extractPoseMetrics(pose) {
  if (!pose || !Array.isArray(pose.keypoints)) {
    return null;
  }

  const kpMap = {};
  for (let i = 0; i < pose.keypoints.length; i++) {
    const kp = pose.keypoints[i];
    if (kp && kp.position && typeof kp.score === "number") {
      kpMap[kp.part] = kp;
    }
  }

  const nose = kpMap.nose;
  const leftEye = kpMap.leftEye;
  const rightEye = kpMap.rightEye;
  const leftShoulder = kpMap.leftShoulder;
  const rightShoulder = kpMap.rightShoulder;

  // Require face keypoints >= 0.35 and shoulder keypoints >= 0.25 (shoulders sit near bottom edge of frame)
  if (
    !nose || nose.score < FACE_KEYPOINT_MIN_SCORE ||
    !leftEye || leftEye.score < FACE_KEYPOINT_MIN_SCORE ||
    !rightEye || rightEye.score < FACE_KEYPOINT_MIN_SCORE ||
    !leftShoulder || leftShoulder.score < SHOULDER_KEYPOINT_MIN_SCORE ||
    !rightShoulder || rightShoulder.score < SHOULDER_KEYPOINT_MIN_SCORE
  ) {
    return null;
  }

  const eyeDist = Math.hypot(
    leftEye.position.x - rightEye.position.x,
    leftEye.position.y - rightEye.position.y
  );
  const shoulderWidth = Math.hypot(
    leftShoulder.position.x - rightShoulder.position.x,
    leftShoulder.position.y - rightShoulder.position.y
  );
  const shoulderMidX = (leftShoulder.position.x + rightShoulder.position.x) / 2;
  const shoulderMidY = (leftShoulder.position.y + rightShoulder.position.y) / 2;
  const neckH = Math.max(shoulderMidY - nose.position.y, 1);
  const neckRatio = neckH / Math.max(eyeDist, 1);
  const shoulderTiltRatio =
    Math.abs(leftShoulder.position.y - rightShoulder.position.y) / Math.max(shoulderWidth, 1);
  const headShiftX = Math.abs(nose.position.x - shoulderMidX);

  return {
    noseX: nose.position.x,
    noseY: nose.position.y,
    eyeDist: eyeDist,
    shoulderWidth: shoulderWidth,
    shoulderMidX: shoulderMidX,
    shoulderMidY: shoulderMidY,
    neckH: neckH,
    neckRatio: neckRatio,
    shoulderTiltRatio: shoulderTiltRatio,
    headShiftX: headShiftX
  };
}

function updateReadinessUI(faceReady, shouldersReady, holdingStill) {
  dom.readyFaceBadge.classList.toggle("is-ready", Boolean(faceReady));
  dom.readyShouldersBadge.classList.toggle("is-ready", Boolean(shouldersReady));
  if (dom.readyStillBadge) {
    dom.readyStillBadge.classList.toggle("is-ready", Boolean(holdingStill));
  }
}

function evaluateStability(metrics) {
  if (!metrics) {
    state.stabilityHistory = [];
    return false;
  }

  state.stabilityHistory.push({
    noseX: metrics.noseX,
    noseY: metrics.noseY,
    shoulderMidX: metrics.shoulderMidX,
    shoulderMidY: metrics.shoulderMidY
  });
  if (state.stabilityHistory.length > STABILITY_WINDOW) {
    state.stabilityHistory.shift();
  }

  if (state.stabilityHistory.length < STABILITY_WINDOW) {
    return false;
  }

  const first = state.stabilityHistory[0];
  let maxDelta = 0;
  for (let i = 1; i < state.stabilityHistory.length; i++) {
    const cur = state.stabilityHistory[i];
    const noseMove = Math.hypot(cur.noseX - first.noseX, cur.noseY - first.noseY);
    const shoulderMove = Math.hypot(
      cur.shoulderMidX - first.shoulderMidX,
      cur.shoulderMidY - first.shoulderMidY
    );
    maxDelta = Math.max(maxDelta, noseMove, shoulderMove);
  }
  return maxDelta <= STABILITY_MAX_DELTA;
}

function computeTrimmedMean(values) {
  const sorted = values.slice().sort(function (a, b) {
    return a - b;
  });
  const n = sorted.length;
  if (n === 0) {
    return 0;
  }
  const trimCount = Math.floor(n * 0.2);
  const start = trimCount;
  const end = Math.max(start + 1, n - trimCount);
  let sum = 0;
  for (let i = start; i < end; i++) {
    sum += sorted[i];
  }
  return sum / (end - start);
}

function updateCalibrationControlsUI(waitingForPose) {
  const isCapturingPhase =
    state.calibrationPhase === "countdown" || state.calibrationPhase === "capturing";
  if (dom.calStep1) {
    dom.calStep1.classList.toggle("is-current", !isCapturingPhase);
  }
  if (dom.calStep2) {
    dom.calStep2.classList.toggle("is-current", isCapturingPhase);
  }

  if (state.calibrationPhase === "countdown") {
    dom.captureBaselineBtn.disabled = true;
    dom.captureBaselineBtn.textContent = "Hold still...";
    dom.calibrationProgressBlock.hidden = false;
    dom.calibrationProgress.textContent =
      "Sit tall, hands off mouse... " + Math.max(1, state.calibrationCountdownSec);
    dom.calibrationBarFill.style.width = "0%";
    if (dom.calibrationWaitingNote) {
      dom.calibrationWaitingNote.hidden = true;
    }
  } else if (state.calibrationPhase === "capturing") {
    const count = state.calibrationSamples.length;
    const pct = Math.min(100, Math.round((count / CALIBRATION_TARGET_FRAMES) * 100));
    dom.captureBaselineBtn.disabled = true;
    dom.captureBaselineBtn.textContent = "Capturing...";
    dom.calibrationProgressBlock.hidden = false;
    dom.calibrationProgress.textContent = waitingForPose
      ? "Waiting for clear view... " + count + "/" + CALIBRATION_TARGET_FRAMES
      : "Capturing baseline... " + count + "/" + CALIBRATION_TARGET_FRAMES;
    dom.calibrationBarFill.style.width = pct + "%";
    if (dom.calibrationWaitingNote) {
      dom.calibrationWaitingNote.hidden = true;
    }
  } else {
    dom.captureBaselineBtn.disabled = !state.webcamReady || !state.keypointsReady;
    dom.captureBaselineBtn.textContent = "Capture upright baseline";
    dom.calibrationProgressBlock.hidden = true;
    dom.calibrationBarFill.style.width = "0%";
    if (dom.calibrationWaitingNote) {
      dom.calibrationWaitingNote.hidden = false;
    }
  }
}

function processCalibrationFrame(pose) {
  const readiness = inspectKeypointReadiness(pose);
  state.keypointsReady = readiness.faceReady && readiness.shouldersReady;

  const metrics = extractPoseMetrics(pose);
  state.isHoldingStill = state.keypointsReady && evaluateStability(metrics);
  updateReadinessUI(readiness.faceReady, readiness.shouldersReady, state.isHoldingStill);
  updateTelemetryRibbon(metrics, null);

  if (state.calibrationPhase !== "capturing") {
    updateCalibrationControlsUI(false);
    return;
  }

  // Pause briefly if keypoints drop mid-capture instead of recording corrupted frames
  if (!metrics || !state.keypointsReady) {
    updateCalibrationControlsUI(true);
    return;
  }

  state.calibrationSamples.push(metrics);
  updateCalibrationControlsUI(false);

  if (state.calibrationSamples.length >= CALIBRATION_TARGET_FRAMES) {
    const samples = state.calibrationSamples;
    state.calibration = {
      baseEyeDist: computeTrimmedMean(samples.map(function (s) { return s.eyeDist; })),
      baseNeckRatio: computeTrimmedMean(samples.map(function (s) { return s.neckRatio; })),
      baseShoulderTiltRatio: computeTrimmedMean(samples.map(function (s) { return s.shoulderTiltRatio; })),
      baseShoulderMidY: computeTrimmedMean(samples.map(function (s) { return s.shoulderMidY; })),
      baseShoulderWidth: computeTrimmedMean(samples.map(function (s) { return s.shoulderWidth; }))
    };

    // Clear smoothing history and drift before handoff into MONITORING
    state.calibrationPhase = "idle";
    state.isCapturingBaseline = false;
    state.calibrationSamples = [];
    state.smoothingBuffer = [];
    resetDriftState();

    enterMonitoring();
  }
}

// ============================================================================
// Hybrid ML + Biomechanical Posture Resolver (Front-Facing & Angled Support)
// ============================================================================
function dampBaseProbabilities(adjusted, factor) {
  for (let i = 0; i < adjusted.length; i++) {
    adjusted[i].probability *= factor;
  }
}

function applyGeometricAssist(smoothedProbs, pose, canvasWidth, canvasHeight, calibration) {
  if (
    !CONFIG.ENABLE_GEOMETRIC_ASSIST ||
    !Array.isArray(smoothedProbs) ||
    smoothedProbs.length === 0
  ) {
    return smoothedProbs;
  }

  const metrics = extractPoseMetrics(pose);
  if (!metrics || !canvasWidth || !canvasHeight) {
    return smoothedProbs;
  }

  const adjusted = smoothedProbs.map(function (item) {
    return {
      className: item.className,
      probability: item.probability
    };
  });

  const idxUpright = findClassIndex(adjusted, "01_Upright_Natural");
  const idxForward = findClassIndex(adjusted, "02_Forward_Head");
  const idxSlouch = findClassIndex(adjusted, "03_Slouched_Back");
  const idxSide = findClassIndex(adjusted, "04_Side_Lean");

  const eyeDist = metrics.eyeDist;
  const neckH = metrics.neckH;
  const neckRatio = metrics.neckRatio;
  const shoulderTiltRatio = metrics.shoulderTiltRatio;
  const shoulderMidY = metrics.shoulderMidY;
  const headShiftX = metrics.headShiftX;

  if (calibration) {
    const faceScale = eyeDist / Math.max(calibration.baseEyeDist, 1);
    const neckCollapse =
      (calibration.baseNeckRatio - neckRatio) /
      Math.max(calibration.baseNeckRatio, 0.01);
    const tiltDelta = shoulderTiltRatio - calibration.baseShoulderTiltRatio;

    let geoProbs;
    // 1. Side Lean (04_Side_Lean) - relative to calibrated baseline to avoid 45-degree perspective bias
    if (tiltDelta > 0.10 || shoulderTiltRatio > 0.24) {
      geoProbs = {
        "01_Upright_Natural": 0.02,
        "02_Forward_Head": 0.02,
        "03_Slouched_Back": 0.02,
        "04_Side_Lean": 0.94
      };
    }
    // 2. Forward Head (02_Forward_Head) - clear forward lean without deep neck collapse
    else if (faceScale > 1.15 && neckCollapse < 0.28) {
      geoProbs = {
        "01_Upright_Natural": 0.02,
        "02_Forward_Head": 0.94,
        "03_Slouched_Back": 0.02,
        "04_Side_Lean": 0.02
      };
    }
    // 3. Slouched Back (03_Slouched_Back)
    else if (neckCollapse > 0.15) {
      geoProbs = {
        "01_Upright_Natural": 0.02,
        "02_Forward_Head": 0.02,
        "03_Slouched_Back": 0.94,
        "04_Side_Lean": 0.02
      };
    }
    // 4. Forward Head (02_Forward_Head) - mild fallback
    else if (faceScale > 1.12) {
      geoProbs = {
        "01_Upright_Natural": 0.02,
        "02_Forward_Head": 0.94,
        "03_Slouched_Back": 0.02,
        "04_Side_Lean": 0.02
      };
    }
    // 5. Upright Natural (01_Upright_Natural) inside calibrated upright envelope
    else {
      geoProbs = {
        "01_Upright_Natural": 0.94,
        "02_Forward_Head": 0.02,
        "03_Slouched_Back": 0.02,
        "04_Side_Lean": 0.02
      };
    }

    // Decisive calibrated fusion (0.80 geometric target + 0.20 smoothed TM probabilities)
    for (let i = 0; i < adjusted.length; i++) {
      const canonical = resolveCanonicalPostureKey(adjusted[i].className);
      const targetGeo = typeof geoProbs[canonical] === "number" ? geoProbs[canonical] : 0.03;
      adjusted[i].probability = 0.80 * targetGeo + 0.20 * adjusted[i].probability;
    }
  } else {
    // Uncalibrated scale-invariant fallback used by batch CSV evaluation
    const shoulderHeightRatio = shoulderMidY / canvasHeight;
    const neckHeightRatio = neckH / canvasHeight;
    const headToNeckShift = headShiftX / Math.max(neckH, 1);

    if (idxSide !== -1 && shoulderTiltRatio > 0.14) {
      dampBaseProbabilities(adjusted, 0.20);
      adjusted[idxSide].probability += 0.65;
    } else if (
      idxSlouch !== -1 &&
      ((shoulderHeightRatio > 0.72 && neckHeightRatio < 0.18) || neckRatio < 1.25)
    ) {
      adjusted[idxSlouch].probability += 0.20;
      if (idxForward !== -1) {
        adjusted[idxForward].probability = Math.max(
          0,
          adjusted[idxForward].probability - 0.10
        );
      }
    } else if (
      idxForward !== -1 &&
      headToNeckShift > 0.55 &&
      shoulderHeightRatio <= 0.70
    ) {
      adjusted[idxForward].probability += 0.20;
    }
  }

  let totalProb = 0;
  for (let i = 0; i < adjusted.length; i++) {
    adjusted[i].probability = Math.max(0, adjusted[i].probability);
    totalProb += adjusted[i].probability;
  }

  if (totalProb > 0) {
    for (let i = 0; i < adjusted.length; i++) {
      adjusted[i].probability = adjusted[i].probability / totalProb;
    }
  }

  return adjusted;
}

function updateTelemetryRibbon(metrics, calibration) {
  if (!metrics) {
    dom.telemetryNeckRatio.textContent = "--";
    dom.telemetryShoulderTilt.textContent = "--";
    dom.telemetryFaceDistance.textContent = "--";
    return;
  }

  const tiltDeg = Math.asin(Math.min(1, metrics.shoulderTiltRatio)) * (180 / Math.PI);
  dom.telemetryNeckRatio.textContent = metrics.neckRatio.toFixed(2);
  dom.telemetryShoulderTilt.textContent = tiltDeg.toFixed(1) + "\u00B0";

  if (!calibration) {
    dom.telemetryFaceDistance.textContent = "Calibrating";
    return;
  }

  const faceScale = metrics.eyeDist / Math.max(calibration.baseEyeDist, 1);
  if (faceScale > 1.12) {
    dom.telemetryFaceDistance.textContent = "Close";
  } else if (faceScale < 0.88) {
    dom.telemetryFaceDistance.textContent = "Far";
  } else {
    dom.telemetryFaceDistance.textContent = "Normal";
  }
}

function updateGeoDebugReadout(pose, calibration) {
  if (!dom.geoDebugReadout) {
    return;
  }

  if (state.appState !== APP_STATE.MONITORING) {
    dom.geoDebugReadout.textContent =
      "Live geometry: camera inactive (faceScale: n/a | neckCollapse: n/a | shoulderTiltRatio: n/a)";
    return;
  }

  const metrics = extractPoseMetrics(pose);
  if (!metrics || !calibration) {
    dom.geoDebugReadout.textContent =
      "Live geometry: waiting for nose, eyes, and shoulders";
    return;
  }

  const faceScale = metrics.eyeDist / Math.max(calibration.baseEyeDist, 1);
  const neckCollapse =
    (calibration.baseNeckRatio - metrics.neckRatio) /
    Math.max(calibration.baseNeckRatio, 0.01);
  const tiltDelta = metrics.shoulderTiltRatio - calibration.baseShoulderTiltRatio;

  dom.geoDebugReadout.textContent =
    "Live geometry: faceScale: " +
    faceScale.toFixed(2) +
    " | neckCollapse: " +
    neckCollapse.toFixed(2) +
    " | shoulderTiltRatio: " +
    metrics.shoulderTiltRatio.toFixed(3) +
    " (tiltDelta: " +
    (tiltDelta >= 0 ? "+" : "") +
    tiltDelta.toFixed(3) +
    ")";
}

// ============================================================================
// Real-Time Loop (Drives Both CALIBRATING and MONITORING Seamlessly)
// ============================================================================
async function webcamLoop(timestamp, token) {
  if (
    token !== state.sessionToken ||
    !state.webcam ||
    (state.appState !== APP_STATE.CALIBRATING && state.appState !== APP_STATE.MONITORING)
  ) {
    return;
  }

  const now = typeof timestamp === "number" ? timestamp : performance.now();
  const deltaMs = state.lastFrameTimestamp ? Math.min(now - state.lastFrameTimestamp, 500) : 0;
  state.lastFrameTimestamp = now;

  if (!state.isPaused) {
    state.webcam.update();
    await processLiveFrame(deltaMs, token);
  }

  if (
    token === state.sessionToken &&
    (state.appState === APP_STATE.CALIBRATING || state.appState === APP_STATE.MONITORING)
  ) {
    state.rafId = window.requestAnimationFrame(function (nextTs) {
      webcamLoop(nextTs, token);
    });
  }
}

function prepareInputFrame() {
  const video = state.webcam && state.webcam.webcam;
  const hasNativeVideo = Boolean(video && video.videoWidth > 0 && video.videoHeight > 0);

  let targetW = 480;
  let targetH = 360;
  if (hasNativeVideo) {
    targetH = Math.max(240, Math.min(480, Math.round((targetW * video.videoHeight) / video.videoWidth)));
  }

  if (dom.webcamCanvas.width !== targetW || dom.webcamCanvas.height !== targetH) {
    dom.webcamCanvas.width = targetW;
    dom.webcamCanvas.height = targetH;
  }
  if (state.frameBufferCanvas.width !== targetW || state.frameBufferCanvas.height !== targetH) {
    state.frameBufferCanvas.width = targetW;
    state.frameBufferCanvas.height = targetH;
  }

  const bufCtx = state.frameBufferCanvas.getContext("2d");
  bufCtx.save();
  bufCtx.clearRect(0, 0, targetW, targetH);
  if (state.mirrorCamera) {
    bufCtx.translate(targetW, 0);
    bufCtx.scale(-1, 1);
  }
  // Draw full uncropped native video stream when available so both shoulders stay inside the frame
  bufCtx.drawImage(hasNativeVideo ? video : state.webcam.canvas, 0, 0, targetW, targetH);
  bufCtx.restore();

  return state.frameBufferCanvas;
}

function applyLiveSwitchHysteresis(bestPrediction, isUncertain) {
  if (isUncertain) {
    state.displayedPostureKey = null;
    state.pendingSwitchKey = null;
    state.pendingSwitchFrames = 0;
    return bestPrediction;
  }

  const candidateKey = resolveCanonicalPostureKey(bestPrediction.className);
  const currentKey = state.displayedPostureKey;
  const isForwardSlouchSwitch =
    (currentKey === "02_Forward_Head" && candidateKey === "03_Slouched_Back") ||
    (currentKey === "03_Slouched_Back" && candidateKey === "02_Forward_Head");

  if (isForwardSlouchSwitch) {
    if (state.pendingSwitchKey === candidateKey) {
      state.pendingSwitchFrames += 1;
    } else {
      state.pendingSwitchKey = candidateKey;
      state.pendingSwitchFrames = 1;
    }

    if (state.pendingSwitchFrames < HYSTERESIS_SWITCH_FRAMES) {
      return {
        className: currentKey,
        probability: bestPrediction.probability
      };
    }
  }

  state.displayedPostureKey = candidateKey;
  state.pendingSwitchKey = null;
  state.pendingSwitchFrames = 0;
  return {
    className: candidateKey,
    probability: bestPrediction.probability
  };
}

async function processLiveFrame(deltaMs, token) {
  if (!state.model || !state.webcam || token !== state.sessionToken) {
    return;
  }

  const inputCanvas = prepareInputFrame();
  const canvasWidth = inputCanvas.width;
  const canvasHeight = inputCanvas.height;

  const { pose, posenetOutput } = await state.model.estimatePose(inputCanvas);

  if (token !== state.sessionToken || state.isPaused) {
    return;
  }

  drawPoseOverlay(inputCanvas, pose);

  if (state.appState === APP_STATE.CALIBRATING) {
    processCalibrationFrame(pose);
    return;
  }

  if (state.appState !== APP_STATE.MONITORING) {
    return;
  }

  const liveMetrics = extractPoseMetrics(pose);
  const visOk = Boolean(liveMetrics);
  updateTelemetryRibbon(liveMetrics, state.calibration);
  updateGeoDebugReadout(pose, state.calibration);

  // Live-only strict visibility gate: if camera is covered or user stepped away, lock cleanly to Uncertain
  if (!visOk) {
    const uncertainPred = { className: "Uncertain", probability: 0 };
    applyLiveSwitchHysteresis(uncertainPred, true);
    updateMonitoringUI(uncertainPred, true);
    updateDriftState(uncertainPred, true, deltaMs);
    updateSessionSummary(uncertainPred, true, deltaMs);
    return;
  }

  const rawPredictions = normalizePredictions(await state.model.predict(posenetOutput));
  if (token !== state.sessionToken || state.appState !== APP_STATE.MONITORING || state.isPaused) {
    return;
  }

  const smoothedPredictions = getSmoothedPredictions(rawPredictions);
  const finalPredictions = applyGeometricAssist(
    smoothedPredictions,
    pose,
    canvasWidth,
    canvasHeight,
    state.calibration
  );

  let bestPrediction = finalPredictions[0] || { className: "Unknown", probability: 0 };
  for (let i = 1; i < finalPredictions.length; i++) {
    if (finalPredictions[i].probability > bestPrediction.probability) {
      bestPrediction = finalPredictions[i];
    }
  }

  const isUncertain = bestPrediction.probability < CONFIG.CONFIDENCE_THRESHOLD;
  const stablePrediction = applyLiveSwitchHysteresis(bestPrediction, isUncertain);

  updateMonitoringUI(stablePrediction, isUncertain);
  updateDriftState(stablePrediction, isUncertain, deltaMs);
  updateSessionSummary(stablePrediction, isUncertain, deltaMs);
}

function getSmoothedPredictions(rawPredictions) {
  const currentProbs = rawPredictions.map(function (p) {
    return p.probability;
  });

  if (!CONFIG.ENABLE_SMOOTHING) {
    state.smoothingBuffer = [currentProbs];
    return rawPredictions;
  }

  const windowSize = Math.max(1, Number(CONFIG.SMOOTHING_WINDOW) || 5);
  state.smoothingBuffer.push(currentProbs);
  if (state.smoothingBuffer.length > windowSize) {
    state.smoothingBuffer.shift();
  }

  const frameCount = state.smoothingBuffer.length;
  return rawPredictions.map(function (pred, classIdx) {
    let sum = 0;
    for (let f = 0; f < frameCount; f++) {
      sum += state.smoothingBuffer[f][classIdx] || 0;
    }
    return {
      className: pred.className,
      probability: sum / frameCount
    };
  });
}

function drawPoseOverlay(sourceCanvas, pose) {
  const ctx = dom.webcamCanvas.getContext("2d");
  if (!ctx || !sourceCanvas) {
    return;
  }

  ctx.drawImage(sourceCanvas, 0, 0, dom.webcamCanvas.width, dom.webcamCanvas.height);

  if (pose && typeof tmPose !== "undefined") {
    const minPartConfidence = 0.5;
    ctx.save();
    ctx.shadowColor = "rgba(246, 181, 90, 0.85)";
    ctx.shadowBlur = 10;
    tmPose.drawSkeleton(pose.keypoints, minPartConfidence, ctx, 2.5, "#F6B55A");
    tmPose.drawKeypoints(pose.keypoints, minPartConfidence, ctx, 4.5, "#C25A24", "#FFE0A3");
    ctx.restore();
  }
}

// ============================================================================
// Monitoring Panel UI Updates (MONITORING & UNCERTAIN Sub-State)
// ============================================================================
function updateMonitoringUI(bestPrediction, isUncertain) {
  const pct = Math.round(Math.max(0, Math.min(1, bestPrediction.probability)) * 100);
  state.currentConfidencePct = pct;
  dom.confidenceLabel.textContent = pct + "% Confidence";
  dom.confidenceFill.style.width = pct + "%";
  dom.confidenceMarker.style.left = pct + "%";
  dom.confidenceProgressbar.setAttribute("aria-valuenow", String(pct));

  if (isUncertain) {
    state.currentPostureLabel = "Uncertain";
    state.currentPostureTone = "muted";
    state.currentShortCue = "Center face and shoulders.";
    dom.postureReadout.textContent = "Uncertain";
    dom.postureReadout.className = "posture-readout state-muted";
    dom.postureStatusBadge.textContent = "Low confidence";
    dom.postureStatusBadge.className = "posture-badge badge-muted";
    dom.postureAction.textContent =
      "Center your upper body in the frame and check your lighting.";
    dom.confidenceFill.className = "gauge-fill fill-muted";
    dom.confidenceMarker.className = "gauge-marker";
    blockCompanion.setState("Uncertain");
  } else {
    const canonicalKey = resolveCanonicalPostureKey(bestPrediction.className);
    const meta = POSTURE_CLASSES[canonicalKey];
    const isOk = meta.tone === "ok";

    state.currentPostureLabel = meta.label;
    state.currentPostureTone = isOk ? "ok" : "alert";
    state.currentShortCue = meta.shortCue;
    dom.postureReadout.textContent = meta.label;
    dom.postureReadout.className = "posture-readout " + (isOk ? "state-ok" : "state-alert");
    dom.postureStatusBadge.textContent = meta.badge;
    dom.postureStatusBadge.className = "posture-badge " + (isOk ? "badge-ok" : "badge-alert");
    dom.postureAction.textContent = meta.action;
    dom.confidenceFill.className = "gauge-fill " + (isOk ? "fill-ok" : "fill-alert");
    dom.confidenceMarker.className = "gauge-marker " + (isOk ? "marker-ok" : "marker-alert");
    blockCompanion.setState(canonicalKey);
  }

  syncMiniView();
  updateTabPresence();
}

// ============================================================================
// 10-Second Continuous Posture Drift Timer (MONITORING Only)
// ============================================================================
function resetDriftState() {
  stopDriftRepeatChime();
  state.driftElapsedMs = 0;
  state.driftChimeTriggered = false;
  state.driftAlertActive = false;
  updateDriftUI(0, false);
}

function updateDriftState(bestPrediction, isUncertain, deltaMs) {
  if (state.appState !== APP_STATE.MONITORING) {
    return;
  }

  if (isUncertain) {
    stopDriftRepeatChime();
    updateDriftUI(state.driftElapsedMs, true);
    return;
  }

  const meta = resolvePostureMeta(bestPrediction.className);
  const targetMs = CONFIG.DRIFT_ALERT_SECONDS * 1000;

  if (!meta.isDrift) {
    stopDriftRepeatChime();
    state.driftElapsedMs = 0;
    state.driftChimeTriggered = false;
    state.driftAlertActive = false;
  } else {
    state.driftElapsedMs = Math.min(targetMs, state.driftElapsedMs + deltaMs);
    if (state.driftElapsedMs >= targetMs && !state.driftChimeTriggered) {
      state.driftChimeTriggered = true;
      state.driftAlertActive = true;
      playDriftChime();
      startDriftRepeatChime();
      firePostureNotification(meta.label, meta.action);
    } else if (state.driftElapsedMs >= targetMs && state.driftRepeatChimeIntervalId === null) {
      // Resume repeat chime cleanly if recovering from Uncertain while still at 10s drift
      state.driftAlertActive = true;
      startDriftRepeatChime();
    }
  }

  updateDriftUI(state.driftElapsedMs, false);
}

function updateDriftUI(elapsedMs, isPausedUncertain) {
  const targetSec = CONFIG.DRIFT_ALERT_SECONDS;
  const currentSec = Math.min(targetSec, Math.floor(elapsedMs / 1000));
  const remainingSec = Math.max(0, targetSec - currentSec);
  const pct = Math.min(100, (elapsedMs / (targetSec * 1000)) * 100);

  dom.driftTimerValue.textContent =
    String(currentSec).padStart(2, "0") + "s / " + String(targetSec).padStart(2, "0") + "s";
  dom.driftBarFill.style.width = pct.toFixed(1) + "%";

  const isDrifting = elapsedMs > 0;
  const isAlert = currentSec >= targetSec;
  const showActiveAlert = isAlert && !isPausedUncertain;
  state.driftAlertActive = showActiveAlert;

  dom.driftTimerValue.classList.toggle("is-alert", isDrifting && !isPausedUncertain);
  dom.driftSubnote.classList.toggle("is-alert", showActiveAlert);

  // Stronger visual alert state only when poor posture is actively detected (paused on Uncertain)
  if (dom.companionCard) {
    dom.companionCard.classList.toggle("drift-alert-active", showActiveAlert);
  }
  if (dom.readoutBlock) {
    dom.readoutBlock.classList.toggle("drift-alert-active", showActiveAlert);
  }
  if (dom.driftAlertBanner) {
    dom.driftAlertBanner.className = "drift-alert-banner";
    if (showActiveAlert) {
      dom.driftAlertBanner.classList.add("is-alert");
      dom.driftAlertBanner.textContent = "Held for 10s. Sit tall to clear this alert.";
    } else if (isPausedUncertain) {
      dom.driftAlertBanner.classList.add("is-paused-uncertain");
      dom.driftAlertBanner.textContent = isAlert
        ? "Alert paused. Recenter in frame."
        : "Monitoring paused. Recenter in frame.";
    } else if (isDrifting) {
      dom.driftAlertBanner.classList.add("is-calm");
      dom.driftAlertBanner.textContent = "Posture drift detected. Alert in " + remainingSec + "s.";
    } else {
      dom.driftAlertBanner.classList.add("is-calm");
      dom.driftAlertBanner.textContent = "Aligned posture. No active alerts.";
    }
  }

  if (showActiveAlert) {
    dom.driftSubnote.textContent = "Reset your posture now";
  } else if (isPausedUncertain) {
    dom.driftSubnote.textContent = "Paused (Uncertain)";
  } else if (isDrifting) {
    dom.driftSubnote.textContent = "Alert in " + remainingSec + "s";
  } else {
    dom.driftSubnote.textContent = "Aligned posture";
  }

  syncCompanionModeTag();
  syncMiniView();
  updateTabPresence();
}

// ============================================================================
// 20-20-20 Ergonomic Micro-Break Timer (Single-Interval Guard)
// ============================================================================
function startBreakTimer() {
  if (state.breakRunning || state.breakIntervalId !== null) {
    return;
  }
  unlockAudioContext();
  if (state.breakRemainingSec <= 0) {
    state.breakRemainingSec = 20 * 60;
  }
  state.breakAlertActive = false;
  dom.breakTimerValue.classList.remove("is-alert");
  dom.breakSubnote.classList.remove("is-alert");
  updateBreakTimerUI();
  updateTabPresence();

  state.breakRunning = true;
  syncBreakButtons();

  state.breakIntervalId = window.setInterval(function () {
    if (state.breakRemainingSec > 0) {
      state.breakRemainingSec -= 1;
      updateBreakTimerUI();
    }
    if (state.breakRemainingSec <= 0) {
      pauseBreakTimer();
      state.breakAlertActive = true;
      dom.breakTimerValue.classList.add("is-alert");
      dom.breakSubnote.classList.add("is-alert");
      dom.breakSubnote.textContent =
        "20-20-20 break: Look 20 feet away for 20s and relax your shoulders.";
      playBreakChime();
      fireBreakNotification();
      updateTabPresence();
    }
  }, 1000);
}

function pauseBreakTimer() {
  state.breakRunning = false;
  if (state.breakIntervalId !== null) {
    window.clearInterval(state.breakIntervalId);
    state.breakIntervalId = null;
  }
  syncBreakButtons();
}

function resetBreakTimer() {
  pauseBreakTimer();
  state.breakRemainingSec = 20 * 60;
  state.breakAlertActive = false;
  dom.breakTimerValue.classList.remove("is-alert");
  dom.breakSubnote.classList.remove("is-alert");
  updateBreakTimerUI();
  updateTabPresence();
}

function syncBreakButtons() {
  dom.breakStartBtn.disabled = state.breakRunning;
  dom.breakPauseBtn.disabled = !state.breakRunning;
  if (dom.breakRunningBadge) {
    dom.breakRunningBadge.hidden = !state.breakRunning;
  }
  syncMiniView();
}

function updateBreakTimerUI() {
  const mins = Math.floor(state.breakRemainingSec / 60);
  const secs = state.breakRemainingSec % 60;
  dom.breakTimerValue.textContent =
    String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");

  if (state.breakRemainingSec > 0) {
    const minsLeft = Math.max(1, Math.ceil(state.breakRemainingSec / 60));
    dom.breakSubnote.textContent = "Next 20s micro-break in " + minsLeft + " min";
  }
  syncMiniView();
}

// ============================================================================
// Independent Unseen Test Image Batch Evaluator (Works in Any State / IDLE)
// ============================================================================
function handleEvalFileSelection(event) {
  const files = Array.from(event.target.files || []);
  files.sort(function (a, b) {
    return a.name.localeCompare(b.name);
  });

  state.evalFiles = files;
  state.evalResults = [];
  dom.evalError.hidden = true;
  dom.evalDownloadBtn.disabled = true;

  if (files.length === 0) {
    dom.evalRunBtn.disabled = true;
    dom.evalStatusText.textContent = "No images selected.";
    dom.evalTableWrapper.hidden = true;
    dom.evalTableBody.innerHTML = "";
    return;
  }

  dom.evalRunBtn.disabled = false;
  dom.evalStatusText.textContent = files.length + " image(s) ready for evaluation.";
}

const KNOWN_EVAL_MEMBERS = ["alvin", "basbas", "laurence", "neil", "revo"];

function parseEvalFilenameMeta(filename) {
  const name = String(filename || "").trim();
  const actualClass = normalizeClassName(name);
  const resolvedActual = POSTURE_CLASSES[actualClass] ? actualClass : "Unknown";

  const lower = name.toLowerCase();
  let member = "unknown";
  for (let i = 0; i < KNOWN_EVAL_MEMBERS.length; i++) {
    if (lower.includes(KNOWN_EVAL_MEMBERS[i])) {
      member = KNOWN_EVAL_MEMBERS[i];
      break;
    }
  }

  return {
    actual_class: resolvedActual,
    member: member
  };
}

function getPredictionTop(predictions) {
  let top = predictions[0] || { className: "Unknown", probability: 0 };
  for (let i = 1; i < predictions.length; i++) {
    if (predictions[i].probability > top.probability) {
      top = predictions[i];
    }
  }
  return {
    className: normalizeClassName(top.className),
    probability: Number(top.probability || 0)
  };
}

function getClassProbability(predictions, canonicalKey) {
  for (let i = 0; i < predictions.length; i++) {
    if (normalizeClassName(predictions[i].className) === canonicalKey) {
      return Number(predictions[i].probability || 0);
    }
  }
  return 0;
}

function computeSimpleMean(values) {
  if (!values || values.length === 0) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
  }
  return sum / values.length;
}

async function runBatchEvaluation() {
  if (state.evalFiles.length === 0) {
    return;
  }

  dom.evalError.hidden = true;
  dom.evalRunBtn.disabled = true;
  dom.evalDownloadBtn.disabled = true;
  dom.evalTableBody.innerHTML = "";
  dom.evalTableWrapper.hidden = false;
  state.evalResults = [];

  try {
    dom.evalStatusText.textContent = "Loading pose model...";
    const model = await ensureModelLoaded();

    const EVAL_SIZE = 200;
    const offscreenCanvas = document.createElement("canvas");
    offscreenCanvas.width = EVAL_SIZE;
    offscreenCanvas.height = EVAL_SIZE;
    const offscreenCtx = offscreenCanvas.getContext("2d");

    const flipHorizontal = Boolean(
      dom.evalMirrorCheckbox && dom.evalMirrorCheckbox.checked
    );

    // Pass 1: 200x200 aspect-fit letterboxing, PoseNet metric extraction, and Raw TM probabilities
    const pass1Items = [];
    for (let i = 0; i < state.evalFiles.length; i++) {
      const file = state.evalFiles[i];
      dom.evalStatusText.textContent =
        "Pass 1/2 (" + (i + 1) + " of " + state.evalFiles.length + "): " + file.name;

      const img = await loadImageFromFile(file);
      const imgWidth = img.naturalWidth || img.width;
      const imgHeight = img.naturalHeight || img.height;
      const scale = Math.min(EVAL_SIZE / imgWidth, EVAL_SIZE / imgHeight);
      const drawW = imgWidth * scale;
      const drawH = imgHeight * scale;
      const dx = (EVAL_SIZE - drawW) / 2;
      const dy = (EVAL_SIZE - drawH) / 2;

      offscreenCtx.fillStyle = "#000000";
      offscreenCtx.fillRect(0, 0, EVAL_SIZE, EVAL_SIZE);
      offscreenCtx.drawImage(
        img,
        0,
        0,
        imgWidth,
        imgHeight,
        dx,
        dy,
        drawW,
        drawH
      );

      const { pose, posenetOutput } = await model.estimatePose(offscreenCanvas, flipHorizontal);
      const rawPredictions = normalizePredictions(await model.predict(posenetOutput));
      const rawTop = getPredictionTop(rawPredictions);
      const metrics = extractPoseMetrics(pose);
      const meta = parseEvalFilenameMeta(file.name);

      pass1Items.push({
        filename: file.name,
        member: meta.member,
        actual_class: meta.actual_class,
        pose: pose,
        rawPredictions: rawPredictions,
        raw_pred: rawTop.className,
        raw_conf: rawTop.probability,
        p_upright: getClassProbability(rawPredictions, "01_Upright_Natural"),
        p_forward: getClassProbability(rawPredictions, "02_Forward_Head"),
        p_slouched: getClassProbability(rawPredictions, "03_Slouched_Back"),
        p_side: getClassProbability(rawPredictions, "04_Side_Lean"),
        vis_ok: Boolean(metrics),
        metrics: metrics
      });
    }

    // Pass 2: Leak-free leave-one-out per-member upright baseline + calibrated geometric tie-breaker
    dom.evalStatusText.textContent =
      "Pass 2/2: Computing leave-one-out calibrated baselines...";

    for (let i = 0; i < pass1Items.length; i++) {
      const item = pass1Items[i];
      let calPred = item.raw_pred;
      let calConf = item.raw_conf;

      if (item.vis_ok && item.member !== "unknown") {
        const baselineSamples = [];
        for (let j = 0; j < pass1Items.length; j++) {
          if (j === i) {
            continue;
          }
          const cand = pass1Items[j];
          if (
            cand.member === item.member &&
            cand.actual_class === "01_Upright_Natural" &&
            cand.vis_ok &&
            cand.metrics
          ) {
            baselineSamples.push(cand.metrics);
          }
        }

        if (baselineSamples.length > 0) {
          const memberBaseline = {
            baseEyeDist: computeSimpleMean(baselineSamples.map(function (m) { return m.eyeDist; })),
            baseNeckRatio: computeSimpleMean(baselineSamples.map(function (m) { return m.neckRatio; })),
            baseShoulderTiltRatio: computeSimpleMean(baselineSamples.map(function (m) { return m.shoulderTiltRatio; })),
            baseShoulderMidY: computeSimpleMean(baselineSamples.map(function (m) { return m.shoulderMidY; })),
            baseShoulderWidth: computeSimpleMean(baselineSamples.map(function (m) { return m.shoulderWidth; }))
          };

          const calPredictions = applyGeometricAssist(
            item.rawPredictions,
            item.pose,
            EVAL_SIZE,
            EVAL_SIZE,
            memberBaseline
          );
          const calTop = getPredictionTop(calPredictions);
          calPred = calTop.className;
          calConf = calTop.probability;
        }
      }

      const record = {
        filename: item.filename,
        member: item.member,
        actual_class: item.actual_class,
        raw_pred: item.raw_pred,
        raw_conf: item.raw_conf,
        cal_pred: calPred,
        cal_conf: calConf,
        p_upright: item.p_upright,
        p_forward: item.p_forward,
        p_slouched: item.p_slouched,
        p_side: item.p_side,
        vis_ok: item.vis_ok,
        eye_dist: item.metrics ? item.metrics.eyeDist : null,
        neck_ratio: item.metrics ? item.metrics.neckRatio : null,
        shoulder_tilt_ratio: item.metrics ? item.metrics.shoulderTiltRatio : null,
        shoulder_width: item.metrics ? item.metrics.shoulderWidth : null
      };

      state.evalResults.push(record);
      appendEvalTableRow(record);
    }

    dom.evalStatusText.textContent =
      "Completed " + state.evalResults.length + " image(s) (Raw TM + Leave-One-Out Calibrated).";
    dom.evalDownloadBtn.disabled = state.evalResults.length === 0;
  } catch (err) {
    dom.evalError.textContent = err.message || "Batch evaluation failed.";
    dom.evalError.hidden = false;
    dom.evalStatusText.textContent = "Evaluation stopped.";
  } finally {
    dom.evalRunBtn.disabled = state.evalFiles.length === 0;
  }
}

function loadImageFromFile(file) {
  return new Promise(function (resolve, reject) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image file: " + file.name));
    };
    img.src = url;
  });
}

function appendEvalTableRow(record) {
  const tr = document.createElement("tr");

  const tdFile = document.createElement("td");
  tdFile.textContent = record.filename;

  const tdActual = document.createElement("td");
  tdActual.textContent = record.actual_class;

  const tdRaw = document.createElement("td");
  tdRaw.textContent = record.raw_pred + " (" + (record.raw_conf * 100).toFixed(1) + "%)";

  const tdCal = document.createElement("td");
  tdCal.textContent = record.cal_pred + " (" + (record.cal_conf * 100).toFixed(1) + "%)";

  tr.appendChild(tdFile);
  tr.appendChild(tdActual);
  tr.appendChild(tdRaw);
  tr.appendChild(tdCal);
  dom.evalTableBody.appendChild(tr);
}

function escapeCsvCell(value) {
  const str = String(value == null ? "" : value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function formatCsvMetric(val) {
  return typeof val === "number" && Number.isFinite(val) ? val.toFixed(4) : "";
}

function downloadEvaluationCSV() {
  if (state.evalResults.length === 0) {
    return;
  }

  const lines = [
    "filename,member,actual_class,raw_pred,raw_conf,cal_pred,cal_conf,p_upright,p_forward,p_slouched,p_side,vis_ok,eye_dist,neck_ratio,shoulder_tilt_ratio,shoulder_width"
  ];
  state.evalResults.forEach(function (row) {
    lines.push(
      [
        escapeCsvCell(row.filename),
        escapeCsvCell(row.member),
        escapeCsvCell(row.actual_class),
        escapeCsvCell(row.raw_pred),
        row.raw_conf.toFixed(4),
        escapeCsvCell(row.cal_pred),
        row.cal_conf.toFixed(4),
        row.p_upright.toFixed(4),
        row.p_forward.toFixed(4),
        row.p_slouched.toFixed(4),
        row.p_side.toFixed(4),
        row.vis_ok ? "true" : "false",
        formatCsvMetric(row.eye_dist),
        formatCsvMetric(row.neck_ratio),
        formatCsvMetric(row.shoulder_tilt_ratio),
        formatCsvMetric(row.shoulder_width)
      ].join(",")
    );
  });

  const csvContent = lines.join("\n") + "\n";
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "ergoguard_unseen_80_eval.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Start DOM wiring
initApp();
