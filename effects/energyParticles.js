// effects/energyParticles.js
const QUALITY_COUNT = { high: 260, medium: 150, low: 70 };
const MAX_HANDS = 2;

export class EnergyParticlesEffect {
  constructor({ color = 0xff7a59 } = {}) {
    this.name = "energyParticles";
    this.color = color;
    this._velocities = [];
  }

  init(scene, quality) {
    this.count = QUALITY_COUNT[quality] ?? QUALITY_COUNT.medium;
    this._allocate(this.count);

    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.4, "rgba(255,255,255,0.6)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    const glowTexture = new THREE.CanvasTexture(canvas);

    this.material = new THREE.PointsMaterial({
      color: this.color,
      map: glowTexture,
      size: 0.06,
      transparent: true,
      opacity: 1,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    scene.add(this.points);
  }

  _allocate(count) {
    this.geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    this._velocities = new Array(count).fill(0).map(() => ({ x: 0, y: 0 }));

    for (let i = 0; i < count; i++) {
      positions[i * 3] = Math.random();
      positions[i * 3 + 1] = Math.random();
      positions[i * 3 + 2] = 0;
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  }

  setQuality(level) {
    const newCount = QUALITY_COUNT[level] ?? this.count;
    if (newCount === this.count) return;
    this.count = newCount;
    const oldGeo = this.geometry;
    this._allocate(newCount);
    this.points.geometry = this.geometry;
    oldGeo.dispose();
  }

  update({ hands, gestures, dt }) {
    const positions = this.geometry.attributes.position.array;

    const targets = [];
    for (let i = 0; i < MAX_HANDS; i++) {
      const hand = hands[i];
      if (!hand) continue;
      targets.push({
        x: 1 - (hand.tips.thumb.x + hand.tips.index.x) / 2,
        y: (hand.tips.thumb.y + hand.tips.index.y) / 2,
        pinch: gestures?.[i]?.pinch ?? false,
        burst: gestures?.[i]?.burst ?? false,
      });
    }

    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      const vel = this._velocities[i];

      if (targets.length) {
        let nearest = targets[0];
        let nearestDist = Infinity;
        for (const t of targets) {
          const d = Math.hypot(positions[idx] - t.x, positions[idx + 1] - t.y);
          if (d < nearestDist) {
            nearestDist = d;
            nearest = t;
          }
        }

        const pullStrength = nearest.pinch ? 3.2 : 0.35;
        const dx = nearest.x - positions[idx];
        const dy = nearest.y - positions[idx + 1];
        vel.x += dx * pullStrength * dt;
        vel.y += dy * pullStrength * dt;

        if (nearest.burst) {
          const dist = nearestDist || 0.001;
          vel.x += (-dx / dist) * 1.5;
          vel.y += (-dy / dist) * 1.5;
        }
      }

      vel.x *= 0.85;
      vel.y *= 0.85;

      positions[idx] += vel.x * dt;
      positions[idx + 1] += vel.y * dt;
    }

    this.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
