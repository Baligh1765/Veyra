// gestures/gestureDetector.js
// المسؤولية الوحيدة: ياخذ HandData (من handTracker) ويطلع منها إيماءات مسمّاة
// (pinch, openHand, fist, point) مع حدث "just triggered" حتى ما نكرر التفعيل كل فريم.

import { HandTracker } from "../core/handTracker.js";

const THRESHOLDS = {
  pinchDistance: 0.06, // إذا صار أقل من هذا = تقارب إصبعين
  openSpread: 0.28, // إذا أكبر من هذا = يد مفتوحة
  fistSpread: 0.16, // إذا أصغر من هذا = قبضة
  fastOpenVelocity: 1.4, // سرعة فتح سريعة = Gesture Burst
};

export class GestureDetector {
  constructor() {
    // نخزن حالة كل يد (Left/Right) عشان نعرف "just triggered" مو "still holding"
    this._state = {
      Left: { pinch: false, fist: false, open: false },
      Right: { pinch: false, fist: false, open: false },
    };
  }

  /**
   * @param {HandData} hand
   * @returns {GestureResult}
   */
  detect(hand) {
    const state = this._state[hand.handedness] ?? this._state.Right;

    const pinchDist = HandTracker.distance(hand.tips.thumb, hand.tips.index);
    const isPinching = pinchDist < THRESHOLDS.pinchDistance;
    const isOpen = hand.openness > THRESHOLDS.openSpread;
    const isFist = hand.openness < THRESHOLDS.fistSpread;
    const isFastOpen = isOpen && hand.velocity.magnitude > THRESHOLDS.fastOpenVelocity;

    // نقطة الإشارة: السبابة ممدودة والباقي مقبوض تقريباً (تقريب بسيط بالـopenness + اتجاه)
    const isPointing =
      !isOpen &&
      !isFist &&
      HandTracker.distance(hand.tips.index, hand.wrist) >
        HandTracker.distance(hand.tips.middle, hand.wrist) * 1.15;

    const result = {
      pinch: isPinching,
      pinchStrength: 1 - Math.min(pinchDist / THRESHOLDS.pinchDistance, 1), // 0..1
      openHand: isOpen,
      fist: isFist,
      point: isPointing,
      burst: isFastOpen && !state.open, // إشارة "لحظية" مرة وحدة بس

      // triggers لحظية (true فريم واحد بس، لحظة التحول)
      justPinched: isPinching && !state.pinch,
      justReleased: !isPinching && state.pinch,
      justOpened: isOpen && !state.open,
      justClosed: isFist && !state.fist,
    };

    this._state[hand.handedness] = {
      pinch: isPinching,
      fist: isFist,
      open: isOpen,
    };

    return result;
  }
}
