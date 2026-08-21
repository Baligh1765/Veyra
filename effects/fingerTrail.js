// effects/fingerTrail.js
const QUALITY_POINTS = { high: 60, medium: 35, low: 15 };
const MAX_HANDS = 2;

export class FingerTrailEffect {
  constructor({ finger = "index", color = 0x7ff0ff } = {}) {
    this.name = `fingerTrail:${finger}`;
    this.finger = finger;
    this.color = color;
    this._slots = [];
  }

  init(scene, quality) {
    this.maxPoints = QUALITY_POINTS[quality] ?? QUALITY_POINTS.medium;
    this._scene = scene;

    for (let i = 0; i < MAX_HANDS; i++) {
      const geometry = new THREE.BufferGeometry();
      const material = new THREE.LineBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0.85,
        linewidth: 2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geometry, material);
      scene.add(line);
      this._slots.push({ geometry, material, line, points: [] });
    }
  }

  setQuality(level) {
    this.maxPoints = QUALITY_POINTS[level] ?? this.maxPoints;
  }

  update({ hands }) {
    for (let i = 0; i < MAX_HANDS; i++) {
      const slot = this._slots[i];
      const hand = hands[i];

      if (!hand) {
        if (slot.points.length) slot.points.shift();
      } else {
        const tip = hand.tips[this.finger];
        slot.points.push({ x: 1 - tip.x, y: tip.y });
      }

      while (slot.points.length > this.maxPoints) slot.points.shift();

      const positions = new Float32Array(slot.points.length * 3);
      slot.points.forEach((p, idx) => {
        positions[idx * 3] = p.x;
        positions[idx * 3 + 1] = p.y;
        positions[idx * 3 + 2] = 0;
      });

      slot.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      slot.geometry.setDrawRange(0, slot.points.length);
      slot.material.opacity = 0.4 + 0.5 * (slot.points.length / this.maxPoints);
    }
  }

  dispose() {
    this._slots.forEach((slot) => {
      this._scene.remove(slot.line);
      slot.geometry.dispose();
      slot.material.dispose();
    });
  }
}
