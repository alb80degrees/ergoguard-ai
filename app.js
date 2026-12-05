// ============================================================================
// ErgoGuard AI Configuration (Phase 3 v2 Refined)
// ============================================================================
const CONFIG = {
  // Active Teachable Machine Pose cloud URL (change to "./my_model/" if local model files are placed in my_model/)
  MODEL_URL: "https://teachablemachine.withgoogle.com/models/Af3zj9XG9/",
  MODEL_VERSION: "v2 (Refined)",
  CONFIDENCE_THRESHOLD: 0.75, // Suppress posture labels and show Uncertain state below 75%
  ENABLE_SMOOTHING: true,     // 5-frame moving average across class probabilities
  SMOOTHING_WINDOW: 5,
  ENABLE_GEOMETRIC_ASSIST: true, // Hybrid PoseNet keypoint tie-breaker and multi-angle support
  DRIFT_ALERT_SECONDS: 10
};

const CALIBRATION_TARGET_FRAMES = 10;

// Class mapping for display names, semantic tone, and ergonomic next actions
const POSTURE_CLASSES = {
  "01_Upright_Natural": {
    label: "Upright",
    tone: "ok",
    isDrift: false,
    action: "Aligned posture. Keep your screen at eye level, shoulders relaxed, and feet flat."
  },
  "02_Forward_Head": {
    label: "Forward head",
    tone: "alert",
    isDrift: true,
    action: "Forward head detected. Gently tuck your chin back 2 cm, pull shoulders down, and raise your screen closer to eye level."
  },
  "03_Slouched_Back": {
    label: "Slouched back",
    tone: "alert",
    isDrift: true,
    action: "Slouched back detected. Sit back against your chair, plant both feet flat, and hold a 10-second chest-opener stretch."
  },
  "04_Side_Lean": {
    label: "Side lean",
    tone: "alert",
    isDrift: true,
    action: "Side lean detected. Uncross your legs, balance your weight evenly on both hips, and take weight off your resting elbow."
  }
};

// Alias 01_Upright_Neutral if older v1 metadata is loaded
POSTURE_CLASSES["01_Upright_Neutral"] = POSTURE_CLASSES["01_Upright_Natural"];

function resolveCanonicalPostureKey(rawClassName) {
  if (
    rawClassName === "01_Upright_Natural" ||
    rawClassName === "02_Forward_Head" ||
    rawClassName === "03_Slouched_Back" ||
    rawClassName === "04_Side_Lean"
  ) {
    return rawClassName;
  }
  const normalized = String(rawClassName || "").toLowerCase();
  if (
    normalized.includes("upright") ||
    normalized.includes("natural") ||
    normalized.includes("neutral")
  ) {
    return "01_Upright_Natural";
  }
  if (normalized.includes("forward") || normalized.includes("head")) {
    return "02_Forward_Head";
  }
  if (normalized.includes("slouch")) {
    return "03_Slouched_Back";
  }
  if (normalized.includes("side") || normalized.includes("lean")) {
    return "04_Side_Lean";
  }
  return "02_Forward_Head";
}

