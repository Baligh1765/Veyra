// effects/energyParticles.js
// Module ثاني، عشان نتأكد إن النمط يتكرر بسهولة فوق نفس المحرك.
// جسيمات تنجذب لموقع بين الإبهام والسبابة، وتتفرقع (burst) لما اليد تفتح بسرعة.

const QUALITY_COUNT = { high: 160, medium: 90, low: 40 };

export class EnergyParticlesEffect {
  constructor({ color = 0xff7a59 } = {}) {
    this.name = "energyParticles";
    this.color = color;
    this._velocities = [];
  }

  init(scene, quality) {
    this.count = QUALITY_COUNT[quality] ?? QUALITY_COUNT.medium;
    this._allocate(this.count);

    this.material = new THREE.PointsMaterial({
      color: this.color,
      size: 0.012,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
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
    const hand = hands[0];
    const gesture = gestures?.[0];
    const positions = this.geometry.attributes.position.array;

    // هدف الجذب: منتصف المسافة بين الإبهام والسبابة (نفس نقطة الـpinch)
    let target = null;
    if (hand) {
      target = {
        x: 1 - (hand.tips.thumb.x + hand.tips.index.x) / 2,
        y: 1 - (hand.tips.thumb.y + hand.tips.index.y) / 2,
      };
    }

    const pullStrength = gesture?.pinch ? 3.2 : 0.6; // تقارب الأصابع = جذب أقوى

    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      const vel = this._velocities[i];

      if (target) {
        const dx = target.x - positions[idx];
        const dy = target.y - positions[idx + 1];
        vel.x += dx * pullStrength * dt;
        vel.y += dy * pullStrength * dt;
      }

      // Gesture Burst: فتح اليد بسرعة يدفع الجسيمات للخارج فجأة
      if (gesture?.burst && target) {
        const dx = positions[idx] - target.x;
        const dy = positions[idx + 1] - target.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        vel.x += (dx / dist) * 1.5;
        vel.y += (dy / dist) * 1.5;
      }

      vel.x *= 0.9; // احتكاك بسيط حتى ما تصير الحركة جنونية
      vel.y *= 0.9;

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
