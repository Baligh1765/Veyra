// effects/fingerTrail.js
const QUALITY_POINTS = { high: 80, medium: 45, low: 20 };

export class FingerTrailEffect {
  constructor({ finger = "index", color = 0x7ff0ff } = {}) {
    this.name = `fingerTrail:${finger}`;
    this.finger = finger;
    this.color = color;
    this._points = [];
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
      if (this._points.length) this._points.shift();
    } else {
      const tip = hand.tips[this.finger];
      this._points.push({ x: 1 - tip.x, y: tip.y });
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

    this.material.opacity = 0.4 + 0.5 * (this._points.length / this.maxPoints);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
