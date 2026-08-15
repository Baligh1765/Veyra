// core/app.js
// المسؤولية الوحيدة: يربط كل القطع مع بعض بالترتيب:
// Camera → Hand Tracking → Gesture Detection → VFX Engine
// هذا أصغر ملف ما يفترض يكبر — أي منطق جديد يروح لملفه الخاص.

import { Camera } from "./camera.js";
import { HandTracker } from "./handTracker.js";
import { VFXEngine } from "./vfxEngine.js";
import { GestureDetector } from "../gestures/gestureDetector.js";
import { FingerTrailEffect } from "../effects/fingerTrail.js";
import { EnergyParticlesEffect } from "../effects/energyParticles.js";

const statusEl = document.getElementById("status");
const canvas = document.getElementById("vfx-canvas");

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
}

async function main() {
  setStatus("جاري طلب إذن الكاميرا…");

  const camera = new Camera({ videoEl: document.getElementById("video-feed") });
  let videoEl;
  try {
    videoEl = await camera.start();
  } catch (err) {
    setStatus(`تعذّر تشغيل الكاميرا: ${err.message}`, true);
    return;
  }

  const engine = new VFXEngine(canvas);
  const gestureDetector = new GestureDetector();

  // تسجيل المؤثرات (Modular — أي تأثير جديد ينضاف بسطر وحد هنا)
  engine.register(new FingerTrailEffect({ finger: "index" }));
  engine.register(new EnergyParticlesEffect());

  document.addEventListener("veyra:quality", (e) => {
    setStatus(`جودة العرض: ${e.detail.quality}`);
  });

  setStatus("جاري تحميل نموذج تتبع اليد…");

  let latestHands = [];

  const tracker = new HandTracker(videoEl, (hands) => {
    latestHands = hands;
    if (hands.length && statusEl.dataset.ready !== "1") {
      statusEl.dataset.ready = "1";
      setStatus("جاهز — حرّك إيدك قدام الكاميرا");
    }
  });

  tracker.start();
  if (!statusEl.dataset.ready) setStatus("جاهز — حرّك إيدك قدام الكاميرا");

  function loop() {
    const gestures = latestHands.map((h) => gestureDetector.detect(h));
    engine.update({ hands: latestHands, gestures });
    requestAnimationFrame(loop);
  }
  loop();
}

main();
