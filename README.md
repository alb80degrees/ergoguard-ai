# ErgoGuard AI: Real-Time Student Desk Posture and Ergonomic Micro-Break Coach

**Course:** Applied Machine Learning Final Project  
**Team:** BSIT 3-2 Group 6

ErgoGuard AI is a 100% client-side static web application that coaches students on desk posture and 20-20-20 study breaks using TensorFlow.js (`@tensorflow/tfjs@1.3.1`) and Teachable Machine Pose (`@teachablemachine/pose@0.8`). All webcam frames and test images are processed locally in your browser. Zero video frames are uploaded or sent to any server.

## Project Structure

```text
ergoguard-ai/
├── index.html
├── style.css
├── app.js
├── README.md
├── .gitignore
└── my_model/
    └── PLACE_MODEL_FILES_HERE.txt
```

## Posture Classes

Train your Teachable Machine **Pose Project** with these 4 exact class names:

1. `01_Upright_Neutral`
2. `02_Forward_Head`
3. `03_Slouched_Back`
4. `04_Side_Lean`

## Adding Your Exported Teachable Machine Pose Model

1. Open your trained Pose project in Google Teachable Machine.
2. Click **Export Model** -> select the **TensorFlow.js** tab -> choose **Download (Download my model)**.
3. Extract the downloaded `.zip` archive. You will get three files:
   - `model.json`
   - `metadata.json`
   - `weights.bin`
4. Copy all three files directly into the `my_model/` folder:
   ```text
   ergoguard-ai/my_model/model.json
   ergoguard-ai/my_model/metadata.json
   ergoguard-ai/my_model/weights.bin
   ```
   *(Alternative)*: If you upload your model to Teachable Machine Cloud instead, open `app.js` and set `CONFIG.MODEL_URL` to your cloud link (ending with `/`).

## Switching Between Phase 2 (v1 Baseline) and Phase 3 (v2 Improved)

Open `app.js` and edit the `CONFIG` object at the top of the file:

- **Phase 2 (v1 Baseline):**
  ```javascript
  const CONFIG = {
    MODEL_URL: "./my_model/",
    MODEL_VERSION: "v1 (Baseline)",
    CONFIDENCE_THRESHOLD: 0.50,
    ENABLE_SMOOTHING: false,
    SMOOTHING_WINDOW: 5,
    DRIFT_ALERT_SECONDS: 10
  };
  ```
- **Phase 3 (v2 Iteration):**
  Replace the files in `my_model/` with your v2 model export, then update `CONFIG`:
  ```javascript
  const CONFIG = {
    MODEL_URL: "./my_model/",
    MODEL_VERSION: "v2 (Smoothed + 0.75 Threshold)",
    CONFIDENCE_THRESHOLD: 0.75,
    ENABLE_SMOOTHING: true,
    SMOOTHING_WINDOW: 5,
    DRIFT_ALERT_SECONDS: 10
  };
  ```

## Generating `unseen_eval_v1.csv` and `unseen_eval_v2.csv` for Google Colab

1. Scroll to the bottom of the page and click **Evaluate unseen test images (CSV)**.
2. Click **Select test images** and highlight all 80 held-out test images from your unseen test set.
3. Click **Run batch evaluation** to run PoseNet + Teachable Machine inference locally on every image.
4. Click **Download CSV** to save `unseen_eval_v1.csv` (or `unseen_eval_v2.csv` when `MODEL_VERSION` contains `v2`), ready for confusion matrix and F1 analysis in Google Colab.

## Running Locally

Because browsers block `fetch()` requests to local `.json` and `.bin` model files over `file://`, serve the folder over a local HTTP server:

- **Using Python 3:**
  ```bash
  cd ergoguard-ai
  python -m http.server 8000
  ```
  Then open `http://localhost:8000` in Chrome, Edge, or Firefox.

- **Using VS Code:**
  Install the **Live Server** extension, right-click `index.html`, and click **Open with Live Server**.

## Deploying to GitHub Pages

No build step or bundler is needed:

1. Push the contents of `ergoguard-ai` (including `my_model/model.json`, `my_model/metadata.json`, and `my_model/weights.bin`) to a GitHub repository.
2. Go to **Settings** -> **Pages** in your GitHub repository.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select the `main` branch and `/ (root)` folder, then click **Save**.
5. Wait 1 to 2 minutes for GitHub Pages to publish your HTTPS link (HTTPS automatically enables browser webcam permissions).

## Health & Privacy Notice

Educational ergonomic guide only, not a medical diagnosis. Consult a licensed healthcare professional for persistent neck or back pain. All video stays on your device.
