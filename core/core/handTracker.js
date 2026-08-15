// core/handTracker.js
// المسؤولية الوحيدة: ياخذ فريمات الفيديو، يشغّل MediaPipe Hands عليها،
// ويرجّع بيانات نظيفة وموحّدة (landmarks) لأي جزء ثاني بالتطبيق.
// أي جزء ثاني بالكود ما يعرف MediaPipe أصلاً — بس يعرف شكل الـHandData.

// MediaPipe Hands يوصل عن طريق CDN (نضيفه بـ index.html كـ <script> عادي
// لأنه يسجل نفسه على window، مو ES module).

export const FINGER_TIPS = {
  thumb: 4,
  index: 8,
  middle: 12,
  ring: 16,
  pinky: 20,
};

export class HandTracker {
  /**
   * @param {HTMLVideoElement} videoEl
   * @param {(hands: HandData[]) => void} onResults
   */
  constructor(videoEl, onResults) {
    this.videoEl = videoEl;
    this.onResults = onResults;
    this._prevHands = []; // لحساب السرعة بين فريم وفريم

    this.hands = new window.Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.6,
    });

    this.hands.onResults((results) => this._handleResults(results));

    // Camera helper من مكتبة MediaPipe نفسها لتغذية الفريمات بشكل متزامن
    this._mpCamera = new window.Camera(this.videoEl, {
      onFrame: async () => {
        await this.hands.send({ image: this.videoEl });
      },
      width: 1280,
      height: 720,
    });
  }

  start() {
    this._mpCamera.start();
  }

  stop() {
    this._mpCamera.stop();
  }

  _handleResults(results) {
    const now = performance.now();
    const hands = (results.multiHandLandmarks || []).map((landmarks, i) => {
      const handedness = results.multiHandedness?.[i]?.label ?? "Unknown";
      return this._buildHandData(landmarks, handedness, now, i);
    });

    this._prevHands = hands;
    this.onResults(hands);
  }

  _buildHandData(landmarks, handedness, timestamp, index) {
    const prev = this._prevHands[index];
    const dt = prev ? Math.max((timestamp - prev.timestamp) / 1000, 1 / 120) : 1 / 60;

    const wrist = landmarks[0];
    const tips = Object.fromEntries(
      Object.entries(FINGER_TIPS).map(([name, i]) => [name, landmarks[i]])
    );

    // سرعة اليد = مسافة الرسغ بين الفريمات مقسومة على الزمن
    let velocity = { x: 0, y: 0, magnitude: 0 };
    if (prev) {
      const dx = wrist.x - prev.wrist.x;
      const dy = wrist.y - prev.wrist.y;
      velocity = {
        x: dx / dt,
        y: dy / dt,
        magnitude: Math.hypot(dx, dy) / dt,
      };
    }

    // مقياس "فتح اليد": متوسط بعد الأصابع عن الرسغ (طبيعي بين 0 و ~0.5)
    const spread =
      Object.values(tips).reduce(
        (sum, tip) => sum + Math.hypot(tip.x - wrist.x, tip.y - wrist.y),
        0
      ) / Object.values(tips).length;

    return {
      handedness, // "Left" | "Right"
      landmarks, // كل الـ21 نقطة الخام من MediaPipe (0..1 normalized)
      wrist,
      tips, // { thumb, index, middle, ring, pinky }
      velocity, // { x, y, magnitude } بوحدة (normalized units / second)
      openness: spread, // كل ما زاد = اليد أكثر انفتاح
      timestamp,
    };
  }

  /** مسافة نورمالايزد بين إصبعين (مفيدة لإيماءة القرص/pinch) */
  static distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
  }
}
