// core/app.js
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

  engine.register(new FingerTrailEffect({ finger: "thumb", color: 0xffe066 }));
  engine.register(new FingerTrailEffect({ finger: "index", color: 0x7ff0ff }));
  engine.register(new FingerTrailEffect({ finger: "middle", color: 0x7fff9e }));
  engine.register(new FingerTrailEffect({ finger: "ring", color: 0xff7ff0 }));
  engine.register(new FingerTrailEffect({ finger: "pinky", color: 0xff9e7f }));
  engine.register(new EnergyParticlesEffect());

  document.addEventListener("veyra:quality", (e) => {
    setStatus(`جودة العرض: ${e.detail.quality}`);
  });

  // رسالة حقيقية: نموذج تتبع اليد لسا يحمّل من الإنترنت (أول مرة يكون بطيء)
  setStatus("جاري تحميل نموذج تتبع اليد (قد يستغرق وقت أول مرة)…");

  let latestHands = [];
  let modelReady = false;

  const tracker = new HandTracker(videoEl, (hands) => {
    latestHands = hands;

    // أول نتيجة توصل فعلياً من MediaPipe = النموذج صار شغال بالفعل
    if (!modelReady) {
      modelReady = true;
      setStatus("جاهز — حرّك إيدك قدام الكاميرا");
    }
  });

  tracker.start();

  function loop() {
    const gestures = latestHands.map((h) => gestureDetector.detect(h));
    engine.update({ hands: latestHands, gestures });
    requestAnimationFrame(loop);
  }
  loop();
}

main();
