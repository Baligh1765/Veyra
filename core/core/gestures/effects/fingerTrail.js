// effects/fingerTrail.js
// أول Module فعلي فوق المحرك. أي تأثير جديد ينسخ نفس الشكل:
//   { name, init(scene, quality), update(ctx), setQuality(level), dispose() }
// هذا التأثير: مسار ضوئي يترك وراه إصبع السبابة (index finger tip).

const QUALITY_POINTS = { high: 80, medium: 45, low: 20 };

export class FingerTrailEffect {
  constructor({ finger = "index", color = 0x7ff0ff } = {}) {
    this.name = `fingerTrail:${finger}`;
    this.finger = finger;
    this.color = color;
    this._points = []; // آخر مواقع الإصبع (تاريخ الحركة)
  }

  init(scene, quality) {
    this.maxPoints = QUALITY_POINTS[quality] ?? QUALITY_POINTS.medium;

    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.LineBasicMaterial({
      color: this.color,
      transparent: true,
      opacity: 0.85,
      linewidth: 2,
    });

    this.line = new THREE.Line(this.geometry, this.material);
    scene.add(this.line);
  }

  setQuality(level) {
    this.maxPoints = QUALITY_POINTS[level] ?? this.maxPoints;
  }

  update({ hands }) {
    const hand = hands[0];
    if (!hand) {
      // ما فيه يد بالفريم: نخلي الأثر يتلاشى تدريجياً بدل ما يختفي فجأة
      if (this._points.length) this._points.shift();
    } else {
      const tip = hand.tips[this.finger];
      // نعكس X لأن الفيديو mirrored، ونحوّل من إحداثيات MediaPipe (0..1, y للأسفل)
      // إلى إحداثيات المشهد (0..1, y للأعلى).
      this._points.push({ x: 1 - tip.x, y: 1 - tip.y });
    }

    while (this._points.length > this.maxPoints) this._points.shift();

    const positions = new Float32Array(this._points.length * 3);
    this._points.forEach((p, i) => {
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = 0;
    });

    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.geometry.setDrawRange(0, this._points.length);

    // الشفافية تتناسب مع طول المسار الحالي نسبة للحد الأقصى (أثر بصري بسيط)
    this.material.opacity = 0.4 + 0.5 * (this._points.length / this.maxPoints);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
