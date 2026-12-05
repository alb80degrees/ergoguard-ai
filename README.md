# ErgoGuard AI - Real-Time Student Desk Posture and Ergonomic Micro-Break Coach

ErgoGuard AI is a lightweight, client-side web application that helps students maintain healthy desk posture and take regular ergonomic micro-breaks while studying. Developed for **ELECT IT-E1 (Applied Machine Learning)**, this project supports **UN Sustainable Development Goal 3 (Good Health and Well-Being, Target 3.4)** by promoting preventive daily habits for musculoskeletal and visual comfort.

## Live Demo & Links

- **Live Web App:** https://alb80degrees.github.io/ergoguard-ai/
- **Course / Section:** ELECT IT-E1 | BSIT 3-2 Group 6

## Features (v2 Refined)

- **Real-time 4-class posture classification:** Detects `01_Upright_Natural`, `02_Forward_Head`, `03_Slouched_Back`, and `04_Side_Lean` from a standard laptop webcam or angled desk camera.
- **Actionable ergonomic coaching & timers:** Pairs plain-language posture adjustments with a 10-second continuous posture-drift alert (with optional synthesized Web Audio chime) and a 20-20-20 micro-break countdown timer.
- **Temporal smoothing & confidence gating:** Uses a 5-frame moving average across class probabilities (`ENABLE_SMOOTHING: true`) and a 75% confidence threshold (`Uncertain` state) to eliminate single-frame flicker and pause drift counting when the user steps away or lighting drops.
- **1-click multi-angle calibration & geometric assist:** Includes a `Calibrate upright` baseline capture (averaging 10 valid PoseNet frames), a live `Mirror camera` toggle, and a hybrid PoseNet biomechanical tie-breaker (`applyGeometricAssist`) to separate forward-head leaning from slouched-back compression across front-facing and 45-degree camera setups.
- **Tactile desk-instrument UI & ASCII companion:** Features a distraction-free paper-and-ink interface with a subtle side-view ASCII desk figure that responds to live posture changes and respects `prefers-reduced-motion`.
- **Built-in batch CSV evaluator:** Provides a collapsible developer drawer (`Evaluate unseen test images (CSV)`) to classify held-out test images locally and export `filename,predicted_class,confidence,model_version` CSV files for confusion matrix and F1 analysis in Google Colab.
- **100% browser-local privacy:** Runs entirely in the user's browser via TensorFlow.js. Zero webcam frames or uploaded test images are ever transmitted to an external server.

## Project Structure

```text
ergoguard-ai/
├── index.html
├── style.css
├── app.js
├── README.md
├── .gitignore
└── my_model/
    └── README.txt
```

## How to Run Locally

Opening `index.html` directly via `file://` is blocked by modern browser security policies for both `getUserMedia` webcam permissions and `fetch()` requests to local model files. Serve the folder over a local HTTP server instead:

1. Start a local Python web server from the repository root:
   ```bash
   python -m http.server 8000
   ```
2. Open `http://localhost:8000` in Chrome, Edge, or Firefox.

## Updating the Model

By default, `CONFIG.MODEL_URL` in `app.js` loads our trained Teachable Machine Pose model URL. To run offline or test a newly exported model locally:

1. Open your Pose Project in Google Teachable Machine, click **Export Model**, choose the **TensorFlow.js** tab, and click **Download my model**.
2. Extract `model.json`, `metadata.json`, and `weights.bin` into the `my_model/` folder.
3. In `app.js`, set `CONFIG.MODEL_URL` to `"./my_model/"`.

## Team (BSIT 3-2 Group 6)

- **Alvin Jan L. Calambro** (PM, Repository, Research & Documentation)
- **Neil Ashley L. Apolinar** (Data Engineer & Privacy)
- **Franz Marco R. Basbas** (ML Engineer & Evaluation)
- **Earl Laurence J. Lucero** (Web App Developer & UI/UX)
- **Revo Ivan E. Trinidad** (QA Testing & Demo Producer)

## Health Disclaimer & External Tools

**Disclaimer:** ErgoGuard AI is an educational ergonomic guide only and does not provide a medical diagnosis or physical therapy treatment. Consult a qualified healthcare professional for persistent neck, shoulder, or back pain.

**Credits & External Tools:** Built with vanilla HTML, CSS, and JavaScript using [TensorFlow.js](https://www.tensorflow.org/js) (`@tensorflow/tfjs@1.3.1`), [Google Teachable Machine Pose / PoseNet](https://teachablemachine.withgoogle.com/) (`@teachablemachine/pose@0.8`), [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans), and hosted on [GitHub Pages](https://pages.github.com/).
