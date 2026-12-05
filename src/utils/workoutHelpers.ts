import type {
  CameraGuideResult,
  ExerciseDefinition,
  PoseEvaluation,
  PoseLandmark,
  RomLevel,
  SpeedMonitorResult,
  SymmetryResult,
} from '../types/fitness';
import { LANDMARKS, areLandmarksVisible, calculateAngle } from './angleMath';

/**
 * 1. Camera Position Guide
 * Checks whether the user's body fits comfortably inside the camera frame.
 */
export function checkCameraPosition(landmarks: PoseLandmark[]): CameraGuideResult {
  if (!landmarks || landmarks.length < 29) {
    return {
      isOk: false,
      status: 'warning',
      messageEn: 'Warning: Webcam unable to detect person properly',
      messageHi: 'चेतावनी: वेबकैम व्यक्ति को ठीक से नहीं पहचान पा रहा है',
    };
  }

  const coreIndices = [
    LANDMARKS.NOSE,
    LANDMARKS.LEFT_SHOULDER,
    LANDMARKS.RIGHT_SHOULDER,
    LANDMARKS.LEFT_ELBOW,
    LANDMARKS.RIGHT_ELBOW,
    LANDMARKS.LEFT_HIP,
    LANDMARKS.RIGHT_HIP,
  ];

  const visibleCore = coreIndices
    .map((idx) => landmarks[idx])
    .filter((pt) => pt && (pt.visibility ?? 1) >= 0.35);

  if (visibleCore.length < 3) {
    return {
      isOk: false,
      status: 'warning',
      messageEn: 'Warning: Person not detected clearly — adjust lighting or position',
      messageHi: 'चेतावनी: शरीर ठीक से नहीं दिख रहा है — रोशनी या स्थिति ठीक करें',
    };
  }

  return {
    isOk: true,
    status: 'ok',
    messageEn: 'Body tracking active',
    messageHi: 'बॉडी ट्रैकिंग सक्रिय है',
  };
}

/**
 * 2. Exercise Speed Monitor
 * Uses simple rep duration (in milliseconds) to check whether movement is too fast or steady.
 */
export function evaluateExerciseSpeed(repDurationMs: number | null): SpeedMonitorResult {
  if (repDurationMs === null) {
    return {
      status: 'idle',
      lastRepSeconds: null,
      messageEn: 'Complete a rep to measure speed',
      messageHi: 'गति देखने के लिए 1 रेप पूरा करें',
    };
  }

  const sec = Number((repDurationMs / 1000).toFixed(1));

  if (sec < 1.1) {
    return {
      status: 'fast',
      lastRepSeconds: sec,
      messageEn: `Slow down your movement (${sec}s/rep)`,
      messageHi: `अपनी गति धीमी करें (${sec} सेकंड/रेप)`,
    };
  }

  if (sec > 4.5) {
    return {
      status: 'slow',
      lastRepSeconds: sec,
      messageEn: `Slightly too slow — keep steady pace (${sec}s/rep)`,
      messageHi: `गति थोड़ी धीमी है — लय बनाए रखें (${sec} सेकंड/रेप)`,
    };
  }

  return {
    status: 'good',
    lastRepSeconds: sec,
    messageEn: `Good pace! Keep going (${sec}s/rep)`,
    messageHi: `बढ़िया गति! ऐसे ही जारी रखें (${sec} सेकंड/रेप)`,
  };
}

/**
 * 3. Range of Motion Indicator
 * Returns Low, Good, or Full based on predefined joint angle evaluation.
 */
export function evaluateRangeOfMotion(
  exercise: ExerciseDefinition,
  evaluation: PoseEvaluation
): RomLevel {
  if (evaluation.formStatus === 'idle' || evaluation.primaryAngle === 0) {
    return 'low';
  }

  if (exercise.isHold) {
    return evaluation.isHoldCorrect ? 'full' : 'low';
  }

  if (evaluation.isValidBottomOrPeak && evaluation.formStatus === 'correct') {
    return 'full';
  }

  if (evaluation.formStatus === 'correct' || evaluation.formStatus === 'warning') {
    return 'good';
  }

  return 'low';
}

/**
 * 4. Left and Right Movement Comparison
 * Basic angle symmetry check (not a medical diagnosis).
 */
