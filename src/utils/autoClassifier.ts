import type { PoseLandmark } from '../types/fitness';
import { LANDMARKS, areLandmarksVisible, calculateAngle, distance2D, pickVisibleSide } from './angleMath';

export interface ClassificationResult {
  exerciseId: string;
  confidence: 'matched' | 'idle';
  reason: string;
}

export interface FrameSummary {
  elbow: number;
  knee: number;
  maxKnee: number;
  shoulder: number;
  hip: number;
  maxHip: number;
  hipY: number;
  ankleY: number;
  ankleYDiff: number;
  wristMidOffset: number;
  torsoSideTilt: number;
  hipWidth: number;
  ankleSpread: number;
  thighRatio: number;
  isHorizontal: boolean;
  isAngledFloorShape: boolean;
  isStandingUpright: boolean;
  isSidePlankShape: boolean;
  wristAboveHead: boolean;
  wristAboveShoulder: boolean;
  supineBridgeShape: boolean;
  isQuadrupedShape: boolean;
  isFrontQuadrupedShape: boolean;
  kneeStagger: number;
  elbowNearHead: boolean;
  hipAbduct: number;
}

export function summarizeFrame(lm: PoseLandmark[]): FrameSummary | null {
  if (
    !areLandmarksVisible(lm, [
      LANDMARKS.LEFT_SHOULDER,
      LANDMARKS.RIGHT_SHOULDER,
      LANDMARKS.LEFT_HIP,
      LANDMARKS.RIGHT_HIP,
    ])
  ) {
    return null;
  }

  const side = pickVisibleSide(lm);
  const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
  const E = side === 'left' ? LANDMARKS.LEFT_ELBOW : LANDMARKS.RIGHT_ELBOW;
  const W = side === 'left' ? LANDMARKS.LEFT_WRIST : LANDMARKS.RIGHT_WRIST;
  const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
  const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
  const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

  const lElbowVisible = areLandmarksVisible(lm, [LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_ELBOW, LANDMARKS.LEFT_WRIST], 0.45);
  const rElbowVisible = areLandmarksVisible(lm, [LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_ELBOW, LANDMARKS.RIGHT_WRIST], 0.45);
  const lElbow = lElbowVisible
    ? calculateAngle(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.LEFT_ELBOW], lm[LANDMARKS.LEFT_WRIST])
    : 180;
  const rElbow = rElbowVisible
    ? calculateAngle(lm[LANDMARKS.RIGHT_SHOULDER], lm[LANDMARKS.RIGHT_ELBOW], lm[LANDMARKS.RIGHT_WRIST])
    : 180;
  // Track whichever arm is actively flexing (supports left, right, or alternating curls)
  const elbow = lElbowVisible && rElbowVisible ? Math.min(lElbow, rElbow) : lElbowVisible ? lElbow : rElbow;

  const lKnee = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE], lm[LANDMARKS.LEFT_ANKLE]);
  const rKnee = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE], lm[LANDMARKS.RIGHT_ANKLE]);
  const knee = Math.min(lKnee, rKnee);
  const maxKnee = Math.max(lKnee, rKnee);

  const lShoulder = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.LEFT_ELBOW]);
  const rShoulder = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_SHOULDER], lm[LANDMARKS.RIGHT_ELBOW]);
  const shoulder = Math.max(lShoulder, rShoulder);

  const lHip = calculateAngle(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE]);
  const rHip = calculateAngle(lm[LANDMARKS.RIGHT_SHOULDER], lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE]);
  const hip = Math.min(lHip, rHip);
  const maxHip = Math.max(lHip, rHip);

  const hipWidth = Math.max(distance2D(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.RIGHT_HIP]), 0.02);
  const shoulderWidth = Math.max(
    distance2D(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.RIGHT_SHOULDER]),
    0.04
  );

  // Horizontal stance width only (so lifting one ankle vertically doesn't look like a wide sumo stance)
  const feetLevel = Math.abs(lm[LANDMARKS.LEFT_ANKLE].y - lm[LANDMARKS.RIGHT_ANKLE].y) < 0.07;
  const ankleSpread = feetLevel
    ? Math.abs(lm[LANDMARKS.LEFT_ANKLE].x - lm[LANDMARKS.RIGHT_ANKLE].x) / hipWidth
    : 1.0;

  // Use full-body span when ankles are visible; fall back to torso span for upper-body closeups
  const anklesVisible = areLandmarksVisible(lm, [LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE], 0.45);
  const torsoVerticalSpan = Math.abs(lm[S].y - lm[H].y);
  const torsoHorizontalSpan = Math.abs(lm[S].x - lm[H].x);
  const bodyVerticalSpan = anklesVisible ? Math.abs(lm[S].y - lm[A].y) : torsoVerticalSpan;
  const bodyHorizontalSpan = anklesVisible ? Math.abs(lm[S].x - lm[A].x) : torsoHorizontalSpan;
  const isHorizontal = bodyHorizontalSpan > bodyVerticalSpan * 1.12;

  // Front or 45-degree camera plank / push-up (foreshortened torso + wrists placed lower than shoulders)
  const isAngledFloorShape =
    !isHorizontal &&
    torsoVerticalSpan < shoulderWidth * 0.85 &&
    lm[W].y > lm[S].y + 0.04 &&
    lm[S].y > 0.35;

  const isStandingUpright =
    !isHorizontal &&
    !isAngledFloorShape &&
    torsoVerticalSpan > torsoHorizontalSpan * 1.35 &&
    torsoVerticalSpan > shoulderWidth * 0.9 &&
    lm[S].y < lm[H].y;

  // Vertical thigh compression ratio for detecting front-view squats accurately
  const hipMidY = (lm[LANDMARKS.LEFT_HIP].y + lm[LANDMARKS.RIGHT_HIP].y) / 2;
  const kneeMidY = (lm[LANDMARKS.LEFT_KNEE].y + lm[LANDMARKS.RIGHT_KNEE].y) / 2;
  const thighRatio = Math.max(0, kneeMidY - hipMidY) / Math.max(torsoVerticalSpan, 0.05);

  const wristAboveHead =
    lm[LANDMARKS.LEFT_WRIST].y < lm[LANDMARKS.NOSE].y ||
    lm[LANDMARKS.RIGHT_WRIST].y < lm[LANDMARKS.NOSE].y;

  const wristAboveShoulder =
    lm[LANDMARKS.LEFT_WRIST].y < lm[LANDMARKS.LEFT_SHOULDER].y &&
    lm[LANDMARKS.RIGHT_WRIST].y < lm[LANDMARKS.RIGHT_SHOULDER].y;

  const supineBridgeShape =
    anklesVisible &&
    isHorizontal &&
    lm[K].y < lm[S].y - 0.05 &&
    lm[K].y < lm[A].y - 0.05;

  const isSidePlankShape =
    isHorizontal &&
    Math.abs(lm[LANDMARKS.LEFT_WRIST].y - lm[LANDMARKS.RIGHT_WRIST].y) > 0.25 &&
    Math.min(lm[LANDMARKS.LEFT_WRIST].y, lm[LANDMARKS.RIGHT_WRIST].y) < lm[S].y - 0.1;

  const isQuadrupedShape =
    isHorizontal &&
    lm[W].y > lm[S].y + 0.16 &&
    Math.abs(lm[S].y - lm[H].y) < 0.14 &&
    (lm[LANDMARKS.LEFT_KNEE].y > lm[H].y + 0.12 || lm[LANDMARKS.RIGHT_KNEE].y > lm[H].y + 0.12);

  const isFrontQuadrupedShape =
    !isHorizontal &&
    anklesVisible &&
    lm[W].y > lm[H].y + 0.06 &&
    (lm[LANDMARKS.LEFT_KNEE].y > lm[H].y + 0.12 || lm[LANDMARKS.RIGHT_KNEE].y > lm[H].y + 0.12);

  // Only treat horizontal knee separation as lunge stagger in side/45 view, not wide front-view stance
  const kneeStagger =
    hipWidth < 0.095 ? Math.abs(lm[LANDMARKS.LEFT_KNEE].x - lm[LANDMARKS.RIGHT_KNEE].x) : 0;
  const elbowNearHead =
    (lm[LANDMARKS.LEFT_ELBOW].y < lm[LANDMARKS.LEFT_SHOULDER].y + 0.04 ||
      lm[LANDMARKS.RIGHT_ELBOW].y < lm[LANDMARKS.RIGHT_SHOULDER].y + 0.04) &&
    !wristAboveHead;

  const shoulderMidX = (lm[LANDMARKS.LEFT_SHOULDER].x + lm[LANDMARKS.RIGHT_SHOULDER].x) / 2;
  const hipMidX = (lm[LANDMARKS.LEFT_HIP].x + lm[LANDMARKS.RIGHT_HIP].x) / 2;
  const wristMidX = (lm[LANDMARKS.LEFT_WRIST].x + lm[LANDMARKS.RIGHT_WRIST].x) / 2;

  const lAbduct = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE]);
  const rAbduct = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE]);

  return {
    elbow,
    knee,
    maxKnee,
    shoulder,
    hip,
    maxHip,
    hipY: hipMidY,
    ankleY: Math.min(lm[LANDMARKS.LEFT_ANKLE].y, lm[LANDMARKS.RIGHT_ANKLE].y),
    ankleYDiff: anklesVisible
      ? Math.abs(lm[LANDMARKS.LEFT_ANKLE].y - lm[LANDMARKS.RIGHT_ANKLE].y)
      : 0,
    wristMidOffset: (wristMidX - shoulderMidX) / shoulderWidth,
    torsoSideTilt: Math.abs(shoulderMidX - hipMidX),
    hipWidth,
    ankleSpread,
    thighRatio,
    isHorizontal,
    isAngledFloorShape,
    isStandingUpright,
    isSidePlankShape,
    wristAboveHead,
    wristAboveShoulder,
    supineBridgeShape,
    isQuadrupedShape,
    isFrontQuadrupedShape,
    kneeStagger,
    elbowNearHead,
    hipAbduct: Math.max(lAbduct, rAbduct),
  };
}

