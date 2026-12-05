Local Teachable Machine Pose Model Directory (my_model/)
========================================================

To run ErgoGuard AI from local model files instead of the Teachable Machine cloud URL:

1. Open your trained Pose Project in Google Teachable Machine.
2. Click "Export Model", select the "TensorFlow.js" tab, and click "Download my model".
3. Extract the archive and place these three files directly in this folder:
   - model.json
   - metadata.json
   - weights.bin
4. Open ../app.js and set CONFIG.MODEL_URL to "./my_model/".
