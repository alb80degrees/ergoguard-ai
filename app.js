// ============================================================================
// ErgoGuard AI Configuration (Phase 2 Baseline -> Phase 3 Iteration Ready)
// ============================================================================
const CONFIG = {
  // Local model directory (default). To use a Teachable Machine cloud link instead,
  // paste your exported URL here, e.g. "https://teachablemachine.withgoogle.com/models/YOUR_ID/"
  MODEL_URL: "https://teachablemachine.withgoogle.com/models/Af3zj9XG9/",
  MODEL_VERSION: "v1 (Baseline)",
  CONFIDENCE_THRESHOLD: 0.50, // Phase 2 v1 baseline; change to 0.75 in Phase 3 v2
  ENABLE_SMOOTHING: false,    // Phase 2 v1 baseline; change to true in Phase 3 v2 for 5-frame moving average
  SMOOTHING_WINDOW: 5,
  DRIFT_ALERT_SECONDS: 10
};

// Class mapping for display names, semantic tone, and ergonomic next actions
const POSTURE_CLASSES = {
  "01_Upright_Neutral": {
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

// Normalize alternate Teachable Machine class names if slightly varied during training
function resolvePostureMeta(rawClassName) {
  if (POSTURE_CLASSES[rawClassName]) {
    return POSTURE_CLASSES[rawClassName];
  }
  const normalized = String(rawClassName || "").toLowerCase();
  if (normalized.includes("upright") || normalized.includes("neutral")) {
    return POSTURE_CLASSES["01_Upright_Neutral"];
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

// Application Runtime State
const state = {
  model: null,
  maxPredictions: 0,
  webcam: null,
  isRunning: false,
  isStarting: false,
  rafId: null,
  soundEnabled: true,
  audioCtx: null,

  // 5-frame moving average buffer: array of arrays of class probabilities
  smoothingBuffer: [],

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
  modelVersionLabel: document.getElementById("model-version-label"),

  setupScreen: document.getElementById("setup-screen"),
  setupError: document.getElementById("setup-error"),
  setupErrorTitle: document.getElementById("setup-error-title"),
  setupErrorDetail: document.getElementById("setup-error-detail"),

  workspaceScreen: document.getElementById("workspace-screen"),
  webcamCanvas: document.getElementById("webcam-canvas"),
  cameraLoading: document.getElementById("camera-loading"),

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
  evalTableBody: document.getElementById("eval-table-body")
};

// ============================================================================
// Initialization
// ============================================================================
function initApp() {
  dom.modelVersionLabel.textContent = CONFIG.MODEL_VERSION;
  updateDriftUI(0);
  updateBreakTimerUI();

  // Session start/stop listeners
  dom.topSessionBtn.addEventListener("click", handleTopSessionToggle);
  dom.landingStartBtn.addEventListener("click", startSession);

  // Sound toggle listener
  dom.soundToggleBtn.addEventListener("click", toggleSoundAlerts);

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
      "Model files were not found at " +
      CONFIG.MODEL_URL +
      ". Export your Teachable Machine Pose model and place model.json, metadata.json, and weights.bin inside the my_model/ folder."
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

  // Show workspace while camera and model initialize
  dom.setupScreen.hidden = true;
  dom.workspaceScreen.hidden = false;
  dom.cameraLoading.hidden = false;
  dom.cameraLoading.textContent = "Loading local pose model and requesting camera access...";

  try {
    await ensureModelLoaded();

    const width = 480;
    const height = 360;
    const flip = true; // Mirror webcam feed like a desk mirror
    const webcam = new tmPose.Webcam(width, height, flip);

    try {
      await webcam.setup();
      await webcam.play();
    } catch (camErr) {
      throw buildCameraError(camErr);
    }

    state.webcam = webcam;
    dom.webcamCanvas.width = width;
    dom.webcamCanvas.height = height;

    // Reset session buffers & drift counter
    state.smoothingBuffer = [];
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

    // Start 20-20-20 break countdown automatically if not already running
    if (!state.breakRunning) {
      startBreakTimer();
    }

    state.rafId = window.requestAnimationFrame(webcamLoop);
  } catch (err) {
    state.isStarting = false;
    state.isRunning = false;
    cleanupWebcam();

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
        "Click the camera or site permissions icon in your browser address bar, set Camera to Allow for this page, and reload or press Start posture check again."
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
// Real-Time Inference Loop, 5-Frame Smoothing & Skeleton Drawing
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

async function predictLiveFrame(deltaMs) {
  if (!state.model || !state.webcam) {
    return;
  }

  // Step 1: Estimate 17-point PoseNet keypoints & posenetOutput
  const { pose, posenetOutput } = await state.model.estimatePose(state.webcam.canvas);

  // Step 2: Classify posture probabilities via Teachable Machine head
  const rawPredictions = await state.model.predict(posenetOutput);

  // Step 3: Apply optional 5-frame moving average smoothing (Phase 3 ready)
  const smoothedPredictions = getSmoothedPredictions(rawPredictions);

  // Step 4: Find top predicted class
  let bestPrediction = smoothedPredictions[0] || { className: "Unknown", probability: 0 };
  for (let i = 1; i < smoothedPredictions.length; i++) {
    if (smoothedPredictions[i].probability > bestPrediction.probability) {
      bestPrediction = smoothedPredictions[i];
    }
  }

  // Check if PoseNet detected an upper body in the frame at all
  const hasVisibleKeypoints = Boolean(
    pose &&
    Array.isArray(pose.keypoints) &&
    pose.keypoints.some(function (kp) {
      return kp.score >= 0.25;
    })
  );

  // Step 5: Draw webcam frame and skeleton overlay
  drawPoseOverlay(pose);

  // Step 6: Update UI & Drift Counter
  const isLowConfidence =
    !hasVisibleKeypoints || bestPrediction.probability < CONFIG.CONFIDENCE_THRESHOLD;

  updateCoachingUI(bestPrediction, smoothedPredictions, isLowConfidence);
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

function drawPoseOverlay(pose) {
  const ctx = dom.webcamCanvas.getContext("2d");
  if (!ctx || !state.webcam) {
    return;
  }

  ctx.drawImage(state.webcam.canvas, 0, 0, dom.webcamCanvas.width, dom.webcamCanvas.height);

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
    // Screen 3: Low-Confidence / Occlusion Warning State
    dom.postureReadout.textContent = "Uncertain";
    dom.postureReadout.className = "posture-readout state-alert";
    dom.postureAction.textContent =
      "Center your upper body in the frame and check your lighting.";
    dom.confidenceFill.className = "progress-fill fill-alert";
  } else {
    const meta = resolvePostureMeta(bestPrediction.className);
    dom.postureReadout.textContent = meta.label;
    dom.postureReadout.className =
      "posture-readout " + (meta.tone === "ok" ? "state-ok" : "state-alert");
    dom.postureAction.textContent = meta.action;
    dom.confidenceFill.className =
      "progress-fill " + (meta.tone === "ok" ? "fill-ok" : "fill-alert");
  }
}

// ============================================================================
// 10-Second Continuous Posture Drift Counter
// ============================================================================
function updateDriftState(bestPrediction, isLowConfidence, deltaMs) {
  // Screen 3 rule: Pause drift counter when confidence is below threshold
  if (isLowConfidence) {
    updateDriftUI(state.driftElapsedMs);
    return;
  }

  const meta = resolvePostureMeta(bestPrediction.className);
  const targetMs = CONFIG.DRIFT_ALERT_SECONDS * 1000;

  if (!meta.isDrift) {
    // Immediate reset on 01_Upright_Neutral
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
// Unseen Test Image Batch Evaluator (CSV Export for Google Colab)
// ============================================================================
function handleEvalFileSelection(event) {
  const files = Array.from(event.target.files || []);
  // Sort alphabetically by filename for deterministic v1 vs v2 CSV comparison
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
      offscreenCanvas.width = img.naturalWidth || img.width;
      offscreenCanvas.height = img.naturalHeight || img.height;
      offscreenCtx.clearRect(0, 0, offscreenCanvas.width, offscreenCanvas.height);
      offscreenCtx.drawImage(img, 0, 0);

      const { posenetOutput } = await model.estimatePose(offscreenCanvas);
      const predictions = await model.predict(posenetOutput);

      let topPred = predictions[0] || { className: "Unknown", probability: 0 };
      for (let j = 1; j < predictions.length; j++) {
        if (predictions[j].probability > topPred.probability) {
          topPred = predictions[j];
        }
      }

      const record = {
        filename: file.name,
        predicted_class: topPred.className,
        confidence: Number(topPred.probability.toFixed(4))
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

  tr.appendChild(tdFile);
  tr.appendChild(tdClass);
  tr.appendChild(tdConf);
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

  const lines = ["filename,predicted_class,confidence"];
  state.evalResults.forEach(function (row) {
    lines.push(
      [
        escapeCsvCell(row.filename),
        escapeCsvCell(row.predicted_class),
        row.confidence.toFixed(4)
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
