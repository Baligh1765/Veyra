// core/handTracker.js
export const FINGER_TIPS = {
  thumb: 4,
  index: 8,
  middle: 12,
  ring: 16,
  pinky: 20,
};

export class HandTracker {
  constructor(videoEl, onResults) {
    this.videoEl = videoEl;
    this.onResults = onResults;
    this._prevHands = [];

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

  _mapPoint(nx, ny) {
    const videoW = this.videoEl.videoWidth || 1;
    const videoH = this.videoEl.videoHeight || 1;
    const screenW = window.innerWidth;
    const screenH = window.innerHeight;

    const videoAspect = videoW / videoH;
    const screenAspect = screenW / screenH;

    let scale, offsetX = 0, offsetY = 0;
    if (videoAspect > screenAspect) {
      scale = screenH / videoH;
      offsetX = (videoW * scale - screenW) / 2;
    } else {
      scale = screenW / videoW;
      offsetY = (videoH * scale - screenH) / 2;
    }

    const px = nx * videoW * scale - offsetX;
    const py = ny * videoH * scale - offsetY;
    return { x: px / screenW, y: py / screenH };
  }

  _handleResults(results) {
    const now = performance.now();
    const hands = (results.multiHandLandmarks || []).map((landmarks, i) => {
      const handedness = results.multiHandedness?.[i]?.label ?? "Unknown";
      const mapped = landmarks.map((p) => ({
        ...this._mapPoint(p.x, p.y),
        z: p.z,
      }));
      return this._buildHandData(mapped, handedness, now, i);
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

    const spread =
      Object.values(tips).reduce(
        (sum, tip) => sum + Math.hypot(tip.x - wrist.x, tip.y - wrist.y),
        0
      ) / Object.values(tips).length;

    return {
      handedness,
      landmarks,
      wrist,
      tips,
      velocity,
      openness: spread,
      timestamp,
    };
  }

  static distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
  }
}