/**
 * Rule-based sliding-window exercise classifier for Auto-Correction Mode & Guided mismatch checks.
 */
export function classifyExerciseFromHistory(
  history: FrameSummary[],
  fallbackId = 'bicep-curl',
  hasLockedExercise = false
): ClassificationResult {
  if (history.length < 6) {
    return {
      exerciseId: fallbackId,
      confidence: 'idle',
      reason: 'Analyzing initial movement frames...',
    };
  }

  const latest = history[history.length - 1];
  const minElbow = Math.min(...history.map((f) => f.elbow));
  const maxElbow = Math.max(...history.map((f) => f.elbow));
  const elbowRange = maxElbow - minElbow;

  const minKnee = Math.min(...history.map((f) => f.knee));
  const maxKnee = Math.max(...history.map((f) => f.knee));
  const kneeRange = maxKnee - minKnee;

  const maxShoulder = Math.max(...history.map((f) => f.shoulder));
  const minShoulder = Math.min(...history.map((f) => f.shoulder));
  const shoulderRange = maxShoulder - minShoulder;

  const minHip = Math.min(...history.map((f) => f.hip));
  const maxHip = Math.max(...history.map((f) => f.hip));
  const hipRange = maxHip - minHip;

  const minThighRatio = Math.min(...history.map((f) => f.thighRatio));
  const hipDropRange =
    Math.max(...history.map((f) => f.hipY)) - Math.min(...history.map((f) => f.hipY));

  const maxAnkleSpread = Math.max(...history.map((f) => f.ankleSpread));
  const minAnkleSpread = Math.min(...history.map((f) => f.ankleSpread));
  const spreadRange = maxAnkleSpread - minAnkleSpread;

  const ankleRiseRange =
    Math.max(...history.map((f) => f.ankleY)) - Math.min(...history.map((f) => f.ankleY));
  const maxAnkleYDiff = Math.max(...history.map((f) => f.ankleYDiff));
  const maxSideTilt = Math.max(...history.map((f) => f.torsoSideTilt));
  const wristSweepRange =
    Math.max(...history.map((f) => f.wristMidOffset)) -
    Math.min(...history.map((f) => f.wristMidOffset));
  const hipAbductRange =
    Math.max(...history.map((f) => f.hipAbduct)) -
    Math.min(...history.map((f) => f.hipAbduct));
  const anyElbowNearHead = history.some((f) => f.elbowNearHead);

  const maxKneeStagger = Math.max(...history.map((f) => f.kneeStagger));
  const kneeStaggerRange = maxKneeStagger - Math.min(...history.map((f) => f.kneeStagger));
  const avgHipWidth = history.reduce((acc, f) => acc + f.hipWidth, 0) / history.length;
  const maxHipDiff = Math.max(...history.map((f) => Math.abs(f.maxHip - f.hip)));

  // Horizontal or angled floor votes
  const floorVotes = history.filter((f) => f.isHorizontal || f.isAngledFloorShape).length;
  const isMostlyFloor = floorVotes >= Math.ceil(history.length * 0.58);

  // 1. Horizontal / Floor & Quadruped exercises
  if (isMostlyFloor) {
    if (latest.supineBridgeShape) {
      return {
        exerciseId: 'glute-bridge',
        confidence: 'matched',
        reason: 'Supine floor position with knees bent upward',
      };
    }
    if (latest.isSidePlankShape) {
      return {
        exerciseId: 'side-plank',
        confidence: 'matched',
        reason: 'Sideways straight-line plank with stacked arms',
      };
    }
    if (latest.isQuadrupedShape) {
      if (hipAbductRange > 16) {
        return {
          exerciseId: 'fire-hydrant',
          confidence: 'matched',
          reason: 'Quadruped posture with outward hip abduction',
        };
      }
      return {
        exerciseId: 'donkey-kick',
        confidence: 'matched',
        reason: 'Quadruped posture with backward leg kick',
      };
    }
    if (minHip < 118 && (kneeStaggerRange > 0.06 || maxKneeStagger > 0.12)) {
      return {
        exerciseId: 'mountain-climbers',
        confidence: 'matched',
        reason: 'Plank posture with alternating knee drive',
      };
    }
    if (elbowRange > 18 || (fallbackId === 'push-up' && !(elbowRange < 10 && minElbow > 155))) {
      return {
        exerciseId: 'push-up',
        confidence: 'matched',
        reason: `Plank position with elbow bending (${minElbow}°–${maxElbow}°)`,
      };
    }
    return {
      exerciseId: 'plank',
      confidence: 'matched',
      reason: 'Steady horizontal plank alignment detected',
    };
  }

  // Front-view / 45-degree Fire Hydrant on hands & knees
  if (latest.isFrontQuadrupedShape && (hipAbductRange > 14 || latest.hipAbduct > 118)) {
    return {
      exerciseId: 'fire-hydrant',
      confidence: 'matched',
      reason: 'Hands-and-knees posture with outward hip lift',
    };
  }

  // 2. Single-leg lifted movements (ankle lifted off floor so planted lunges are not misread)
  const hasAnkleLift = maxAnkleYDiff > 0.045 || ankleRiseRange > 0.05;
  if (minHip < 130 && hasAnkleLift && (maxHipDiff > 20 || (latest.maxHip > 148 && hipRange > 20))) {
    if (anyElbowNearHead) {
      return {
        exerciseId: 'bicycle-crunch',
        confidence: 'matched',
        reason: 'Hands behind head with alternating knee-to-elbow crunch',
      };
    }
    if (ankleRiseRange > 0.09 && latest.maxKnee > 140 && maxKneeStagger > 0.08) {
      return {
        exerciseId: 'single-leg-rdl',
        confidence: 'matched',
        reason: 'Standing hip hinge with back leg extended behind',
      };
    }
    return {
      exerciseId: 'high-knees',
      confidence: 'matched',
      reason: `Single-leg high knee lift detected (hip angle ${minHip}°)`,
    };
  }

  // 3. Standing Lower-Body & Core movements
  if (
    history.length >= 16 &&
    minKnee < 112 &&
    maxKnee < 112 &&
    kneeRange < 8 &&
    fallbackId !== 'squat'
  ) {
    return {
      exerciseId: 'wall-sit',
      confidence: 'matched',
      reason: `Static 90° isometric knee hold (${minKnee}°)`,
    };
  }

  // Side-view knee flexion OR front-view squat hip-drop compression
  const frontViewSquatMotion =
    avgHipWidth > 0.1 && minThighRatio < 0.58 && hipDropRange > 0.045 && maxAnkleYDiff < 0.055;

  if (minKnee < 130 || kneeRange > 24 || frontViewSquatMotion) {
    if (minHip > 135 && minKnee < 95) {
      return {
        exerciseId: 'butt-kicks',
        confidence: 'matched',
        reason: `Heel-to-glute knee curl (${minKnee}°) with upright hips`,
      };
    }
    if (maxKneeStagger > 0.085) {
      return {
        exerciseId: 'forward-lunge',
        confidence: 'matched',
        reason: 'Split-leg stance with front knee flexion',
      };
    }
    if (avgHipWidth > 0.1 && maxAnkleSpread > 1.85) {
      return {
        exerciseId: 'sumo-squat',
        confidence: 'matched',
        reason: 'Wide front-facing stance with deep knee bend',
      };
    }
    return {
      exerciseId: 'squat',
      confidence: 'matched',
      reason: frontViewSquatMotion
        ? 'Front-view squat depth & hip drop detected'
        : `Bilateral knee flexion detected (${minKnee}°–${maxKnee}°)`,
    };
  }

  if (elbowRange > 20 && maxShoulder < 90 && minKnee > 132) {
    return {
      exerciseId: 'bicep-curl',
      confidence: 'matched',
      reason: `Elbow curling motion (${minElbow}°–${maxElbow}°) with upper arm down`,
    };
  }

  if (maxSideTilt > 0.075 && shoulderRange < 28 && elbowRange < 20) {
    return {
      exerciseId: 'side-bend',
      confidence: 'matched',
      reason: 'Lateral torso side-bend motion detected',
    };
  }

  if (wristSweepRange > 0.38 && maxShoulder < 105 && maxAnkleYDiff < 0.06 && minKnee > 150 && elbowRange < 24) {
    return {
      exerciseId: 'torso-twist',
      confidence: 'matched',
      reason: 'Horizontal torso and arm rotation across center line',
    };
  }

  if (ankleRiseRange > 0.035 && minKnee > 155 && maxAnkleYDiff < 0.045 && elbowRange < 20) {
    return {
      exerciseId: 'calf-raise',
      confidence: 'matched',
      reason: 'Straight-knee heel raise detected',
    };
  }

  // 4. Upright Upper-Body & Warmup movements
  if (maxShoulder > 115 && spreadRange > 0.3) {
    return {
      exerciseId: 'jumping-jacks',
      confidence: 'matched',
      reason: 'Arms lifting overhead with feet jumping wide',
    };
  }

  if (minShoulder > 130 && elbowRange > 30) {
    return {
      exerciseId: 'tricep-extension',
      confidence: 'matched',
      reason: `Elbows held overhead while extending forearms (${minElbow}°–${maxElbow}°)`,
    };
  }

  if (maxShoulder > 125 && elbowRange < 26 && minElbow > 140 && shoulderRange > 28) {
    return {
      exerciseId: 'arm-circles',
      confidence: 'matched',
      reason: 'Straight arms reaching overhead',
    };
  }

  if ((latest.wristAboveHead && maxShoulder > 110 && elbowRange > 22) || (maxShoulder > 115 && elbowRange > 28 && shoulderRange > 22)) {
    return {
      exerciseId: 'shoulder-press',
      confidence: 'matched',
      reason: 'Pressing wrists upward overhead',
    };
  }

  if (maxShoulder >= 65 && maxShoulder <= 122 && shoulderRange > 22 && elbowRange < 35) {
    return {
      exerciseId: 'lateral-raise',
      confidence: 'matched',
      reason: `Side arm abduction up to ${maxShoulder}°`,
    };
  }

  return {
    exerciseId: fallbackId,
    confidence: hasLockedExercise ? 'matched' : 'idle',
    reason: hasLockedExercise
      ? 'Tracking active posture — keep moving smoothly'
      : 'Perform 1–2 reps clearly to auto-detect exercise',
  };
}

