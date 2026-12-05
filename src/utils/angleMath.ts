import type { PoseLandmark } from '../types/fitness';

/**
 * MediaPipe Pose Landmark indices (33 total body landmarks).
 * Keeping standard constants here makes the rules easy to read and explain.
 */
export const LANDMARKS = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

/**
 * Computes the angle (in degrees, 0 to 180) at vertex B formed by points A -> B -> C.
 * Uses Math.atan2 on vectors BA and BC.
 */
export function calculateAngle(
  a: PoseLandmark,
  b: PoseLandmark,
  c: PoseLandmark
): number {
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180.0) / Math.PI);
  if (angle > 180.0) {
    angle = 360.0 - angle;
  }
  return Math.round(angle);
}

/**
 * Measures how far a segment (from bottom to top) tilts away from straight vertical (0° = upright).
 */
export function angleFromVertical(
  bottom: PoseLandmark,
  top: PoseLandmark
): number {
  const dx = Math.abs(top.x - bottom.x);
  const dy = Math.abs(bottom.y - top.y);
  const radians = Math.atan2(dx, Math.max(dy, 0.0001));
  return Math.round((radians * 180.0) / Math.PI);
}

/**
 * Simple Euclidean distance in normalized camera coordinates (0..1).
 */
export function distance2D(a: PoseLandmark, b: PoseLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Checks whether required landmarks are visible enough to trust the angle math.
 */
export function areLandmarksVisible(
  landmarks: PoseLandmark[],
  indices: number[],
  minVisibility = 0.45
): boolean {
  if (!landmarks || landmarks.length < 29) return false;
  return indices.every((idx) => {
    const lm = landmarks[idx];
    if (!lm) return false;
    return (lm.visibility ?? 1) >= minVisibility;
  });
}

/**
 * Picks whichever body side (left or right) is facing the camera more clearly.
 */
export function pickVisibleSide(landmarks: PoseLandmark[]): 'left' | 'right' {
  const leftScore =
    (landmarks[LANDMARKS.LEFT_SHOULDER]?.visibility ?? 0.5) +
    (landmarks[LANDMARKS.LEFT_HIP]?.visibility ?? 0.5) +
    (landmarks[LANDMARKS.LEFT_KNEE]?.visibility ?? 0.5);
  const rightScore =
    (landmarks[LANDMARKS.RIGHT_SHOULDER]?.visibility ?? 0.5) +
    (landmarks[LANDMARKS.RIGHT_HIP]?.visibility ?? 0.5) +
    (landmarks[LANDMARKS.RIGHT_KNEE]?.visibility ?? 0.5);
  return leftScore >= rightScore ? 'left' : 'right';
}

/**
 * Helper to create a clean 33-point landmark skeleton array for Practice Simulator demos.
 */
export function buildBaseStandingSkeleton(): PoseLandmark[] {
  const pts: PoseLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.98,
  }));

  pts[LANDMARKS.NOSE] = { x: 0.5, y: 0.16, z: 0, visibility: 0.99 };
  pts[LANDMARKS.LEFT_SHOULDER] = { x: 0.57, y: 0.27, z: 0, visibility: 0.99 };
  pts[LANDMARKS.RIGHT_SHOULDER] = { x: 0.43, y: 0.27, z: 0, visibility: 0.99 };
  pts[LANDMARKS.LEFT_ELBOW] = { x: 0.6, y: 0.41, z: 0, visibility: 0.99 };
  pts[LANDMARKS.RIGHT_ELBOW] = { x: 0.4, y: 0.41, z: 0, visibility: 0.99 };
  pts[LANDMARKS.LEFT_WRIST] = { x: 0.61, y: 0.54, z: 0, visibility: 0.99 };
  pts[LANDMARKS.RIGHT_WRIST] = { x: 0.39, y: 0.54, z: 0, visibility: 0.99 };
  pts[LANDMARKS.LEFT_HIP] = { x: 0.55, y: 0.53, z: 0, visibility: 0.99 };
  pts[LANDMARKS.RIGHT_HIP] = { x: 0.45, y: 0.53, z: 0, visibility: 0.99 };
  pts[LANDMARKS.LEFT_KNEE] = { x: 0.55, y: 0.72, z: 0, visibility: 0.99 };
  pts[LANDMARKS.RIGHT_KNEE] = { x: 0.45, y: 0.72, z: 0, visibility: 0.99 };
  pts[LANDMARKS.LEFT_ANKLE] = { x: 0.55, y: 0.9, z: 0, visibility: 0.99 };
  pts[LANDMARKS.RIGHT_ANKLE] = { x: 0.45, y: 0.9, z: 0, visibility: 0.99 };

  return pts;
}

/**
 * Places a limb endpoint at a given angle relative to a base point.
 */
export function pointAtAngle(
  originX: number,
  originY: number,
  length: number,
  angleDegFromDown: number
): { x: number; y: number } {
  const rad = (angleDegFromDown * Math.PI) / 180;
  return {
    x: originX + Math.sin(rad) * length,
    y: originY + Math.cos(rad) * length,
  };
}