// ============================================================================
// Side-View Desk ASCII Frames (Strict 9 lines tall x 30 chars wide per frame)
// ============================================================================
const ASCII_FRAMES = {
  Idle: [
    [
      "                              ",
      "                      ( )     ",
      "   |                   )      ",
      "   |             /            ",
      "   |         ___/     |_|)    ",
      "   |        ================  ",
      "   |====     |            |   ",
      "     |       |            |   ",
      "    _|_      |            |   "
    ],
    [
      "                              ",
      "                      ) (     ",
      "   |                  (       ",
      "   |             /            ",
      "   |         ___/     |_|)    ",
      "   |        ================  ",
      "   |====     |            |   ",
      "     |       |            |   ",
      "    _|_      |            |   "
    ],
    [
      "                              ",
      "                      ( )     ",
      "   |                    )     ",
      "   |             /            ",
      "   |         ___/     |_|)    ",
      "   |        ================  ",
      "   |====     |            |   ",
      "     |       |            |   ",
      "    _|_      |            |   "
    ]
  ],

  "01_Upright_Natural": [
    [
      "                              ",
      "     ___              ( )     ",
      "   | (o >              )      ",
      "   |  |          /            ",
      "   |  |\\____.___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "                              ",
      "     ___              ) (     ",
      "   | (o >             (       ",
      "   |  |          /            ",
      "   |  |\\____'___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "                              ",
      "     ___              ( )     ",
      "   | (- >               )     ",
      "   |  |          /            ",
      "   |  |\\____.___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ]
  ],

  "02_Forward_Head": [
    [
      "                              ",
      "        ___           ( )     ",
      "   |   (> >            )      ",
      "   |  _/         /            ",
      "   |  |\\____.___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "                              ",
      "         ___          ) (     ",
      "   |  ~ (> >          (       ",
      "   |  __/        /            ",
      "   |  |\\____.___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "                              ",
      "         ___          ( )     ",
      "   |   ~(- >            )     ",
      "   |  __/        /            ",
      "   |  |\\____.___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ]
  ],

  "03_Slouched_Back": [
    [
      "                              ",
      "                      ( )     ",
      "   |    ___            )      ",
      "   |   / (o >    /            ",
      "   |  (   \\__.__/     |_|)    ",
      "   |   \\___ ================  ",
      "   |====   \\ |            |   ",
      "     |     | |            |   ",
      "    _|_    |_|            |   "
    ],
    [
      "                              ",
      "                      ) (     ",
      "   |    ___           (       ",
      "   |   / (- > .  /            ",
      "   |  (   \\__.__/     |_|)    ",
      "   |   \\___ ================  ",
      "   |====   \\ |            |   ",
      "     |     | |            |   ",
      "    _|_    |_|            |   "
    ],
    [
      "                              ",
      "                      ( )     ",
      "   |    ___             )     ",
      "   |   / (= >    /            ",
      "   |  (   \\__.__/     |_|)    ",
      "   |   \\___ ================  ",
      "   |====   \\ |            |   ",
      "     |     | |            |   ",
      "    _|_    |_|            |   "
    ]
  ],

  "04_Side_Lean": [
    [
      "                              ",
      "                      ( )     ",
      "   |      ___          )      ",
      "   |     (o >    /            ",
      "   |     / |)___/     |_|)    ",
      "   |    /__ ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "                              ",
      "                      ) (     ",
      "   |      ___         (       ",
      "   |     (o_>    /            ",
      "   |     / /)___/     |_|)    ",
      "   |    /__ ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "                              ",
      "                      ( )     ",
      "   |      ___           )     ",
      "   |     (- >    /            ",
      "   |     / |)___/     |_|)    ",
      "   |    /__ ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ]
  ],

  Uncertain: [
    [
      "                              ",
      "     ___  ?           ( )     ",
      "   | (o >              )      ",
      "   |  |          /            ",
      "   |  |\\___  ___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "          ?                   ",
      "     ___              ) (     ",
      "   | (o_>             (       ",
      "   |  |          /            ",
      "   |  |\\___  ___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "          ?                   ",
      "     ___              ( )     ",
      "   | (- >               )     ",
      "   |  |          /            ",
      "   |  |\\___  ___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ]
  ],

  Transition_Reset: [
    [
      "         +                    ",
      "     ___              ( )     ",
      "   | (^ >              )      ",
      "   |  |          /            ",
      "   |  |\\___  ___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ],
    [
      "          +                   ",
      "     ___              ) (     ",
      "   | (o >             (       ",
      "   |  |          /            ",
      "   |  |\\____.___/     |_|)    ",
      "   |  |___  ================  ",
      "   |====  \\  |            |   ",
      "     |    |  |            |   ",
      "    _|_   |__|            |   "
    ]
  ]
};

// ============================================================================
// AsciiCompanion Controller (Calm 550ms tactile loop + Transition_Reset)
// ============================================================================
function createAsciiCompanion() {
  const POOR_STATES = {
    "02_Forward_Head": true,
    "03_Slouched_Back": true,
    "04_Side_Lean": true
  };

  let stageEl = null;
  let landingEl = null;
  let currentState = "Idle";
  let isTransitioning = false;
  let frameIndex = 0;
  let landingFrameIndex = 0;
  let loopTimerId = null;
  let transitionTimerId = null;
  let landingTimerId = null;
  let driftAlertActive = false;
  let sessionActive = false;
  let reducedMotion = false;

  function checkReducedMotion() {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    return false;
  }

  function clearWorkspaceTimers() {
    if (loopTimerId) {
      window.clearInterval(loopTimerId);
      loopTimerId = null;
    }
    if (transitionTimerId) {
      window.clearTimeout(transitionTimerId);
      transitionTimerId = null;
    }
  }

  function clearLandingTimer() {
    if (landingTimerId) {
      window.clearInterval(landingTimerId);
      landingTimerId = null;
    }
  }

  function getToneClass(stateKey) {
    if (stateKey === "01_Upright_Natural" || stateKey === "Transition_Reset") {
      return "ascii-ok";
    }
    if (POOR_STATES[stateKey]) {
      return "ascii-alert";
    }
    if (stateKey === "Uncertain") {
      return "ascii-muted";
    }
    return "";
  }

  function applyStageColor(stateKey) {
    if (!stageEl) {
      return;
    }
    stageEl.classList.remove("ascii-ok", "ascii-alert", "ascii-muted");
    const cls = getToneClass(stateKey);
    if (cls) {
      stageEl.classList.add(cls);
    }
  }

  function buildFrameText(lines, injectDriftMarker, tickIndex) {
    if (!injectDriftMarker) {
      return lines.join("\n");
    }
    const copy = lines.slice();
    // Subtle '!' pulse beside the chair/figure while 10s posture drift alert is active
    const alertRow = !reducedMotion && tickIndex % 2 === 1 ? 1 : 2;
    const targetLine = copy[alertRow] || "";
    if (targetLine.length >= 3) {
      copy[alertRow] = " ! " + targetLine.slice(3);
    }
    return copy.join("\n");
  }

  function renderWorkspaceFrame(framesKey, idx) {
    if (!stageEl) {
      return;
    }
    const frames = ASCII_FRAMES[framesKey] || ASCII_FRAMES.Idle;
    const safeIdx = idx % frames.length;
    const showMarker = driftAlertActive && Boolean(POOR_STATES[currentState]);
    stageEl.textContent = buildFrameText(frames[safeIdx], showMarker, safeIdx);
  }

  function renderLandingFrame(idx) {
    if (!landingEl) {
      return;
    }
    const frames = ASCII_FRAMES.Idle;
    const safeIdx = idx % frames.length;
    landingEl.textContent = frames[safeIdx].join("\n");
  }

  function startLandingLoop() {
    clearLandingTimer();
    landingFrameIndex = 0;
    renderLandingFrame(0);
    if (reducedMotion || sessionActive) {
      return;
    }
    landingTimerId = window.setInterval(function () {
      landingFrameIndex = (landingFrameIndex + 1) % ASCII_FRAMES.Idle.length;
      renderLandingFrame(landingFrameIndex);
    }, 550);
  }

  function startLoop(stateKey) {
    clearWorkspaceTimers();
    isTransitioning = false;
    frameIndex = 0;
    applyStageColor(stateKey);
    renderWorkspaceFrame(stateKey, 0);

    if (reducedMotion || !sessionActive) {
      return;
    }

    const frames = ASCII_FRAMES[stateKey] || ASCII_FRAMES.Idle;
    loopTimerId = window.setInterval(function () {
      frameIndex = (frameIndex + 1) % frames.length;
      renderWorkspaceFrame(stateKey, frameIndex);
    }, 550);
  }

  function playResetTransition() {
    clearWorkspaceTimers();
    isTransitioning = true;
    applyStageColor("Transition_Reset");
    renderWorkspaceFrame("Transition_Reset", 0);

    transitionTimerId = window.setTimeout(function () {
      if (!sessionActive || currentState !== "01_Upright_Natural") {
        return;
      }
      renderWorkspaceFrame("Transition_Reset", 1);

      transitionTimerId = window.setTimeout(function () {
        isTransitioning = false;
        transitionTimerId = null;
        if (sessionActive && currentState === "01_Upright_Natural") {
          startLoop("01_Upright_Natural");
        }
      }, 350);
    }, 350);
  }

  return {
    init: function (workspacePre, landingPre) {
      stageEl = workspacePre;
      landingEl = landingPre;
      reducedMotion = checkReducedMotion();

      if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        const onChange = function (e) {
          reducedMotion = Boolean(e.matches);
          if (sessionActive) {
            startLoop(currentState);
          } else {
            clearWorkspaceTimers();
            renderWorkspaceFrame("Idle", 0);
            startLandingLoop();
          }
        };
        if (typeof mq.addEventListener === "function") {
          mq.addEventListener("change", onChange);
        }
      }

      applyStageColor("Idle");
      renderWorkspaceFrame("Idle", 0);
      startLandingLoop();
    },

    startSession: function () {
      sessionActive = true;
      driftAlertActive = false;
      clearLandingTimer();
      renderLandingFrame(0);
      currentState = "Uncertain";
      startLoop("Uncertain");
    },

    setState: function (newState) {
      if (!ASCII_FRAMES[newState]) {
        return;
      }
      if (newState === currentState) {
        return;
      }

      const previousState = currentState;
      currentState = newState;

      if (!sessionActive) {
        applyStageColor(newState);
        renderWorkspaceFrame(newState, 0);
        return;
      }

      // Play charming 2-frame shoulder-roll reset (~700ms) when recovering from poor posture
      if (
        !reducedMotion &&
        Boolean(POOR_STATES[previousState]) &&
        newState === "01_Upright_Natural"
      ) {
        playResetTransition();
        return;
      }

      startLoop(newState);
    },

    setDriftAlert: function (isActive) {
      const next = Boolean(isActive);
      if (next === driftAlertActive) {
        return;
      }
      driftAlertActive = next;
      if (sessionActive && !isTransitioning) {
        renderWorkspaceFrame(currentState, reducedMotion ? 0 : frameIndex);
      }
    },

    stopSession: function () {
      sessionActive = false;
      driftAlertActive = false;
      isTransitioning = false;
      currentState = "Idle";
      clearWorkspaceTimers();
      applyStageColor("Idle");
      renderWorkspaceFrame("Idle", 0);
      startLandingLoop();
    }
  };
}

const asciiCompanion = createAsciiCompanion();

function resolvePostureMeta(rawClassName) {
  if (POSTURE_CLASSES[rawClassName]) {
    return POSTURE_CLASSES[rawClassName];
  }
  const normalized = String(rawClassName || "").toLowerCase();
  if (
    normalized.includes("upright") ||
    normalized.includes("natural") ||
    normalized.includes("neutral")
  ) {
    return POSTURE_CLASSES["01_Upright_Natural"];
  }
  if (normalized.includes("forward") || normalized.includes("head")) {
    return POSTURE_CLASSES["02_Forward_Head"];
  }
  if (normalized.includes("slouch")) {
    return POSTURE_CLASSES["03_Slouched_Back"];
  }
  if (normalized.includes("side") || normalized.includes("lean")) {
    return POSTURE_CLASSES["04_Side_Lean"];
  }
  return {
    label: rawClassName || "Posture check",
    tone: "alert",
    isDrift: true,
    action: "Adjust your sitting position so your spine is neutral and shoulders stay level."
  };
}

// Helper to locate canonical posture class indices inside a Teachable Machine prediction array
function findClassIndex(predictions, targetKey) {
  const exactIdx = predictions.findIndex(function (p) {
    return p.className === targetKey;
  });
  if (exactIdx !== -1) {
    return exactIdx;
  }

  return predictions.findIndex(function (p) {
    const name = String(p.className || "").toLowerCase();
    if (targetKey === "01_Upright_Natural") {
      return name.includes("upright") || name.includes("natural") || name.includes("neutral");
    }
    if (targetKey === "02_Forward_Head") {
      return name.includes("forward") || name.includes("head");
    }
    if (targetKey === "03_Slouched_Back") {
      return name.includes("slouch");
    }
    if (targetKey === "04_Side_Lean") {
      return name.includes("side") || name.includes("lean");
    }
    return false;
  });
}

// Application Runtime State
const state = {
  model: null,
  maxPredictions: 0,
  webcam: null,
  mirrorCamera: true,
  frameBufferCanvas: null,
  isRunning: false,
  isStarting: false,
  rafId: null,
  soundEnabled: true,
  audioCtx: null,

  // 5-frame moving average buffer: array of arrays of class probabilities
  smoothingBuffer: [],

  // 1-click multi-angle upright calibration state
  calibration: null,
  isCalibrating: false,
  calibrationSamples: [],

  // 10-second continuous poor posture drift tracking
  driftElapsedMs: 0,
  lastFrameTimestamp: null,
  driftChimeTriggered: false,

  // 20-20-20 micro-break timer (20 minutes = 1200 seconds)
  breakRemainingSec: 20 * 60,
  breakIntervalId: null,
  breakRunning: false,

  // Unseen test image evaluator results
  evalFiles: [],
  evalResults: []
};

// DOM References
const dom = {
  topSessionBtn: document.getElementById("top-session-btn"),
  landingStartBtn: document.getElementById("landing-start-btn"),
  soundToggleBtn: document.getElementById("sound-toggle-btn"),
  calibrateBtn: document.getElementById("calibrate-btn"),
  mirrorToggleBtn: document.getElementById("mirror-toggle-btn"),
  calibrationStatus: document.getElementById("calibration-status"),
  calibrationResetBtn: document.getElementById("calibration-reset-btn"),
  modelVersionLabel: document.getElementById("model-version-label"),

  setupScreen: document.getElementById("setup-screen"),
  landingAsciiStage: document.getElementById("landing-ascii-stage"),
  setupError: document.getElementById("setup-error"),
  setupErrorTitle: document.getElementById("setup-error-title"),
  setupErrorDetail: document.getElementById("setup-error-detail"),

  workspaceScreen: document.getElementById("workspace-screen"),
  webcamCanvas: document.getElementById("webcam-canvas"),
  cameraLoading: document.getElementById("camera-loading"),
  asciiStage: document.getElementById("ascii-stage"),

  postureReadout: document.getElementById("posture-readout"),
  postureAction: document.getElementById("posture-action"),
  confidenceValue: document.getElementById("confidence-value"),
  confidenceFill: document.getElementById("confidence-fill"),
  confidenceProgressbar: document.getElementById("confidence-progressbar"),

  driftTimerValue: document.getElementById("drift-timer-value"),
  driftPrompt: document.getElementById("drift-prompt"),

  breakTimerValue: document.getElementById("break-timer-value"),
  breakStartBtn: document.getElementById("break-start-btn"),
  breakPauseBtn: document.getElementById("break-pause-btn"),
  breakResetBtn: document.getElementById("break-reset-btn"),
  breakPrompt: document.getElementById("break-prompt"),

  evalFileInput: document.getElementById("eval-file-input"),
  evalRunBtn: document.getElementById("eval-run-btn"),
  evalDownloadBtn: document.getElementById("eval-download-btn"),
  evalStatusText: document.getElementById("eval-status-text"),
  evalError: document.getElementById("eval-error"),
  evalTableWrapper: document.getElementById("eval-table-wrapper"),
  evalTableBody: document.getElementById("eval-table-body"),
  geoDebugReadout: document.getElementById("geo-debug-readout")
};

// ============================================================================
// Initialization
// ============================================================================
function initApp() {
  dom.modelVersionLabel.textContent = CONFIG.MODEL_VERSION;
  asciiCompanion.init(dom.asciiStage, dom.landingAsciiStage);
  updateDriftUI(0);
  updateBreakTimerUI();
  updateCalibrationUI();

  // Session start/stop listeners
  dom.topSessionBtn.addEventListener("click", handleTopSessionToggle);
  dom.landingStartBtn.addEventListener("click", startSession);

  // Camera & sound control listeners
  dom.soundToggleBtn.addEventListener("click", toggleSoundAlerts);
  dom.calibrateBtn.addEventListener("click", startCalibrationCapture);
  dom.calibrationResetBtn.addEventListener("click", resetCalibration);
  dom.mirrorToggleBtn.addEventListener("click", toggleMirrorCamera);

  // 20-20-20 break timer listeners
  dom.breakStartBtn.addEventListener("click", startBreakTimer);
  dom.breakPauseBtn.addEventListener("click", pauseBreakTimer);
  dom.breakResetBtn.addEventListener("click", resetBreakTimer);

  // Batch CSV Evaluator listeners
  dom.evalFileInput.addEventListener("change", handleEvalFileSelection);
  dom.evalRunBtn.addEventListener("click", runBatchEvaluation);
  dom.evalDownloadBtn.addEventListener("click", downloadEvaluationCSV);
}

function handleTopSessionToggle() {
  if (state.isRunning) {
    stopSession();
  } else if (!state.isStarting) {
    startSession();
  }
}

// ============================================================================
// Model Loading (Shared by Live Webcam & Batch Test Evaluator)
// ============================================================================
function getModelEndpoints() {
  const base = CONFIG.MODEL_URL.endsWith("/") ? CONFIG.MODEL_URL : CONFIG.MODEL_URL + "/";
  return {
    modelURL: base + "model.json",
    metadataURL: base + "metadata.json"
  };
}

async function ensureModelLoaded() {
  if (state.model) {
    return state.model;
  }
  if (typeof tmPose === "undefined") {
    throw new Error("Teachable Machine Pose library failed to load. Check your internet connection for CDN scripts.");
  }
  const { modelURL, metadataURL } = getModelEndpoints();
  try {
    state.model = await tmPose.load(modelURL, metadataURL);
    state.maxPredictions = state.model.getTotalClasses();
    return state.model;
  } catch (err) {
    throw new Error(
      "Model files could not be loaded from " +
      CONFIG.MODEL_URL +
      ". Verify your internet connection or place model.json, metadata.json, and weights.bin inside my_model/."
    );
  }
}

// ============================================================================
// Web Audio API Synthesized Chime (Zero external MP3 assets)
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

function playGentleChime() {
  if (!state.soundEnabled) {
    return;
  }
  unlockAudioContext();
  if (!state.audioCtx) {
    return;
  }

  const ctx = state.audioCtx;
  const now = ctx.currentTime;

  // Soft two-note warm chime (E5 -> G5)
  const notes = [523.25, 659.25];
  notes.forEach(function (freq, index) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const startTime = now + index * 0.14;
    const duration = 0.36;

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.08, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  });
}

function toggleSoundAlerts() {
  state.soundEnabled = !state.soundEnabled;
  dom.soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  dom.soundToggleBtn.textContent = state.soundEnabled ? "Sound alerts: On" : "Sound alerts: Off";
  if (state.soundEnabled) {
    unlockAudioContext();
  }
}

function toggleMirrorCamera() {
  state.mirrorCamera = !state.mirrorCamera;
  dom.mirrorToggleBtn.setAttribute("aria-pressed", String(state.mirrorCamera));
  dom.mirrorToggleBtn.textContent = state.mirrorCamera ? "Mirror camera: On" : "Mirror camera: Off";

  // Clear temporal buffer and active calibration because horizontal X geometry flipped
  state.smoothingBuffer = [];
  if (state.calibration || state.isCalibrating) {
    resetCalibration();
  }
}

// ============================================================================
// 1-Click Multi-Angle Upright Calibration
// ============================================================================
function startCalibrationCapture() {
  if (!state.isRunning) {
    return;
  }
  state.isCalibrating = true;
  state.calibrationSamples = [];
  updateCalibrationUI();
}

function resetCalibration() {
  state.calibration = null;
  state.isCalibrating = false;
  state.calibrationSamples = [];
  updateCalibrationUI();
}

function updateCalibrationUI() {
  if (state.isCalibrating) {
    const count = state.calibrationSamples.length;
    dom.calibrateBtn.disabled = true;
    dom.calibrateBtn.textContent = "Calibrating...";
    dom.calibrationStatus.textContent =
      "Hold upright posture (" + count + "/" + CALIBRATION_TARGET_FRAMES + ")...";
    dom.calibrationStatus.classList.remove("is-calibrated");
    dom.calibrationResetBtn.hidden = true;
    return;
  }

  dom.calibrateBtn.disabled = !state.isRunning;
  dom.calibrateBtn.textContent = "Calibrate upright";

  if (state.calibration) {
    dom.calibrationStatus.textContent = "Calibrated for current angle";
    dom.calibrationStatus.classList.add("is-calibrated");
    dom.calibrationResetBtn.hidden = false;
  } else {
    dom.calibrationStatus.textContent = "Not calibrated";
    dom.calibrationStatus.classList.remove("is-calibrated");
    dom.calibrationResetBtn.hidden = true;
  }
}

function extractPoseMetrics(pose, minScore) {
  if (!pose || !Array.isArray(pose.keypoints)) {
    return null;
  }

  const kpMap = {};
  for (let i = 0; i < pose.keypoints.length; i++) {
    const kp = pose.keypoints[i];
    if (kp && kp.score >= minScore) {
      kpMap[kp.part] = kp.position;
    }
  }

  const nose = kpMap.nose;
  const leftEye = kpMap.leftEye;
  const rightEye = kpMap.rightEye;
  const leftShoulder = kpMap.leftShoulder;
  const rightShoulder = kpMap.rightShoulder;

  // Require nose, both eyes, and both shoulders with score >= 0.4
  if (!nose || !leftEye || !rightEye || !leftShoulder || !rightShoulder) {
    return null;
  }

  const eyeDist = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
  const shoulderWidth = Math.hypot(
    leftShoulder.x - rightShoulder.x,
    leftShoulder.y - rightShoulder.y
  );
  const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
  const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
  const neckH = Math.max(shoulderMidY - nose.y, 1);
  const neckRatio = neckH / Math.max(eyeDist, 1);
  const shoulderTiltRatio =
    Math.abs(leftShoulder.y - rightShoulder.y) / Math.max(shoulderWidth, 1);
  const headShiftX = Math.abs(nose.x - shoulderMidX);

  return {
    nose: nose,
    leftEye: leftEye,
    rightEye: rightEye,
    leftShoulder: leftShoulder,
    rightShoulder: rightShoulder,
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

function collectCalibrationSample(pose) {
  if (!state.isCalibrating) {
    return;
  }

  const metrics = extractPoseMetrics(pose, 0.4);
  if (!metrics) {
    return;
  }

  state.calibrationSamples.push(metrics);
  updateCalibrationUI();

  if (state.calibrationSamples.length >= CALIBRATION_TARGET_FRAMES) {
    const samples = state.calibrationSamples;
    const n = samples.length;

    let sumEyeDist = 0;
    let sumNeckRatio = 0;
    let sumShoulderTiltRatio = 0;
    let sumShoulderMidY = 0;

    for (let i = 0; i < n; i++) {
      const s = samples[i];
      sumEyeDist += s.eyeDist;
      sumNeckRatio += s.neckRatio;
      sumShoulderTiltRatio += s.shoulderTiltRatio;
      sumShoulderMidY += s.shoulderMidY;
    }

    state.calibration = {
      baseEyeDist: sumEyeDist / n,
      baseNeckRatio: sumNeckRatio / n,
      baseShoulderTiltRatio: sumShoulderTiltRatio / n,
      baseShoulderMidY: sumShoulderMidY / n
    };

    state.isCalibrating = false;
    state.calibrationSamples = [];
    updateCalibrationUI();
  }
}

function updateGeoDebugReadout(pose, calibration) {
  if (!dom.geoDebugReadout) {
    return;
  }

  if (!state.isRunning) {
    dom.geoDebugReadout.textContent =
      "Live geometry: camera inactive (faceScale: n/a | neckCollapse: n/a | shoulderTiltRatio: n/a)";
    return;
  }

  const metrics = extractPoseMetrics(pose, 0.4);
  if (!metrics) {
    dom.geoDebugReadout.textContent =
      "Live geometry: waiting for nose, eyes, and shoulders (score >= 0.4)";
    return;
  }

  if (!calibration) {
    dom.geoDebugReadout.textContent =
      "Live geometry (uncalibrated): faceScale: n/a | neckCollapse: n/a | shoulderTiltRatio: " +
      metrics.shoulderTiltRatio.toFixed(3) +
      " | neckRatio: " +
      metrics.neckRatio.toFixed(2);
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

  // Extract nose, leftEye, rightEye, leftShoulder, rightShoulder only if score >= 0.4
  const metrics = extractPoseMetrics(pose, 0.4);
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

    // 1. Side Lean (04_Side_Lean)
    if (shoulderTiltRatio > 0.14 || tiltDelta > 0.10) {
      if (idxSide !== -1) {
        dampBaseProbabilities(adjusted, 0.20);
        adjusted[idxSide].probability += 0.65;
      }
    }
    // 2. Hunched / Slouched (03_Slouched_Back)
    else if (neckCollapse > 0.22) {
      if (idxSlouch !== -1) {
        dampBaseProbabilities(adjusted, 0.20);
        adjusted[idxSlouch].probability += 0.65;
        if (idxForward !== -1) {
          adjusted[idxForward].probability = Math.max(
            0,
            adjusted[idxForward].probability - 0.30
          );
        }
      }
    }
    // 3. Forward Head (02_Forward_Head)
    else if (faceScale > 1.12 && neckCollapse <= 0.22) {
      if (idxForward !== -1) {
        dampBaseProbabilities(adjusted, 0.20);
        adjusted[idxForward].probability += 0.65;
        if (idxSlouch !== -1) {
          adjusted[idxSlouch].probability = Math.max(
            0,
            adjusted[idxSlouch].probability - 0.30
          );
        }
      }
    }
    // 4. Upright (01_Upright_Natural)
    else if (faceScale <= 1.10 && neckCollapse <= 0.15 && tiltDelta <= 0.08) {
      if (idxUpright !== -1) {
        dampBaseProbabilities(adjusted, 0.20);
        adjusted[idxUpright].probability += 0.60;
      }
    }
  } else {
    // Uncalibrated scale-invariant fallback for quick start and static unseen test images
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

  // Clamp non-negative and re-normalize so probabilities sum to 1.0 (100%)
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

// ============================================================================
// Live Webcam Session Lifecycle
// ============================================================================
async function startSession() {
  if (state.isRunning || state.isStarting) {
    return;
  }

  unlockAudioContext();
  hideSetupError();
  state.isStarting = true;
  setButtonsLoading(true);

  dom.setupScreen.hidden = true;
  dom.workspaceScreen.hidden = false;
  dom.cameraLoading.hidden = false;
  dom.cameraLoading.textContent = "Loading pose model and requesting camera access...";

  try {
    await ensureModelLoaded();

    const width = 480;
    const height = 360;
    // Capture raw unflipped stream in tmPose.Webcam and apply state.mirrorCamera on frame buffer
    // so users can toggle horizontal mirroring live without restarting the camera stream
    const webcam = new tmPose.Webcam(width, height, false);

    try {
      await webcam.setup();
      await webcam.play();
    } catch (camErr) {
      throw buildCameraError(camErr);
    }

    state.webcam = webcam;
    dom.webcamCanvas.width = width;
    dom.webcamCanvas.height = height;

    if (!state.frameBufferCanvas) {
      state.frameBufferCanvas = document.createElement("canvas");
    }
    state.frameBufferCanvas.width = width;
    state.frameBufferCanvas.height = height;

    // Reset session buffers & drift counter
    state.smoothingBuffer = [];
    state.isCalibrating = false;
    state.calibrationSamples = [];
    state.driftElapsedMs = 0;
    state.driftChimeTriggered = false;
    state.lastFrameTimestamp = performance.now();
    updateDriftUI(0);

    state.isRunning = true;
    state.isStarting = false;
    dom.cameraLoading.hidden = true;
    dom.topSessionBtn.disabled = false;
    dom.topSessionBtn.textContent = "Stop session";
    dom.landingStartBtn.disabled = false;
    updateCalibrationUI();
    asciiCompanion.startSession();

    if (!state.breakRunning) {
      startBreakTimer();
    }

    state.rafId = window.requestAnimationFrame(webcamLoop);
  } catch (err) {
    state.isStarting = false;
    state.isRunning = false;
    cleanupWebcam();
    updateCalibrationUI();
    asciiCompanion.stopSession();

    dom.workspaceScreen.hidden = true;
    dom.setupScreen.hidden = false;
    setButtonsLoading(false);
    dom.topSessionBtn.textContent = "Start posture check";

    showSetupError(
      err.title || "Unable to start posture check.",
      err.detail || err.message || "Check camera permissions in your browser settings and try again."
    );
  }
}

function buildCameraError(camErr) {
  const errName = camErr && camErr.name ? camErr.name : "";
  if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
    return {
      title: "Camera access is blocked.",
      detail:
        "Open site permissions in your browser address bar, set Camera to Allow for this page, and reload or press Start posture check again."
    };
  }
  if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
    return {
      title: "No camera detected.",
      detail:
        "Connect a webcam or enable your built-in laptop camera in system settings, then press Start posture check again."
    };
  }
  if (errName === "NotReadableError" || errName === "TrackStartError") {
    return {
      title: "Camera is currently in use.",
      detail:
        "Close other video apps or browser tabs that are using your webcam, then press Start posture check again."
    };
  }
  return {
    title: "Camera could not be started.",
    detail:
      "Allow camera access in your browser address bar settings (HTTPS or localhost is required for browser camera access), then press Start posture check again."
  };
}

function stopSession() {
  state.isRunning = false;
  state.isStarting = false;
  state.isCalibrating = false;
  state.calibrationSamples = [];

  if (state.rafId) {
    window.cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }

  cleanupWebcam();
  pauseBreakTimer();

  state.smoothingBuffer = [];
  state.driftElapsedMs = 0;
  state.driftChimeTriggered = false;
  state.lastFrameTimestamp = null;
  updateDriftUI(0);
  updateCalibrationUI();
  updateGeoDebugReadout(null, null);
  asciiCompanion.stopSession();

  dom.workspaceScreen.hidden = true;
  dom.setupScreen.hidden = false;
  dom.topSessionBtn.disabled = false;
  dom.topSessionBtn.textContent = "Start posture check";
  dom.landingStartBtn.disabled = false;
  dom.landingStartBtn.textContent = "Start posture check";
}

function cleanupWebcam() {
  if (state.webcam) {
    try {
      state.webcam.stop();
    } catch (e) {
      // Ignore cleanup errors if stream was never opened
    }
    state.webcam = null;
  }
}

function setButtonsLoading(isLoading) {
  dom.topSessionBtn.disabled = isLoading;
  dom.landingStartBtn.disabled = isLoading;
  dom.landingStartBtn.textContent = isLoading ? "Starting..." : "Start posture check";
}

function showSetupError(title, detail) {
  dom.setupErrorTitle.textContent = title;
  dom.setupErrorDetail.textContent = detail;
  dom.setupError.hidden = false;
}

function hideSetupError() {
  dom.setupError.hidden = true;
}

// ============================================================================
// Real-Time Inference Loop, 5-Frame Smoothing, Geometric Assist & Skeleton
// ============================================================================
async function webcamLoop(timestamp) {
  if (!state.isRunning || !state.webcam) {
    return;
  }

  const now = typeof timestamp === "number" ? timestamp : performance.now();
  const deltaMs = state.lastFrameTimestamp ? Math.min(now - state.lastFrameTimestamp, 500) : 0;
  state.lastFrameTimestamp = now;

  state.webcam.update();
  await predictLiveFrame(deltaMs);

  if (state.isRunning) {
    state.rafId = window.requestAnimationFrame(webcamLoop);
  }
}

function prepareInputFrame() {
  const w = dom.webcamCanvas.width;
  const h = dom.webcamCanvas.height;
  const bufCtx = state.frameBufferCanvas.getContext("2d");

  bufCtx.save();
  bufCtx.clearRect(0, 0, w, h);
  if (state.mirrorCamera) {
    bufCtx.translate(w, 0);
    bufCtx.scale(-1, 1);
  }
  bufCtx.drawImage(state.webcam.canvas, 0, 0, w, h);
  bufCtx.restore();

  return state.frameBufferCanvas;
}

async function predictLiveFrame(deltaMs) {
  if (!state.model || !state.webcam) {
    return;
  }

  const inputCanvas = prepareInputFrame();
  const canvasWidth = inputCanvas.width;
  const canvasHeight = inputCanvas.height;

  // Step 1: Estimate 17-point PoseNet keypoints & posenetOutput
  const { pose, posenetOutput } = await state.model.estimatePose(inputCanvas);

  // Capture upright calibration frames if user clicked Calibrate upright
  if (state.isCalibrating) {
    collectCalibrationSample(pose);
  }

  // Update 1-line live geometry readout inside collapsed developer drawer
  updateGeoDebugReadout(pose, state.calibration);

  // Step 2: Classify posture probabilities via Teachable Machine head
  const rawPredictions = await state.model.predict(posenetOutput);

  // Step 3: Apply 5-frame moving average smoothing
  const smoothedPredictions = getSmoothedPredictions(rawPredictions);

  // Step 4: Apply hybrid PoseNet biomechanical tie-breaker and multi-angle resolver
  const finalPredictions = applyGeometricAssist(
    smoothedPredictions,
    pose,
    canvasWidth,
    canvasHeight,
    state.calibration
  );

  // Step 5: Find top predicted class after re-normalization
  let bestPrediction = finalPredictions[0] || { className: "Unknown", probability: 0 };
  for (let i = 1; i < finalPredictions.length; i++) {
    if (finalPredictions[i].probability > bestPrediction.probability) {
      bestPrediction = finalPredictions[i];
    }
  }

  const hasVisibleKeypoints = Boolean(
    pose &&
    Array.isArray(pose.keypoints) &&
    pose.keypoints.some(function (kp) {
      return kp.score >= 0.25;
    })
  );

  // Step 6: Draw video frame and skeleton overlay
  drawPoseOverlay(inputCanvas, pose);

  // Step 7: Apply 0.75 confidence gate & update UI + Drift Counter
  const isLowConfidence =
    !hasVisibleKeypoints || bestPrediction.probability < CONFIG.CONFIDENCE_THRESHOLD;

  updateCoachingUI(bestPrediction, finalPredictions, isLowConfidence);
  updateDriftState(bestPrediction, isLowConfidence, deltaMs);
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
    tmPose.drawKeypoints(pose.keypoints, minPartConfidence, ctx, 4, "#ECEBE6", "#181816");
    tmPose.drawSkeleton(pose.keypoints, minPartConfidence, ctx, 2, "#ECEBE6");
  }
}

// ============================================================================
// Right Column UI Updates (Active Posture + Screen 3 Low-Confidence State)
// ============================================================================
function updateCoachingUI(bestPrediction, allPredictions, isLowConfidence) {
  const pct = Math.round(Math.max(0, Math.min(1, bestPrediction.probability)) * 100);
  dom.confidenceValue.textContent = pct + "%";
  dom.confidenceFill.style.width = pct + "%";
  dom.confidenceProgressbar.setAttribute("aria-valuenow", String(pct));

  if (isLowConfidence) {
    // Screen 3: Low-Confidence / Occlusion Warning State (< 75%)
    dom.postureReadout.textContent = "Uncertain";
    dom.postureReadout.className = "posture-readout state-alert";
    dom.postureAction.textContent =
      "Center your upper body in the frame and check your lighting.";
    dom.confidenceFill.className = "progress-fill fill-alert";
    asciiCompanion.setState("Uncertain");
  } else {
    const meta = resolvePostureMeta(bestPrediction.className);
    const canonicalKey = resolveCanonicalPostureKey(bestPrediction.className);
    dom.postureReadout.textContent = meta.label;
    dom.postureReadout.className =
      "posture-readout " + (meta.tone === "ok" ? "state-ok" : "state-alert");
    dom.postureAction.textContent = meta.action;
    dom.confidenceFill.className =
      "progress-fill " + (meta.tone === "ok" ? "fill-ok" : "fill-alert");
    asciiCompanion.setState(canonicalKey);
  }
}

// ============================================================================
// 10-Second Continuous Posture Drift Counter
// ============================================================================
function updateDriftState(bestPrediction, isLowConfidence, deltaMs) {
  // Pause drift counter when confidence falls below CONFIG.CONFIDENCE_THRESHOLD
  if (isLowConfidence) {
    updateDriftUI(state.driftElapsedMs);
    return;
  }

  const meta = resolvePostureMeta(bestPrediction.className);
  const targetMs = CONFIG.DRIFT_ALERT_SECONDS * 1000;

  if (!meta.isDrift) {
    // Immediate reset on 01_Upright_Natural
    state.driftElapsedMs = 0;
    state.driftChimeTriggered = false;
  } else {
    state.driftElapsedMs = Math.min(targetMs, state.driftElapsedMs + deltaMs);
    if (state.driftElapsedMs >= targetMs && !state.driftChimeTriggered) {
      state.driftChimeTriggered = true;
      playGentleChime();
    }
  }

  updateDriftUI(state.driftElapsedMs);
}

function updateDriftUI(elapsedMs) {
  const targetSec = CONFIG.DRIFT_ALERT_SECONDS;
  const currentSec = Math.min(targetSec, Math.floor(elapsedMs / 1000));
  const paddedCurrent = String(currentSec).padStart(2, "0");
  const paddedTarget = String(targetSec).padStart(2, "0");

  dom.driftTimerValue.textContent = paddedCurrent + "s / " + paddedTarget + "s";

  const isAlert = currentSec >= targetSec;
  dom.driftTimerValue.classList.toggle("is-alert", isAlert);
  dom.driftPrompt.hidden = !isAlert;
  asciiCompanion.setDriftAlert(isAlert);
}

// ============================================================================
// 20-20-20 Ergonomic Micro-Break Timer
// ============================================================================
function startBreakTimer() {
  if (state.breakRunning) {
    return;
  }
  unlockAudioContext();
  if (state.breakRemainingSec <= 0) {
    state.breakRemainingSec = 20 * 60;
  }
  dom.breakPrompt.hidden = true;
  state.breakRunning = true;
  syncBreakButtons();

  state.breakIntervalId = window.setInterval(function () {
    if (state.breakRemainingSec > 0) {
      state.breakRemainingSec -= 1;
      updateBreakTimerUI();
    }
    if (state.breakRemainingSec <= 0) {
      pauseBreakTimer();
      dom.breakPrompt.hidden = false;
      dom.breakTimerValue.classList.add("is-alert");
      playGentleChime();
    }
  }, 1000);
}

function pauseBreakTimer() {
  state.breakRunning = false;
  if (state.breakIntervalId) {
    window.clearInterval(state.breakIntervalId);
    state.breakIntervalId = null;
  }
  syncBreakButtons();
}

function resetBreakTimer() {
  pauseBreakTimer();
  state.breakRemainingSec = 20 * 60;
  dom.breakPrompt.hidden = true;
  dom.breakTimerValue.classList.remove("is-alert");
  updateBreakTimerUI();
}

function syncBreakButtons() {
  dom.breakStartBtn.disabled = state.breakRunning;
  dom.breakPauseBtn.disabled = !state.breakRunning;
}

function updateBreakTimerUI() {
  const mins = Math.floor(state.breakRemainingSec / 60);
  const secs = state.breakRemainingSec % 60;
  dom.breakTimerValue.textContent =
    String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
}

// ============================================================================
// Unseen Test Image Batch Evaluator (Synced with v2 Geometric Assist Pipeline)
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

    const offscreenCanvas = document.createElement("canvas");
    const offscreenCtx = offscreenCanvas.getContext("2d");

    for (let i = 0; i < state.evalFiles.length; i++) {
      const file = state.evalFiles[i];
      dom.evalStatusText.textContent =
        "Evaluating " + (i + 1) + " of " + state.evalFiles.length + ": " + file.name;

      const img = await loadImageFromFile(file);
      const imgWidth = img.naturalWidth || img.width;
      const imgHeight = img.naturalHeight || img.height;
      offscreenCanvas.width = imgWidth;
      offscreenCanvas.height = imgHeight;
      offscreenCtx.clearRect(0, 0, imgWidth, imgHeight);
      offscreenCtx.drawImage(img, 0, 0);

      const { pose, posenetOutput } = await model.estimatePose(offscreenCanvas);
      const rawPredictions = await model.predict(posenetOutput);

      // Run v2 uncalibrated geometric assist fallback when enabled in CONFIG
      const assistedPredictions = applyGeometricAssist(
        rawPredictions,
        pose,
        imgWidth,
        imgHeight,
        null
      );

      let topPred = assistedPredictions[0] || { className: "Unknown", probability: 0 };
      for (let j = 1; j < assistedPredictions.length; j++) {
        if (assistedPredictions[j].probability > topPred.probability) {
          topPred = assistedPredictions[j];
        }
      }

      const record = {
        filename: file.name,
        predicted_class: topPred.className,
        confidence: Number(topPred.probability.toFixed(4)),
        model_version: CONFIG.MODEL_VERSION
      };
      state.evalResults.push(record);
      appendEvalTableRow(record);
    }

    dom.evalStatusText.textContent =
      "Completed " + state.evalResults.length + " image(s) with " + CONFIG.MODEL_VERSION + ".";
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

  const tdClass = document.createElement("td");
  tdClass.textContent = record.predicted_class;

  const tdConf = document.createElement("td");
  tdConf.className = "num-col";
  tdConf.textContent = (record.confidence * 100).toFixed(1) + "% (" + record.confidence.toFixed(4) + ")";

  const tdVer = document.createElement("td");
  tdVer.textContent = record.model_version;

  tr.appendChild(tdFile);
  tr.appendChild(tdClass);
  tr.appendChild(tdConf);
  tr.appendChild(tdVer);
  dom.evalTableBody.appendChild(tr);
}

function escapeCsvCell(value) {
  const str = String(value == null ? "" : value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function downloadEvaluationCSV() {
  if (state.evalResults.length === 0) {
    return;
  }

  const lines = ["filename,predicted_class,confidence,model_version"];
  state.evalResults.forEach(function (row) {
    lines.push(
      [
        escapeCsvCell(row.filename),
        escapeCsvCell(row.predicted_class),
        row.confidence.toFixed(4),
        escapeCsvCell(row.model_version)
      ].join(",")
    );
  });

  const csvContent = lines.join("\n") + "\n";
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const versionSlug = CONFIG.MODEL_VERSION.toLowerCase().includes("v2") ? "v2" : "v1";
  const link = document.createElement("a");
  link.href = url;
  link.download = "unseen_eval_" + versionSlug + ".csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Start DOM wiring
initApp();