const HORIZONTAL_PLANK_EXERCISES = new Set(['push-up', 'plank', 'side-plank', 'mountain-climbers']);
const QUADRUPED_EXERCISES = new Set(['donkey-kick', 'fire-hydrant']);

export function areExercisesCompatible(selectedId: string, detectedId: string): boolean {
  if (selectedId === detectedId) return true;
  if (
    (selectedId === 'forward-lunge' && detectedId === 'step-back-lunge') ||
    (selectedId === 'step-back-lunge' && detectedId === 'forward-lunge')
  ) {
    return true;
  }
  return false;
}

export function checkExerciseOrientation(
  exerciseId: string,
  latest: FrameSummary,
  history: FrameSummary[],
  exerciseName: string,
  setupTip: string
): { ok: true } | { ok: false; headline: string; cue: string } {
  const floorVotes = history.filter((f) => f.isHorizontal || f.isAngledFloorShape).length;
  const isMostlyFloor = floorVotes >= Math.ceil(Math.max(history.length, 1) * 0.65);

  if (HORIZONTAL_PLANK_EXERCISES.has(exerciseId)) {
    if (latest.isStandingUpright && !latest.isHorizontal && !latest.isAngledFloorShape && !latest.isSidePlankShape) {
      return {
        ok: false,
        headline: `Wrong Posture: Not in ${exerciseName} position`,
        cue: `You are standing upright instead of doing ${exerciseName}. ${setupTip}`,
      };
    }
    return { ok: true };
  }

  if (exerciseId === 'glute-bridge') {
    if (latest.isStandingUpright && !latest.isHorizontal && !latest.supineBridgeShape) {
      return {
        ok: false,
        headline: 'Wrong Posture: Not in Glute Bridge position',
        cue: `Lie on your back with knees bent instead of standing. ${setupTip}`,
      };
    }
    return { ok: true };
  }

  if (QUADRUPED_EXERCISES.has(exerciseId)) {
    if (
      latest.isStandingUpright &&
      !latest.isQuadrupedShape &&
      !latest.isFrontQuadrupedShape &&
      !latest.isHorizontal &&
      !latest.isAngledFloorShape
    ) {
      return {
        ok: false,
        headline: `Wrong Posture: Get on hands and knees for ${exerciseName}`,
        cue: setupTip,
      };
    }
    return { ok: true };
  }

  // All remaining exercises are upright/standing movements
  if (isMostlyFloor && latest.isHorizontal) {
    return {
      ok: false,
      headline: `Wrong Posture: Stand up for ${exerciseName}`,
      cue: `You are lying/horizontal instead of standing for ${exerciseName}. ${setupTip}`,
    };
  }

  return { ok: true };
}