export function compareLeftRightMovement(
  landmarks: PoseLandmark[],
  category: ExerciseDefinition['category']
): SymmetryResult {
  if (!landmarks || landmarks.length < 29) {
    return {
      hasDifference: false,
      diffDegrees: 0,
      messageEn: 'Waiting for both sides to become visible',
      messageHi: 'दोनों तरफ के अंग दिखने की प्रतीक्षा है',
    };
  }

  // Compare elbow angles for upper/warmup, knee angles for lower/core/glutes
  const useArms = category === 'upper' || category === 'warmup';

  if (useArms) {
    const visible = areLandmarksVisible(
      landmarks,
      [
        LANDMARKS.LEFT_SHOULDER,
        LANDMARKS.LEFT_ELBOW,
        LANDMARKS.LEFT_WRIST,
        LANDMARKS.RIGHT_SHOULDER,
        LANDMARKS.RIGHT_ELBOW,
        LANDMARKS.RIGHT_WRIST,
      ],
      0.55
    );
    if (!visible) {
      return {
        hasDifference: false,
        diffDegrees: 0,
        messageEn: 'Face front for left-right arm comparison',
        messageHi: 'बाएं-दाएं हाथ की तुलना के लिए सामने मुड़ें',
      };
    }

    const leftAngle = calculateAngle(
      landmarks[LANDMARKS.LEFT_SHOULDER],
      landmarks[LANDMARKS.LEFT_ELBOW],
      landmarks[LANDMARKS.LEFT_WRIST]
    );
    const rightAngle = calculateAngle(
      landmarks[LANDMARKS.RIGHT_SHOULDER],
      landmarks[LANDMARKS.RIGHT_ELBOW],
      landmarks[LANDMARKS.RIGHT_WRIST]
    );
    const diff = Math.abs(leftAngle - rightAngle);

    if (diff > 20) {
      return {
        hasDifference: true,
        diffDegrees: diff,
        messageEn: `Left/Right difference (${diff}°) — try moving both arms evenly`,
        messageHi: `बाएं/दाएं में ${diff}° का अंतर — दोनों हाथ बराबर चलाएं`,
      };
    }

    return {
      hasDifference: false,
      diffDegrees: diff,
      messageEn: `Balanced arm movement (${diff}° diff)`,
      messageHi: `हाथों की गति संतुलित है (${diff}° अंतर)`,
    };
  }

  // Lower body / leg comparison
  const legsVisible = areLandmarksVisible(
    landmarks,
    [
      LANDMARKS.LEFT_HIP,
      LANDMARKS.LEFT_KNEE,
      LANDMARKS.LEFT_ANKLE,
      LANDMARKS.RIGHT_HIP,
      LANDMARKS.RIGHT_KNEE,
      LANDMARKS.RIGHT_ANKLE,
    ],
    0.55
  );

  if (!legsVisible) {
    return {
      hasDifference: false,
      diffDegrees: 0,
      messageEn: 'Basic side view active (single side tracked)',
      messageHi: 'साइड व्यू सक्रिय है (एक तरफ ट्रैक हो रही है)',
    };
  }

  const leftKnee = calculateAngle(
    landmarks[LANDMARKS.LEFT_HIP],
    landmarks[LANDMARKS.LEFT_KNEE],
    landmarks[LANDMARKS.LEFT_ANKLE]
  );
  const rightKnee = calculateAngle(
    landmarks[LANDMARKS.RIGHT_HIP],
    landmarks[LANDMARKS.RIGHT_KNEE],
    landmarks[LANDMARKS.RIGHT_ANKLE]
  );
  const diff = Math.abs(leftKnee - rightKnee);

  if (diff > 22) {
    return {
      hasDifference: true,
      diffDegrees: diff,
      messageEn: `Left/Right leg difference (${diff}°) detected`,
      messageHi: `बाएं/दाएं पैर में ${diff}° का अंतर दिखा`,
    };
  }

  return {
    hasDifference: false,
    diffDegrees: diff,
    messageEn: `Balanced leg movement (${diff}° diff)`,
    messageHi: `पैरों की गति संतुलित है (${diff}° अंतर)`,
  };
}

/**
 * 14. Form Accuracy Score (%)
 */
export function calculateFormAccuracy(correctReps: number, incorrectReps: number): number {
  const total = correctReps + incorrectReps;
  if (total === 0) return 100;
  return Math.round((correctReps / total) * 100);
}

/**
 * 6. Simple Improvement Suggestion for Workout Mistake Report
 */
export function buildImprovementSuggestion(
  exerciseName: string,
  correctReps: number,
  topMistake: string | null,
  accuracy: number
): { en: string; hi: string } {
  if (!topMistake && accuracy >= 90) {
    return {
      en: `Great control on ${exerciseName}! You performed ${correctReps} reps with ${accuracy}% form accuracy.`,
      hi: `${exerciseName} में शानदार नियंत्रण! आपने ${accuracy}% सटीकता के साथ ${correctReps} सही रेप्स किए।`,
    };
  }

  if (topMistake) {
    return {
      en: `You performed ${correctReps} reps correctly. Most frequent issue: "${topMistake}". Slow down slightly and focus on joint alignment.`,
      hi: `आपने ${correctReps} रेप्स सही किए। मुख्य गलती: "${topMistake}"। कृपया थोड़ा धीरे अभ्यास करें और सही पोजीशन बनाए रखें।`,
    };
  }

  return {
    en: `Focus on completing full range of motion on ${exerciseName} to raise your accuracy above 85%.`,
    hi: `${exerciseName} में अपनी सटीकता 85% से ऊपर ले जाने के लिए पूरा मूवमेंट करें।`,
  };
}
