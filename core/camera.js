// core/camera.js
// المسؤولية الوحيدة لهذا الملف: تشغيل كاميرا الجهاز وإرجاع عنصر <video> جاهز.
// ما يعرف شي عن اليد ولا عن المؤثرات — فقط يجيب الفيديو.

export class Camera {
  /**
   * @param {object} opts
   * @param {HTMLVideoElement} [opts.videoEl] عنصر فيديو موجود بالـDOM (اختياري).
   *   إذا ما انعطى، ننشئ عنصر جديد غير ظاهر بالصفحة.
   */
  constructor({ facingMode = "user", width = 1280, height = 720, videoEl } = {}) {
    this.facingMode = facingMode;
    this.width = width;
    this.height = height;
    this.videoEl = videoEl ?? document.createElement("video");
    this.videoEl.autoplay = true;
    this.videoEl.playsInline = true;
    this.videoEl.muted = true;
    this.stream = null;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("المتصفح ما يدعم الوصول للكاميرا (getUserMedia).");
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: this.facingMode,
        width: { ideal: this.width },
        height: { ideal: this.height },
      },
    });

    this.videoEl.srcObject = this.stream;

    await new Promise((resolve) => {
      this.videoEl.onloadedmetadata = () => {
        this.videoEl.play();
        resolve();
      };
    });

    return this.videoEl;
  }

  get size() {
    return {
      width: this.videoEl.videoWidth || this.width,
      height: this.videoEl.videoHeight || this.height,
    };
  }

  stop() {
    this.stream?.getTracks().forEach((track) => track.stop());
  }
  }
