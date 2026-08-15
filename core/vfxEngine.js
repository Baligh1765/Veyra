// core/vfxEngine.js
// المسؤولية الوحيدة: يدير مشهد Three.js، يشغّل حلقة الرندر، ويدير "سجل المؤثرات".
// كل تأثير (effect) هو object فيه: name, init(scene), update(ctx), setQuality(level), dispose()
// المحرك نفسه ما يعرف تفاصيل أي تأثير — بس يستدعي نفس الواجهة على الكل.

export class VFXEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.effects = new Map(); // name -> effectInstance

    this._initThree();
    this._initAdaptivePerf();

    this._clock = new THREE.Clock();
    this._running = false;
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();

    // Orthographic camera بسيط: نشتغل بمساحة 0..1 (نفس نظام إحداثيات MediaPipe)
    // ونعكس المحور X لأن الفيديو معكوس (mirror) زي أي كاميرا سيلفي.
    this.camera = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
    this.camera.position.z = 5;

    window.addEventListener("resize", () => this._onResize());
    this._onResize();
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
  }

  _initAdaptivePerf() {
    // نظام أداء تكيّفي بسيط: نراقب متوسط الـFPS كل ثانية،
    // وإذا نزل تحت حد معيّن ننزل مستوى الجودة (يقرأه كل تأثير بنفسه).
    this.quality = "high"; // "high" | "medium" | "low"
    this._fpsHistory = [];
    this._lastFpsCheck = performance.now();
  }

  _updateAdaptivePerf(deltaMs) {
    this._fpsHistory.push(1000 / deltaMs);
    const elapsed = performance.now() - this._lastFpsCheck;
    if (elapsed < 1000) return;

    const avgFps =
      this._fpsHistory.reduce((a, b) => a + b, 0) / this._fpsHistory.length;
    this._fpsHistory = [];
    this._lastFpsCheck = performance.now();

    let next = this.quality;
    if (avgFps < 30 && this.quality !== "low") {
      next = this.quality === "high" ? "medium" : "low";
    } else if (avgFps > 50 && this.quality !== "high") {
      next = this.quality === "low" ? "medium" : "high";
    }

    if (next !== this.quality) {
      this.quality = next;
      this.effects.forEach((fx) => fx.setQuality?.(next));
      document.dispatchEvent(
        new CustomEvent("veyra:quality", { detail: { quality: next } })
      );
    }
  }

  /** يسجّل تأثير جديد بالمحرك (Modular: أي تأثير يطبّق نفس الواجهة). */
  register(effect) {
    effect.init(this.scene, this.quality);
    this.effects.set(effect.name, effect);
    return effect;
  }

  unregister(name) {
    const fx = this.effects.get(name);
    fx?.dispose?.();
    this.effects.delete(name);
  }

  /** يُستدعى كل فريم من app.js مع بيانات الأيدي + الإيماءات لهالفريم. */
  update(frameData) {
    const dt = this._clock.getDelta();
    this._updateAdaptivePerf(dt * 1000);

    const ctx = { ...frameData, dt, quality: this.quality };
    this.effects.forEach((fx) => fx.update(ctx));

    this.renderer.render(this.scene, this.camera);
  }
      }
