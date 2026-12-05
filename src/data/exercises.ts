import type { ExerciseCategory, ExerciseDefinition, PoseLandmark } from '../types/fitness';
import {
  LANDMARKS,
  angleFromVertical,
  areLandmarksVisible,
  buildBaseStandingSkeleton,
  calculateAngle,
  distance2D,
  pickVisibleSide,
} from '../utils/angleMath';

export const CATEGORY_META: Array<{
  id: ExerciseCategory;
  label: string;
  description: string;
}> = [
  {
    id: 'warmup',
    label: 'Warmup Routines',
    description: 'Raise heart rate and loosen shoulders, hips, and knees before lifting.',
  },
  {
    id: 'upper',
    label: 'Upper Body',
    description: 'Arms, shoulders, and chest movements with elbow and spine checks.',
  },
  {
    id: 'lower',
    label: 'Lower Body',
    description: 'Quads and hamstrings with knee depth and torso alignment tracking.',
  },
  {
    id: 'core',
    label: 'Core',
    description: 'Abdominal stability and plank hip-line alignment checks.',
  },
  {
    id: 'glutes',
    label: 'Glutes',
    description: 'Hip extension and glute activation without lower-back arching.',
  },
];

function idleResult(message: string) {
  return {
    formStatus: 'idle' as const,
    headline: 'Unable to detect required body joints',
    cue: message,
    phase: 'neutral' as const,
    primaryAngle: 0,
    readouts: [],
    flaggedJoints: [],
    goodJoints: [],
    isValidBottomOrPeak: false,
    isValidReset: false,
  };
}

export const EXERCISES: ExerciseDefinition[] = [
  // =========================================================================
  // 1. WARMUP ROUTINES
  // =========================================================================
  {
    id: 'jumping-jacks',
    name: 'Jumping Jacks',
    category: 'warmup',
    categoryLabel: 'Warmup Routines',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 15,
    unit: 'reps',
    targetMuscles: 'Full Body · Shoulders & Calves',
    setupTip: 'Stand facing the camera with your full body visible from head to ankles.',
    thresholdsSummary: [
      'Shoulder Raise: > 135° at top (arms overhead)',
      'Arm Reset: < 35° at bottom (arms by sides)',
      'Stance Width: Feet widen past hip width at top',
    ],
    commonMistakes: [
      'Half-raising arms only to chest height instead of overhead',
      'Keeping feet together while raising arms',
    ],
    wrongDemoLabel: 'Arms not raised high enough',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_WRIST,
          LANDMARKS.RIGHT_WRIST,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
          LANDMARKS.LEFT_ANKLE,
          LANDMARKS.RIGHT_ANKLE,
        ])
      ) {
        return idleResult('Keep shoulders, wrists, hips, and ankles visible.');
      }

      const leftShoulderAngle = calculateAngle(
        lm[LANDMARKS.LEFT_HIP],
        lm[LANDMARKS.LEFT_SHOULDER],
        lm[LANDMARKS.LEFT_WRIST]
      );
      const rightShoulderAngle = calculateAngle(
        lm[LANDMARKS.RIGHT_HIP],
        lm[LANDMARKS.RIGHT_SHOULDER],
        lm[LANDMARKS.RIGHT_WRIST]
      );
      const avgShoulder = Math.round((leftShoulderAngle + rightShoulderAngle) / 2);

      const hipWidth = distance2D(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.RIGHT_HIP]);
      const ankleWidth = distance2D(lm[LANDMARKS.LEFT_ANKLE], lm[LANDMARKS.RIGHT_ANKLE]);
      const feetRatio = Number((ankleWidth / Math.max(hipWidth, 0.01)).toFixed(2));

      const wristsAboveShoulders =
        lm[LANDMARKS.LEFT_WRIST].y < lm[LANDMARKS.LEFT_SHOULDER].y &&
        lm[LANDMARKS.RIGHT_WRIST].y < lm[LANDMARKS.RIGHT_SHOULDER].y;

      const isPeak = avgShoulder >= 135 && wristsAboveShoulders;
      const isReset = avgShoulder <= 38;
      const feetWideEnough = feetRatio >= 1.25;

      if (avgShoulder >= 115 && avgShoulder < 135 && !feetWideEnough) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Jump feet wider & raise arms',
          cue: 'Step or jump both feet wider than your hips and bring hands overhead.',
          phase: 'up',
          primaryAngle: avgShoulder,
          readouts: [
            { label: 'Shoulder Angle', angle: avgShoulder, targetRange: '135°–175° top', isOk: false },
          ],
          flaggedJoints: [
            LANDMARKS.LEFT_SHOULDER,
            LANDMARKS.RIGHT_SHOULDER,
            LANDMARKS.LEFT_ANKLE,
            LANDMARKS.RIGHT_ANKLE,
          ],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (isPeak && !feetWideEnough) {
        return {
          formStatus: 'warning',
          headline: 'Adjust Feet: Widen your stance',
          cue: 'Arms are high, now jump your feet slightly wider at the top.',
          phase: 'up',
          primaryAngle: avgShoulder,
          readouts: [
            { label: 'Shoulder Angle', angle: avgShoulder, targetRange: '135°–175°', isOk: true },
          ],
          flaggedJoints: [LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE],
          goodJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: isPeak
          ? 'Correct Form: Full overhead jack!'
          : isReset
          ? 'Ready Position: Jump out and raise arms'
          : 'Good rhythm — reach overhead cleanly',
        cue: isPeak
          ? 'Nice! Bring arms back down to your sides to complete the rep.'
          : 'Keep knees soft and land lightly on the balls of your feet.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: avgShoulder,
        readouts: [
          { label: 'Shoulder Angle', angle: avgShoulder, targetRange: '35°–165°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
        ],
        isValidBottomOrPeak: isPeak && feetWideEnough,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const maxAngle = simulateError ? 82 : 162;
      const armSpread = 15 + wave * maxAngle;
      const rad = (armSpread * Math.PI) / 180;

      // Left arm (x > 0.5)
      lm[LANDMARKS.LEFT_ELBOW] = {
        x: 0.57 + Math.sin(rad) * 0.13,
        y: 0.27 + Math.cos(rad) * 0.13,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.LEFT_WRIST] = {
        x: 0.57 + Math.sin(rad) * 0.26,
        y: 0.27 + Math.cos(rad) * 0.26,
        z: 0,
        visibility: 0.99,
      };
      // Right arm (x < 0.5)
      lm[LANDMARKS.RIGHT_ELBOW] = {
        x: 0.43 - Math.sin(rad) * 0.13,
        y: 0.27 + Math.cos(rad) * 0.13,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_WRIST] = {
        x: 0.43 - Math.sin(rad) * 0.26,
        y: 0.27 + Math.cos(rad) * 0.26,
        z: 0,
        visibility: 0.99,
      };

      const footOut = simulateError ? 0.01 : wave * 0.11;
      lm[LANDMARKS.LEFT_KNEE].x = 0.55 + footOut * 0.6;
      lm[LANDMARKS.RIGHT_KNEE].x = 0.45 - footOut * 0.6;
      lm[LANDMARKS.LEFT_ANKLE].x = 0.55 + footOut;
      lm[LANDMARKS.RIGHT_ANKLE].x = 0.45 - footOut;
      return lm;
    },
  },

  {
    id: 'arm-circles',
    name: 'Overhead Arm Reach',
    category: 'warmup',
    categoryLabel: 'Warmup Routines',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 10,
    unit: 'reps',
    targetMuscles: 'Shoulders · Upper Back',
    setupTip: 'Stand tall facing the camera. Raise both straight arms smoothly overhead and lower back down.',
    thresholdsSummary: [
      'Elbow Straightness: > 150° throughout reach',
      'Overhead Peak: Shoulder angle > 150°',
      'Reset: Shoulder angle < 40°',
    ],
    commonMistakes: [
      'Bending elbows sharply instead of reaching long',
      'Leaning torso sideways during the reach',
    ],
    wrongDemoLabel: 'Elbows bent & uneven reach',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
          LANDMARKS.LEFT_WRIST,
          LANDMARKS.RIGHT_WRIST,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
        ])
      ) {
        return idleResult('Face the camera with arms and hips visible.');
      }

      const lShoulder = calculateAngle(
        lm[LANDMARKS.LEFT_HIP],
        lm[LANDMARKS.LEFT_SHOULDER],
        lm[LANDMARKS.LEFT_ELBOW]
      );
      const rShoulder = calculateAngle(
        lm[LANDMARKS.RIGHT_HIP],
        lm[LANDMARKS.RIGHT_SHOULDER],
        lm[LANDMARKS.RIGHT_ELBOW]
      );
      const avgShoulder = Math.round((lShoulder + rShoulder) / 2);

      const lElbow = calculateAngle(
        lm[LANDMARKS.LEFT_SHOULDER],
        lm[LANDMARKS.LEFT_ELBOW],
        lm[LANDMARKS.LEFT_WRIST]
      );
      const rElbow = calculateAngle(
        lm[LANDMARKS.RIGHT_SHOULDER],
        lm[LANDMARKS.RIGHT_ELBOW],
        lm[LANDMARKS.RIGHT_WRIST]
      );
      const avgElbow = Math.round((lElbow + rElbow) / 2);

      if (avgShoulder > 50 && avgElbow < 140) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep your elbows straight',
          cue: 'Extend both arms long instead of bending at the elbows.',
          phase: 'up',
          primaryAngle: avgShoulder,
          secondaryAngle: avgElbow,
          readouts: [
            { label: 'Shoulder Lift', angle: avgShoulder, targetRange: '150°+ peak', isOk: avgShoulder >= 145 },
            { label: 'Elbow Extension', angle: avgElbow, targetRange: '150°–180°', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_ELBOW, LANDMARKS.RIGHT_ELBOW],
          goodJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = avgShoulder >= 148 && avgElbow >= 145;
      const isReset = avgShoulder <= 40;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Full shoulder stretch!' : 'Good posture — smooth shoulder mobility',
        cue: isPeak ? 'Lower arms slowly back to your sides.' : 'Keep neck relaxed and ribs tucked.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: avgShoulder,
        secondaryAngle: avgElbow,
        readouts: [
          { label: 'Shoulder Lift', angle: avgShoulder, targetRange: '40°–165°', isOk: true },
          { label: 'Elbow Straightness', angle: avgElbow, targetRange: '150°–180°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
        ],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const angle = 18 + wave * 145;
      const rad = (angle * Math.PI) / 180;
      const wristOffset = simulateError ? 0.1 : 0;

      lm[LANDMARKS.LEFT_ELBOW] = {
        x: 0.57 + Math.sin(rad) * 0.13,
        y: 0.27 + Math.cos(rad) * 0.13,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.LEFT_WRIST] = {
        x: 0.57 + Math.sin(rad) * 0.25 - wristOffset,
        y: 0.27 + Math.cos(rad) * 0.25 + wristOffset * 0.8,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_ELBOW] = {
        x: 0.43 - Math.sin(rad) * 0.13,
        y: 0.27 + Math.cos(rad) * 0.13,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_WRIST] = {
        x: 0.43 - Math.sin(rad) * 0.25 + wristOffset,
        y: 0.27 + Math.cos(rad) * 0.25 + wristOffset * 0.8,
        z: 0,
        visibility: 0.99,
      };
      return lm;
    },
  },

  {
    id: 'high-knees',
    name: 'High Knees March',
    category: 'warmup',
    categoryLabel: 'Warmup Routines',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 16,
    unit: 'reps',
    targetMuscles: 'Hip Flexors · Cardio Warmup',
    setupTip: 'Stand in side view or 45° angle so your hip, knee, and torso are clearly visible.',
    thresholdsSummary: [
      'Knee Lift (Hip Angle): < 95° (thigh parallel to floor)',
      'Standing Reset: Hip angle > 155°',
      'Torso Lean: < 18° from vertical',
    ],
    commonMistakes: [
      'Leaning torso backwards to cheat the knee lift',
      'Not lifting the knee high enough to hip level',
    ],
    wrongDemoLabel: 'Leaning back with shallow knee lift',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;

      if (!areLandmarksVisible(lm, [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE, S])) {
        return idleResult('Stand sideways or at 45° so your hips and knees are clear.');
      }

      const leftHipAngle = calculateAngle(
        lm[LANDMARKS.LEFT_SHOULDER],
        lm[LANDMARKS.LEFT_HIP],
        lm[LANDMARKS.LEFT_KNEE]
      );
      const rightHipAngle = calculateAngle(
        lm[LANDMARKS.RIGHT_SHOULDER],
        lm[LANDMARKS.RIGHT_HIP],
        lm[LANDMARKS.RIGHT_KNEE]
      );
      const minHipAngle = Math.min(leftHipAngle, rightHipAngle);
      const torsoLean = angleFromVertical(lm[H], lm[S]);

      if (torsoLean > 20) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep your chest upright',
          cue: 'Stop leaning back! Pull your knee up using your core and hip flexors.',
          phase: 'up',
          primaryAngle: minHipAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Active Hip Angle', angle: minHipAngle, targetRange: '< 95° lift', isOk: minHipAngle < 95 },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 18°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [K],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = minHipAngle <= 96;
      const isReset = leftHipAngle >= 152 && rightHipAngle >= 152;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Knee reached hip height!' : 'Good upright posture — drive knees up',
        cue: isPeak ? 'Lower foot lightly and switch to the other leg.' : 'Keep shoulders stacked over hips.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: minHipAngle,
        secondaryAngle: torsoLean,
        readouts: [
          { label: 'Active Hip Angle', angle: minHipAngle, targetRange: '70°–95° lift', isOk: true },
          { label: 'Torso Lean', angle: torsoLean, targetRange: '< 18°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, K],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const lift = simulateError ? wave * 0.08 : wave * 0.21;
      if (simulateError) {
        lm[LANDMARKS.LEFT_SHOULDER].x = 0.64;
        lm[LANDMARKS.RIGHT_SHOULDER].x = 0.50;
      }
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.56, y: 0.72 - lift, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.56, y: 0.90 - lift * 0.95, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'torso-twist',
    name: 'Standing Torso Twist',
    category: 'warmup',
    categoryLabel: 'Warmup Routines',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 14,
    unit: 'reps',
    targetMuscles: 'Thoracic Spine · Obliques · Shoulders',
    setupTip: 'Stand facing the camera with arms bent at chest height and rotate shoulders smoothly side-to-side.',
    thresholdsSummary: [
      'Shoulder Level: Keep shoulders balanced (< 12° tilt)',
      'Rotation Peak: Wrist crosses center torso line',
      'Reset: Arms return toward opposite side',
    ],
    commonMistakes: [
      'Dropping one shoulder low while twisting',
      'Rushing without rotating shoulders across midline',
    ],
    wrongDemoLabel: 'Tilting torso sideways while twisting',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_WRIST,
          LANDMARKS.RIGHT_WRIST,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
        ])
      ) {
        return idleResult('Face the camera with shoulders, wrists, and hips visible.');
      }

      const shoulderWidth = Math.max(
        distance2D(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.RIGHT_SHOULDER]),
        0.04
      );
      const shoulderTiltRatio =
        Math.abs(lm[LANDMARKS.LEFT_SHOULDER].y - lm[LANDMARKS.RIGHT_SHOULDER].y) / shoulderWidth;
      const tiltDeg = Math.round(Math.atan(shoulderTiltRatio) * (180 / Math.PI));

      const hipMidX = (lm[LANDMARKS.LEFT_HIP].x + lm[LANDMARKS.RIGHT_HIP].x) / 2;
      const shoulderMidX = (lm[LANDMARKS.LEFT_SHOULDER].x + lm[LANDMARKS.RIGHT_SHOULDER].x) / 2;
      const wristMidX = (lm[LANDMARKS.LEFT_WRIST].x + lm[LANDMARKS.RIGHT_WRIST].x) / 2;
      const twistRatio = Math.round(
        (Math.abs(wristMidX - hipMidX) / shoulderWidth) * 45
      );
      const twistAngle = Math.min(90, twistRatio);

      if (tiltDeg > 14) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep shoulders level',
          cue: 'Rotate horizontally like spinning on an axis—do not dip one shoulder down.',
          phase: 'up',
          primaryAngle: twistAngle,
          secondaryAngle: tiltDeg,
          readouts: [
            { label: 'Twist Range', angle: twistAngle, targetRange: '30°–75°', isOk: true },
            { label: 'Shoulder Tilt', angle: tiltDeg, targetRange: '< 12° level', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
          goodJoints: [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = wristMidX > shoulderMidX + shoulderWidth * 0.25;
      const isReset = wristMidX < shoulderMidX - shoulderWidth * 0.25;

      return {
        formStatus: 'correct',
        headline: isPeak || isReset ? 'Correct Form: Smooth spinal rotation!' : 'Keep arms up at chest level',
        cue: 'Keep hips facing forward while upper back rotates smoothly.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: twistAngle,
        secondaryAngle: tiltDeg,
        readouts: [
          { label: 'Twist Range', angle: twistAngle, targetRange: '25°–75°', isOk: true },
          { label: 'Shoulder Tilt', angle: tiltDeg, targetRange: '< 12° level', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER, LANDMARKS.LEFT_WRIST, LANDMARKS.RIGHT_WRIST],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const sweep = Math.sin(progress * Math.PI * 2);
      const tilt = simulateError ? Math.abs(sweep) * 0.08 : 0;

      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.57 - Math.abs(sweep) * 0.03, y: 0.27 + tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.43 + Math.abs(sweep) * 0.03, y: 0.27 - tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.62 + sweep * 0.08, y: 0.36 + tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.38 + sweep * 0.08, y: 0.36 - tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.54 + sweep * 0.14, y: 0.34 + tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.46 + sweep * 0.14, y: 0.34 - tilt, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'butt-kicks',
    name: 'Butt Kicks Warmup',
    category: 'warmup',
    categoryLabel: 'Warmup Routines',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 16,
    unit: 'reps',
    targetMuscles: 'Hamstrings · Quads Stretch · Cardio',
    setupTip: 'Stand sideways to the camera and kick each heel back toward your glutes while keeping knees pointed down.',
    thresholdsSummary: [
      'Heel Curl (Knee Angle): < 75° at peak kick',
      'Standing Reset: Both knees > 152°',
      'Torso Upright: Lean < 20°',
    ],
    commonMistakes: [
      'Hunching forward heavily as heels kick back',
      'Half-kicks where knee barely bends past 110°',
    ],
    wrongDemoLabel: 'Leaning chest forward with shallow heel kick',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;

      if (!areLandmarksVisible(lm, [S, H, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE, LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE])) {
        return idleResult('Stand sideways so shoulder, hip, knees, and ankles are visible.');
      }

      const lKnee = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE], lm[LANDMARKS.LEFT_ANKLE]);
      const rKnee = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE], lm[LANDMARKS.RIGHT_ANKLE]);
      const activeKnee = Math.min(lKnee, rKnee);
      const torsoLean = angleFromVertical(lm[H], lm[S]);

      if (torsoLean > 22) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Chest leaning forward',
          cue: 'Stand tall and keep your thighs pointing straight down as you curl your heel up.',
          phase: 'up',
          primaryAngle: activeKnee,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Curl Angle', angle: activeKnee, targetRange: '< 75° peak', isOk: activeKnee < 75 },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 20°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = activeKnee <= 76;
      const isReset = lKnee >= 152 && rKnee >= 152;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Full hamstring heel kick!' : 'Stay tall — snap heel up behind you',
        cue: isPeak ? 'Place foot down lightly and switch legs.' : 'Keep core braced and arms pumping softly.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: activeKnee,
        secondaryAngle: torsoLean,
        readouts: [
          { label: 'Knee Curl Angle', angle: activeKnee, targetRange: '45°–75° peak', isOk: true },
          { label: 'Torso Lean', angle: torsoLean, targetRange: '< 20°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const kick = simulateError ? wave * 0.45 : wave * 1.0;

      if (simulateError) {
        lm[LANDMARKS.NOSE].x = 0.39;
        lm[LANDMARKS.LEFT_SHOULDER].x = 0.41;
        lm[LANDMARKS.RIGHT_SHOULDER].x = 0.38;
      }

      lm[LANDMARKS.LEFT_KNEE] = { x: 0.54, y: 0.72, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = {
        x: 0.55 + kick * 0.14,
        y: 0.90 - kick * 0.24,
        z: 0,
        visibility: 0.99,
      };
      return lm;
    },
  },

  // =========================================================================
  // 2. UPPER BODY
  // =========================================================================
  {
    id: 'bicep-curl',
    name: 'Bicep Curl',
    category: 'upper',
    categoryLabel: 'Upper Body',
    difficulty: 'Beginner',
    cameraView: 'Front or Side',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Biceps · Forearms',
    setupTip: 'Stand facing or slightly angled to the camera with elbows pinned softly beside your ribs.',
    thresholdsSummary: [
      'Top Curl (Flexion): Elbow angle < 68°',
      'Bottom Extension: Elbow angle > 142°',
      'Upper-Arm Stability: Shoulder-elbow angle < 45°',
    ],
    commonMistakes: [
      'Swinging the elbow far forward (> 45°) instead of keeping upper arm stable',
      'Incomplete curl (stopping halfway down without extending)',
    ],
    wrongDemoLabel: 'Elbow swinging forward (cheating)',
    evaluate: (lm) => {
      const leftReady = areLandmarksVisible(lm, [
        LANDMARKS.LEFT_SHOULDER,
        LANDMARKS.LEFT_ELBOW,
        LANDMARKS.LEFT_WRIST,
        LANDMARKS.LEFT_HIP,
      ]);
      const rightReady = areLandmarksVisible(lm, [
        LANDMARKS.RIGHT_SHOULDER,
        LANDMARKS.RIGHT_ELBOW,
        LANDMARKS.RIGHT_WRIST,
        LANDMARKS.RIGHT_HIP,
      ]);

      if (!leftReady && !rightReady) {
        return idleResult('Ensure your shoulder, elbow, wrist, and hip are visible.');
      }

      const lAngle = leftReady
        ? calculateAngle(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.LEFT_ELBOW], lm[LANDMARKS.LEFT_WRIST])
        : 180;
      const rAngle = rightReady
        ? calculateAngle(lm[LANDMARKS.RIGHT_SHOULDER], lm[LANDMARKS.RIGHT_ELBOW], lm[LANDMARKS.RIGHT_WRIST])
        : 180;

      // Track the actively curling arm if one arm is flexing more than the other
      const side =
        leftReady && rightReady
          ? Math.abs(lAngle - rAngle) > 15
            ? lAngle < rAngle
              ? 'left'
              : 'right'
            : pickVisibleSide(lm)
          : leftReady
          ? 'left'
          : 'right';

      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const E = side === 'left' ? LANDMARKS.LEFT_ELBOW : LANDMARKS.RIGHT_ELBOW;
      const W = side === 'left' ? LANDMARKS.LEFT_WRIST : LANDMARKS.RIGHT_WRIST;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;

      const elbowAngle = calculateAngle(lm[S], lm[E], lm[W]);
      const upperArmSwing = calculateAngle(lm[H], lm[S], lm[E]);
      const torsoLean = angleFromVertical(lm[H], lm[S]);

      if (torsoLean > 28) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Stop leaning your back',
          cue: 'Stand tall with your chest upright—do not swing your back to lift.',
          phase: elbowAngle < 100 ? 'up' : 'down',
          primaryAngle: elbowAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Elbow Angle', angle: elbowAngle, targetRange: '35°–160°', isOk: true },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 28° upright', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [E],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (upperArmSwing > 45) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Upper arm swinging forward',
          cue: 'Pin your elbow next to your ribs! Only your forearm should move.',
          phase: elbowAngle < 100 ? 'up' : 'down',
          primaryAngle: elbowAngle,
          secondaryAngle: upperArmSwing,
          readouts: [
            { label: 'Elbow Angle', angle: elbowAngle, targetRange: '35°–160°', isOk: true },
            { label: 'Upper Arm Drift', angle: upperArmSwing, targetRange: '< 45°', isOk: false },
          ],
          flaggedJoints: [S, E],
          goodJoints: [W],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = elbowAngle <= 68 || (elbowAngle <= 82 && lm[W].y < lm[E].y - 0.03);
      const isReset = elbowAngle >= 142;

      return {
        formStatus: 'correct',
        headline: isPeak
          ? 'Correct Form: Full bicep contraction!'
          : isReset
          ? 'Extended at bottom — curl up smoothly'
          : 'Good posture — elbow stays pinned',
        cue: isPeak
          ? 'Squeeze at the top, then lower slowly with control.'
          : 'Keep wrists neutral and shoulders relaxed.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: elbowAngle,
        secondaryAngle: upperArmSwing,
        readouts: [
          { label: 'Elbow Angle', angle: elbowAngle, targetRange: '35°–160°', isOk: true },
          { label: 'Upper Arm Drift', angle: upperArmSwing, targetRange: '< 45°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, E, W],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const elbowDrift = simulateError ? wave * 0.11 : 0;
      const elbowAngleFromDown = wave * 145;
      const rad = (elbowAngleFromDown * Math.PI) / 180;

      lm[LANDMARKS.LEFT_ELBOW] = {
        x: 0.60 + elbowDrift,
        y: 0.41 - elbowDrift * 0.5,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.LEFT_WRIST] = {
        x: lm[LANDMARKS.LEFT_ELBOW].x + Math.sin(rad) * 0.06,
        y: lm[LANDMARKS.LEFT_ELBOW].y + Math.cos(rad) * 0.14,
        z: 0,
        visibility: 0.99,
      };
      return lm;
    },
  },

  {
    id: 'shoulder-press',
    name: 'Overhead Shoulder Press',
    category: 'upper',
    categoryLabel: 'Upper Body',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 10,
    unit: 'reps',
    targetMuscles: 'Shoulders · Triceps',
    setupTip: 'Face the camera with hands starting near shoulder height (goalpost position).',
    thresholdsSummary: [
      'Overhead Lockout: Elbow angle > 160° & wrists above head',
      'Starting Rack: Elbow angle 75°–105°',
      'Torso Tilt: < 12° from vertical',
    ],
    commonMistakes: [
      'Pushing unevenly (one arm lagging behind)',
      'Leaning torso back to press the weight',
    ],
    wrongDemoLabel: 'Uneven press & partial lockout',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
          LANDMARKS.LEFT_WRIST,
          LANDMARKS.RIGHT_WRIST,
          LANDMARKS.LEFT_HIP,
        ])
      ) {
        return idleResult('Face the camera with arms and hips visible.');
      }

      const lElbow = calculateAngle(
        lm[LANDMARKS.LEFT_SHOULDER],
        lm[LANDMARKS.LEFT_ELBOW],
        lm[LANDMARKS.LEFT_WRIST]
      );
      const rElbow = calculateAngle(
        lm[LANDMARKS.RIGHT_SHOULDER],
        lm[LANDMARKS.RIGHT_ELBOW],
        lm[LANDMARKS.RIGHT_WRIST]
      );
      const avgElbow = Math.round((lElbow + rElbow) / 2);
      const asymmetry = Math.abs(lElbow - rElbow);
      const torsoTilt = angleFromVertical(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_SHOULDER]);

      const wristsAboveHead =
        lm[LANDMARKS.LEFT_WRIST].y < lm[LANDMARKS.NOSE].y &&
        lm[LANDMARKS.RIGHT_WRIST].y < lm[LANDMARKS.NOSE].y;

      if (asymmetry > 25) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Arms are uneven',
          cue: 'Press both hands upward at the exact same speed and height.',
          phase: 'up',
          primaryAngle: avgElbow,
          readouts: [
            { label: 'Left Elbow', angle: lElbow, targetRange: 'Symmetric', isOk: false },
            { label: 'Right Elbow', angle: rElbow, targetRange: 'Symmetric', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_ELBOW, LANDMARKS.RIGHT_ELBOW],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (torsoTilt > 15) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Lower back arching / leaning',
          cue: 'Brace your abs and stand tall instead of leaning back.',
          phase: 'up',
          primaryAngle: avgElbow,
          secondaryAngle: torsoTilt,
          readouts: [
            { label: 'Avg Elbow', angle: avgElbow, targetRange: '90°–170°', isOk: true },
            { label: 'Torso Tilt', angle: torsoTilt, targetRange: '< 12°', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_HIP, LANDMARKS.LEFT_SHOULDER],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = avgElbow >= 158 && wristsAboveHead;
      const isReset = avgElbow <= 105;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Strong overhead press!' : 'Good alignment — press straight up',
        cue: isPeak
          ? 'Lower smoothly back to shoulder level.'
          : 'Keep elbows slightly in front of your torso.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: avgElbow,
        secondaryAngle: torsoTilt,
        readouts: [
          { label: 'Avg Elbow Angle', angle: avgElbow, targetRange: '90°–170°', isOk: true },
          { label: 'Torso Tilt', angle: torsoTilt, targetRange: '< 12°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
        ],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const rightLag = simulateError ? 0.12 : 0;

      // Press from bent ~90 deg rack up to straight overhead lockout (~172 deg)
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.65 - wave * 0.06, y: 0.27 - wave * 0.11, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.63 - wave * 0.05, y: 0.15 - wave * 0.13, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = {
        x: 0.35 + wave * 0.06,
        y: 0.27 - wave * 0.11 + rightLag,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_WRIST] = {
        x: 0.37 + wave * 0.05,
        y: 0.15 - wave * 0.13 + rightLag * 1.4,
        z: 0,
        visibility: 0.99,
      };
      return lm;
    },
  },

  {
    id: 'push-up',
    name: 'Push-Up',
    category: 'upper',
    categoryLabel: 'Upper Body',
    difficulty: 'Intermediate',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 10,
    unit: 'reps',
    targetMuscles: 'Chest · Triceps · Core',
    setupTip: 'Place camera on the floor or low chair in side view so your whole body plank line is visible.',
    thresholdsSummary: [
      'Bottom Depth: Elbow angle < 95°',
      'Top Lockout: Elbow angle > 158°',
      'Body Line (Shoulder–Hip–Ankle): 160°–195°',
    ],
    commonMistakes: [
      'Letting hips sag down toward the floor',
      'Piking hips high up into an A-frame',
    ],
    wrongDemoLabel: 'Hips sagging below straight line',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const E = side === 'left' ? LANDMARKS.LEFT_ELBOW : LANDMARKS.RIGHT_ELBOW;
      const W = side === 'left' ? LANDMARKS.LEFT_WRIST : LANDMARKS.RIGHT_WRIST;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, E, W, H])) {
        return idleResult('Position yourself in view so shoulder, elbow, wrist, and hip show.');
      }

      const shoulderWidth = Math.max(
        distance2D(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.RIGHT_SHOULDER]),
        0.04
      );
      const torsoY = Math.abs(lm[S].y - lm[H].y);
      const torsoX = Math.abs(lm[S].x - lm[H].x);
      const isStandingUpright =
        torsoY > torsoX * 1.45 && torsoY > shoulderWidth * 1.0 && lm[S].y < lm[H].y - 0.14;

      const elbowAngle = calculateAngle(lm[S], lm[E], lm[W]);
      const ankleVisible = areLandmarksVisible(lm, [A], 0.4);
      const kneeVisible = areLandmarksVisible(lm, [K], 0.4);
      const lowerAnchor = ankleVisible ? lm[A] : kneeVisible ? lm[K] : null;
      const bodyLineAngle = lowerAnchor ? calculateAngle(lm[S], lm[H], lowerAnchor) : 175;

      if (isStandingUpright) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Get into horizontal Push-Up position',
          cue: 'Place hands on the floor and extend your body into a straight plank line.',
          phase: 'up',
          primaryAngle: elbowAngle,
          secondaryAngle: bodyLineAngle,
          readouts: [
            { label: 'Elbow Angle', angle: elbowAngle, targetRange: '85°–165°', isOk: false },
            { label: 'Body Line', angle: bodyLineAngle, targetRange: '150°–180° horizontal', isOk: false },
          ],
          flaggedJoints: [S, H, E],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (lowerAnchor && bodyLineAngle < 142) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Hips are sagging or piking',
          cue: 'Tighten your glutes and abs so shoulders, hips, and legs form a straight line.',
          phase: elbowAngle < 110 ? 'down' : 'up',
          primaryAngle: elbowAngle,
          secondaryAngle: bodyLineAngle,
          readouts: [
            { label: 'Elbow Angle', angle: elbowAngle, targetRange: '85°–165°', isOk: true },
            { label: 'Body Line', angle: bodyLineAngle, targetRange: '150°–180°', isOk: false },
          ],
          flaggedJoints: [H],
          goodJoints: [S, E],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = elbowAngle <= 102;
      const isReset = elbowAngle >= 152;

      return {
        formStatus: 'correct',
        headline: isBottom ? 'Correct Form: Great push-up depth!' : 'Straight plank line — lower chest down',
        cue: isBottom ? 'Push through palms back up to straight arms.' : 'Keep elbows tucked at ~45° from your sides.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: elbowAngle,
        secondaryAngle: bodyLineAngle,
        readouts: [
          { label: 'Elbow Angle', angle: elbowAngle, targetRange: '85°–165°', isOk: true },
          { label: 'Body Line', angle: bodyLineAngle, targetRange: '150°–180°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: ankleVisible ? [S, E, W, H, A] : [S, E, W, H],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const dip = wave * 0.14;
      const hipSag = simulateError ? 0.14 : 0;

      // Side-view push-up facing left: straight arms (~176 deg) at top, ~82 deg at bottom
      lm[LANDMARKS.NOSE] = { x: 0.21, y: 0.42 + dip, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.29, y: 0.48 + dip, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.29, y: 0.48 + dip, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.295 + wave * 0.09, y: 0.62 + dip * 0.45, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.295 + wave * 0.09, y: 0.62 + dip * 0.45, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.29, y: 0.76, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.29, y: 0.76, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.55, y: 0.58 + dip * 0.55 + hipSag, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.55, y: 0.58 + dip * 0.55 + hipSag, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.70, y: 0.66 + dip * 0.25 + hipSag * 0.4, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.70, y: 0.66 + dip * 0.25 + hipSag * 0.4, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.85, y: 0.75, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.85, y: 0.75, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'lateral-raise',
    name: 'Lateral Raise',
    category: 'upper',
    categoryLabel: 'Upper Body',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Side Deltoids · Upper Back',
    setupTip: 'Stand facing the camera. Lift arms out to the sides up to shoulder height (T-pose).',
    thresholdsSummary: [
      'Peak Height: Shoulder angle 80°–108°',
      'Avoid Over-Raising: < 115° (stops shrugging)',
      'Reset: Shoulder angle < 30°',
    ],
    commonMistakes: [
      'Raising arms way above shoulder level and shrugging traps',
      'Stopping too low before reaching shoulder height',
    ],
    wrongDemoLabel: 'Raising too high & shrugging shoulders',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
        ])
      ) {
        return idleResult('Face the camera with shoulders, elbows, and hips visible.');
      }

      const lShoulder = calculateAngle(
        lm[LANDMARKS.LEFT_HIP],
        lm[LANDMARKS.LEFT_SHOULDER],
        lm[LANDMARKS.LEFT_ELBOW]
      );
      const rShoulder = calculateAngle(
        lm[LANDMARKS.RIGHT_HIP],
        lm[LANDMARKS.RIGHT_SHOULDER],
        lm[LANDMARKS.RIGHT_ELBOW]
      );
      const avgShoulder = Math.round((lShoulder + rShoulder) / 2);
      const shoulderDiff = Math.abs(lShoulder - rShoulder);

      if (shoulderDiff > 22 && avgShoulder > 40) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Arms are uneven',
          cue: 'Raise both arms evenly to shoulder height at the same pace.',
          phase: 'up',
          primaryAngle: avgShoulder,
          readouts: [
            { label: 'Left Shoulder', angle: lShoulder, targetRange: 'Symmetric', isOk: false },
            { label: 'Right Shoulder', angle: rShoulder, targetRange: 'Symmetric', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (avgShoulder > 118) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Arms raised too high',
          cue: 'Stop right at shoulder height (90°). Raising higher strains your neck.',
          phase: 'up',
          primaryAngle: avgShoulder,
          readouts: [
            { label: 'Abduction Angle', angle: avgShoulder, targetRange: '80°–105° peak', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = avgShoulder >= 78 && avgShoulder <= 112;
      const isReset = avgShoulder <= 30;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Shoulder height T-position!' : 'Good control — lift out to the sides',
        cue: isPeak ? 'Hold briefly, then lower smoothly to your sides.' : 'Keep shoulders down away from your ears.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: avgShoulder,
        readouts: [
          { label: 'Abduction Angle', angle: avgShoulder, targetRange: '80°–105° peak', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER, LANDMARKS.LEFT_ELBOW, LANDMARKS.RIGHT_ELBOW],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const targetAngle = simulateError ? 132 : 90;
      const angle = 15 + wave * (targetAngle - 15);
      const rad = (angle * Math.PI) / 180;

      lm[LANDMARKS.LEFT_ELBOW] = {
        x: 0.57 + Math.sin(rad) * 0.13,
        y: 0.27 + Math.cos(rad) * 0.13,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.LEFT_WRIST] = {
        x: 0.57 + Math.sin(rad) * 0.25,
        y: 0.27 + Math.cos(rad) * 0.25,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_ELBOW] = {
        x: 0.43 - Math.sin(rad) * 0.13,
        y: 0.27 + Math.cos(rad) * 0.13,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_WRIST] = {
        x: 0.43 - Math.sin(rad) * 0.25,
        y: 0.27 + Math.cos(rad) * 0.25,
        z: 0,
        visibility: 0.99,
      };
      return lm;
    },
  },

  {
    id: 'tricep-extension',
    name: 'Overhead Tricep Extension',
    category: 'upper',
    categoryLabel: 'Upper Body',
    difficulty: 'Intermediate',
    cameraView: 'Front or Side',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Triceps Brachii · Core Stability',
    setupTip: 'Raise both upper arms overhead beside your ears, then bend elbows behind your head and extend back up.',
    thresholdsSummary: [
      'Bottom Stretch: Elbow angle < 75°',
      'Top Lockout: Elbow angle > 155°',
      'Upper Arm Position: Elbows stay overhead above shoulders',
    ],
    commonMistakes: [
      'Dropping elbows down below shoulder height',
      'Stopping halfway up without locking out triceps',
    ],
    wrongDemoLabel: 'Elbows dropping forward below shoulder height',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const E = side === 'left' ? LANDMARKS.LEFT_ELBOW : LANDMARKS.RIGHT_ELBOW;
      const W = side === 'left' ? LANDMARKS.LEFT_WRIST : LANDMARKS.RIGHT_WRIST;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;

      if (!areLandmarksVisible(lm, [S, E, W, H])) {
        return idleResult('Keep shoulder, elbow, wrist, and hip visible in frame.');
      }

      const elbowAngle = calculateAngle(lm[S], lm[E], lm[W]);
      const shoulderLift = calculateAngle(lm[H], lm[S], lm[E]);

      if (shoulderLift < 130) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep elbows pointed up overhead',
          cue: 'Lift your upper arms straight up beside your ears instead of letting elbows drop forward.',
          phase: elbowAngle < 100 ? 'down' : 'up',
          primaryAngle: elbowAngle,
          secondaryAngle: shoulderLift,
          readouts: [
            { label: 'Elbow Angle', angle: elbowAngle, targetRange: '60°–165°', isOk: true },
            { label: 'Upper Arm Height', angle: shoulderLift, targetRange: '140°–180°', isOk: false },
          ],
          flaggedJoints: [S, E],
          goodJoints: [W],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = elbowAngle <= 78;
      const isReset = elbowAngle >= 155;

      return {
        formStatus: 'correct',
        headline: isBottom ? 'Correct Form: Deep tricep stretch!' : 'Elbows locked overhead — extend cleanly',
        cue: isBottom ? 'Press hands straight back overhead to lock out.' : 'Keep ribs tucked and core engaged.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: elbowAngle,
        secondaryAngle: shoulderLift,
        readouts: [
          { label: 'Elbow Angle', angle: elbowAngle, targetRange: '60°–165°', isOk: true },
          { label: 'Upper Arm Height', angle: shoulderLift, targetRange: '140°–180°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, E, W],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const bend = wave * 120;
      const rad = (bend * Math.PI) / 180;
      const elbowDrop = simulateError ? 0.14 : 0;

      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.55 + elbowDrop * 0.4, y: 0.14 + elbowDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.45 - elbowDrop * 0.4, y: 0.14 + elbowDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = {
        x: lm[LANDMARKS.LEFT_ELBOW].x + Math.sin(rad) * 0.08,
        y: lm[LANDMARKS.LEFT_ELBOW].y - Math.cos(rad) * 0.12,
        z: 0,
        visibility: 0.99,
      };
      lm[LANDMARKS.RIGHT_WRIST] = {
        x: lm[LANDMARKS.RIGHT_ELBOW].x - Math.sin(rad) * 0.08,
        y: lm[LANDMARKS.RIGHT_ELBOW].y - Math.cos(rad) * 0.12,
        z: 0,
        visibility: 0.99,
      };
      return lm;
    },
  },

  // =========================================================================
  // 3. LOWER BODY
  // =========================================================================
  {
    id: 'squat',
    name: 'Bodyweight Squat',
    category: 'lower',
    categoryLabel: 'Lower Body',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Quadriceps · Hamstrings · Glutes',
    setupTip: 'Stand in side view (45°–90° to camera) with feet shoulder-width apart.',
    thresholdsSummary: [
      'Bottom Depth: Knee angle 70°–105°',
      'Standing Reset: Knee angle > 160°',
      'Back / Torso Lean: < 42° from vertical',
    ],
    commonMistakes: [
      'Rounding or leaning torso too far forward (> 45°)',
      'Shallow half-squat (knee angle stays > 115°)',
    ],
    wrongDemoLabel: 'Back leaning too far forward',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, K, A])) {
        return idleResult('Step back into side view so shoulder, hip, knee, and ankle show.');
      }

      const kneeAngle = calculateAngle(lm[H], lm[K], lm[A]);
      const torsoLean = angleFromVertical(lm[H], lm[S]);
      const hipWidth = Math.abs(lm[LANDMARKS.LEFT_HIP].x - lm[LANDMARKS.RIGHT_HIP].x);
      const kneeWidth = Math.abs(lm[LANDMARKS.LEFT_KNEE].x - lm[LANDMARKS.RIGHT_KNEE].x);
      const ankleWidth = Math.abs(lm[LANDMARKS.LEFT_ANKLE].x - lm[LANDMARKS.RIGHT_ANKLE].x);
      const isFrontFacing = hipWidth > 0.11;
      const torsoHeight = Math.max(Math.abs(lm[H].y - lm[S].y), 0.06);
      const thighVerticalRatio = Math.max(0, lm[K].y - lm[H].y) / torsoHeight;
      // Front-view camera foreshortens 2D knee angle; estimate real bend via thigh vertical compression
      const effectiveKneeAngle =
        isFrontFacing && thighVerticalRatio < 0.72
          ? Math.min(kneeAngle, Math.round(68 + (thighVerticalRatio / 0.72) * 70))
          : kneeAngle;

      // Only check valgus when facing camera clearly and knees cave noticeably narrower than hips & ankles
      const frontViewValgus =
        isFrontFacing &&
        effectiveKneeAngle < 135 &&
        kneeWidth < hipWidth * 0.72 &&
        kneeWidth < ankleWidth * 0.68;

      if (frontViewValgus) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Knees caving inward',
          cue: 'Push both knees outward in line with your toes.',
          phase: 'down',
          primaryAngle: effectiveKneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Angle', angle: effectiveKneeAngle, targetRange: '70°–110° bottom', isOk: true },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 42°', isOk: torsoLean <= 42 },
          ],
          flaggedJoints: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
          goodJoints: [S, H],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (torsoLean > 42) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Chest collapsing forward',
          cue: 'Keep your chest proud and look forward! Sit hips back instead of bending at the waist.',
          phase: effectiveKneeAngle < 130 ? 'down' : 'up',
          primaryAngle: effectiveKneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Angle', angle: effectiveKneeAngle, targetRange: '70°–110° bottom', isOk: effectiveKneeAngle <= 112 },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 42°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [K],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = effectiveKneeAngle <= 112 && effectiveKneeAngle >= 45;
      const isReset = effectiveKneeAngle >= 155;

      if (effectiveKneeAngle > 112 && effectiveKneeAngle < 138) {
        return {
          formStatus: 'warning',
          headline: 'Go Deeper: Lower hips toward parallel',
          cue: 'Bend knees slightly deeper until thighs are nearly parallel to the floor.',
          phase: 'down',
          primaryAngle: effectiveKneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Angle', angle: effectiveKneeAngle, targetRange: '70°–110° bottom', isOk: false },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 42°', isOk: true },
          ],
          flaggedJoints: [K],
          goodJoints: [S, H],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: isBottom
          ? 'Correct Form: Great squat depth!'
          : isReset
          ? 'Standing Tall: Ready for next squat'
          : 'Smooth descent — knees tracking well',
        cue: isBottom ? 'Drive through your heels to stand back up.' : 'Keep weight balanced across mid-foot.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: effectiveKneeAngle,
        secondaryAngle: torsoLean,
        readouts: [
          { label: 'Knee Angle', angle: effectiveKneeAngle, targetRange: '70°–165°', isOk: true },
          { label: 'Torso Lean', angle: torsoLean, targetRange: '< 42°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, K, A],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const hipDrop = wave * 0.18;
      const hipBack = wave * 0.08;
      const badForwardLean = simulateError ? wave * 0.17 : wave * 0.03;

      lm[LANDMARKS.NOSE] = { x: 0.50 - badForwardLean, y: 0.16 + hipDrop * 0.9, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.53 - badForwardLean, y: 0.27 + hipDrop * 0.85, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.47 - badForwardLean, y: 0.27 + hipDrop * 0.85, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.56 - wave * 0.09, y: 0.39 + hipDrop * 0.4, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.44 - wave * 0.09, y: 0.39 + hipDrop * 0.4, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.57 - wave * 0.15, y: 0.51 - wave * 0.10, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.43 - wave * 0.15, y: 0.51 - wave * 0.10, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.54 + hipBack, y: 0.53 + hipDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.46 + hipBack, y: 0.53 + hipDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.52 - wave * 0.07, y: 0.72 + wave * 0.02, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.46 - wave * 0.07, y: 0.72 + wave * 0.02, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'forward-lunge',
    name: 'Forward Lunge',
    category: 'lower',
    categoryLabel: 'Lower Body',
    difficulty: 'Intermediate',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 10,
    unit: 'reps',
    targetMuscles: 'Quads · Glutes · Balance',
    setupTip: 'Stand sideways so both legs are visible as you step forward into a lunge.',
    thresholdsSummary: [
      'Front Knee Angle: 80°–105° at bottom',
      'Standing Reset: Both knees > 158°',
      'Torso Lean: < 22° from vertical',
    ],
    commonMistakes: [
      'Leaning chest heavily onto the front thigh',
      'Not bending the lunge knee deep enough',
    ],
    wrongDemoLabel: 'Leaning torso forward over front knee',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const LK = LANDMARKS.LEFT_KNEE;
      const RK = LANDMARKS.RIGHT_KNEE;

      if (!areLandmarksVisible(lm, [S, H, LK, RK, LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE])) {
        return idleResult('Stand sideways with both legs visible.');
      }

      const lKnee = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LK], lm[LANDMARKS.LEFT_ANKLE]);
      const rKnee = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[RK], lm[LANDMARKS.RIGHT_ANKLE]);
      const activeKnee = Math.min(lKnee, rKnee);
      const torsoLean = angleFromVertical(lm[H], lm[S]);

      if (torsoLean > 24) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep torso upright',
          cue: 'Lift your chest straight up! Drop straight down instead of leaning forward.',
          phase: 'down',
          primaryAngle: activeKnee,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Front Knee', angle: activeKnee, targetRange: '80°–105°', isOk: activeKnee <= 108 },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 22°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [LK, RK],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = activeKnee <= 105;
      const isReset = lKnee >= 150 && rKnee >= 150;

      return {
        formStatus: 'correct',
        headline: isBottom ? 'Correct Form: Solid 90° lunge!' : 'Good posture — step smoothly',
        cue: isBottom ? 'Push off front heel to return to standing.' : 'Keep front knee stacked above your ankle.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: activeKnee,
        secondaryAngle: torsoLean,
        readouts: [
          { label: 'Front Knee', angle: activeKnee, targetRange: '80°–105° bottom', isOk: true },
          { label: 'Torso Lean', angle: torsoLean, targetRange: '< 22°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, LK, RK],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const drop = wave * 0.17;
      const badLean = simulateError ? wave * 0.14 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.50 - badLean, y: 0.16 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.52 - badLean, y: 0.27 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.48 - badLean, y: 0.27 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.52, y: 0.53 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.48, y: 0.53 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.51 - wave * 0.11, y: 0.72, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.51 - wave * 0.12, y: 0.90, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.48 + wave * 0.10, y: 0.72 + drop * 0.8, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.48 + wave * 0.19, y: 0.90, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'sumo-squat',
    name: 'Sumo Squat',
    category: 'lower',
    categoryLabel: 'Lower Body',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Inner Thighs · Quads · Glutes',
    setupTip: 'Face the camera with feet set wide (1.5× shoulder width) and toes turned slightly out.',
    thresholdsSummary: [
      'Knee Bend: < 110° at bottom',
      'Wide Stance: Ankle distance > 1.4× hip width',
      'Standing Reset: Knee angle > 158°',
    ],
    commonMistakes: [
      'Knees caving inward toward each other',
      'Stance too narrow for a sumo squat',
    ],
    wrongDemoLabel: 'Knees caving inward (valgus)',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
          LANDMARKS.LEFT_KNEE,
          LANDMARKS.RIGHT_KNEE,
          LANDMARKS.LEFT_ANKLE,
          LANDMARKS.RIGHT_ANKLE,
        ])
      ) {
        return idleResult('Face the camera with hips, knees, and ankles visible.');
      }

      const lKnee = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE], lm[LANDMARKS.LEFT_ANKLE]);
      const rKnee = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE], lm[LANDMARKS.RIGHT_ANKLE]);
      const avgKnee = Math.round((lKnee + rKnee) / 2);

      const kneeWidth = distance2D(lm[LANDMARKS.LEFT_KNEE], lm[LANDMARKS.RIGHT_KNEE]);
      const ankleWidth = distance2D(lm[LANDMARKS.LEFT_ANKLE], lm[LANDMARKS.RIGHT_ANKLE]);
      const kneesCaving = kneeWidth < ankleWidth * 0.75 && avgKnee < 140;

      if (kneesCaving) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Knees caving inward',
          cue: 'Push your knees outward in line with your toes to protect knee joints.',
          phase: 'down',
          primaryAngle: avgKnee,
          readouts: [
            { label: 'Avg Knee Angle', angle: avgKnee, targetRange: '80°–110°', isOk: true },
          ],
          flaggedJoints: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
          goodJoints: [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = avgKnee <= 112;
      const isReset = avgKnee >= 158;

      return {
        formStatus: 'correct',
        headline: isBottom ? 'Correct Form: Wide sumo depth!' : 'Knees aligned over toes — drop straight down',
        cue: isBottom ? 'Squeeze glutes as you stand tall.' : 'Keep chest lifted and heels planted.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: avgKnee,
        readouts: [
          { label: 'Avg Knee Angle', angle: avgKnee, targetRange: '80°–110° bottom', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE, LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const drop = wave * 0.185;

      lm[LANDMARKS.NOSE].y += drop * 0.9;
      lm[LANDMARKS.LEFT_SHOULDER].y += drop * 0.9;
      lm[LANDMARKS.RIGHT_SHOULDER].y += drop * 0.9;
      lm[LANDMARKS.LEFT_HIP].y += drop;
      lm[LANDMARKS.RIGHT_HIP].y += drop;
      lm[LANDMARKS.LEFT_ANKLE].x = 0.66;
      lm[LANDMARKS.RIGHT_ANKLE].x = 0.34;
      const kneeInward = simulateError ? wave * 0.14 : -wave * 0.03;
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.63 - kneeInward, y: 0.72 + drop * 0.14, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.37 + kneeInward, y: 0.72 + drop * 0.14, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'calf-raise',
    name: 'Standing Calf Raise',
    category: 'lower',
    categoryLabel: 'Lower Body',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 15,
    unit: 'reps',
    targetMuscles: 'Gastrocnemius · Soleus · Ankle Stability',
    setupTip: 'Stand sideways in full-body view. Push up onto the balls of your feet without bending your knees.',
    thresholdsSummary: [
      'Knee Straightness: > 160° throughout rep',
      'Heel Lift: Ankle–hip vertical rise detected',
      'Torso Posture: Upright (< 15° lean)',
    ],
    commonMistakes: [
      'Bending knees to bounce upward instead of isolating calves',
      'Leaning torso forward during the raise',
    ],
    wrongDemoLabel: 'Bending knees while raising',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, K, A])) {
        return idleResult('Stand sideways with full body from head to ankles visible.');
      }

      const kneeAngle = calculateAngle(lm[H], lm[K], lm[A]);
      const torsoLean = angleFromVertical(lm[H], lm[S]);
      // Ankle-to-hip lift ratio compares ankle Y height relative to standing frame
      const liftScore = Math.round((0.90 - lm[A].y) * 1000);

      if (torsoLean > 18) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep torso upright',
          cue: 'Stand straight and lift directly up through your toes without leaning forward.',
          phase: 'up',
          primaryAngle: kneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Straightness', angle: kneeAngle, targetRange: '160°–180°', isOk: kneeAngle >= 156 },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 15°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [K],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (kneeAngle < 156) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep your knees straight',
          cue: 'Do not bend your knees to bounce! Push straight up through your big toes.',
          phase: 'up',
          primaryAngle: kneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Straightness', angle: kneeAngle, targetRange: '160°–180°', isOk: false },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 15°', isOk: torsoLean < 15 },
          ],
          flaggedJoints: [K],
          goodJoints: [A],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = lm[A].y <= 0.855;
      const isReset = lm[A].y >= 0.885;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Full calf raise peak!' : 'Straight legs — press high onto toes',
        cue: isPeak ? 'Pause 1 second at the top, then lower heels slowly.' : 'Keep ankles aligned straight.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: kneeAngle,
        secondaryAngle: Math.max(0, liftScore),
        readouts: [
          { label: 'Knee Straightness', angle: kneeAngle, targetRange: '160°–180°', isOk: true },
          { label: 'Torso Lean', angle: torsoLean, targetRange: '< 15°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, K, A],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const rise = wave * 0.055;
      const kneeBend = simulateError ? wave * 0.08 : 0;

      lm[LANDMARKS.NOSE].y -= rise;
      lm[LANDMARKS.LEFT_SHOULDER].y -= rise;
      lm[LANDMARKS.RIGHT_SHOULDER].y -= rise;
      lm[LANDMARKS.LEFT_HIP].y -= rise;
      lm[LANDMARKS.RIGHT_HIP].y -= rise;
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.55 - kneeBend, y: 0.72 - rise, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.45 - kneeBend, y: 0.72 - rise, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE].y = 0.90 - rise;
      lm[LANDMARKS.RIGHT_ANKLE].y = 0.90 - rise;
      return lm;
    },
  },

  {
    id: 'wall-sit',
    name: 'Wall Sit Hold',
    category: 'lower',
    categoryLabel: 'Lower Body',
    difficulty: 'Intermediate',
    cameraView: 'Side View',
    isHold: true,
    defaultTarget: 25,
    unit: 'sec',
    targetMuscles: 'Quadriceps · Glutes · Isometric Endurance',
    setupTip: 'Slide your back down a wall in side view until thighs are parallel to the floor (90° knees).',
    thresholdsSummary: [
      'Knee Angle: 78°–105° (thighs parallel)',
      'Back Upright: Torso lean < 16° against wall',
      'Timer Rule: Counts seconds only at 90° hold',
    ],
    commonMistakes: [
      'Sitting too high (knee angle > 115°)',
      'Leaning chest away from the wall',
    ],
    wrongDemoLabel: 'Sitting too high above 90° depth',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, K, A])) {
        return idleResult('Position camera in side view showing shoulder, hip, knee, and ankle.');
      }

      const kneeAngle = calculateAngle(lm[H], lm[K], lm[A]);
      const torsoLean = angleFromVertical(lm[H], lm[S]);

      if (torsoLean > 18) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Keep back flat against wall',
          cue: 'Press your shoulders and lower back upright instead of leaning forward.',
          phase: 'hold',
          primaryAngle: kneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Angle', angle: kneeAngle, targetRange: '80°–105°', isOk: kneeAngle <= 108 },
            { label: 'Back Upright', angle: torsoLean, targetRange: '< 16°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [K],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      if (kneeAngle > 110) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Slide lower to 90° knees',
          cue: 'Drop your hips down until thighs are parallel to the floor.',
          phase: 'hold',
          primaryAngle: kneeAngle,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Angle', angle: kneeAngle, targetRange: '80°–105°', isOk: false },
            { label: 'Back Upright', angle: torsoLean, targetRange: '< 16°', isOk: true },
          ],
          flaggedJoints: [K],
          goodJoints: [S, H],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: 'Correct Form: 90° wall sit — timer running!',
        cue: 'Keep weight in your heels and breathe steadily.',
        phase: 'hold',
        primaryAngle: kneeAngle,
        secondaryAngle: torsoLean,
        readouts: [
          { label: 'Knee Angle', angle: kneeAngle, targetRange: '80°–105°', isOk: true },
          { label: 'Back Upright', angle: torsoLean, targetRange: '< 16°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, K, A],
        isValidBottomOrPeak: false,
        isValidReset: false,
        isHoldCorrect: true,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const breath = Math.sin(progress * Math.PI * 2) * 0.005;
      const hipY = simulateError ? 0.56 : 0.69;

      lm[LANDMARKS.NOSE] = { x: 0.66, y: hipY - 0.34 + breath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.66, y: hipY - 0.24 + breath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.66, y: hipY - 0.24 + breath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.61, y: hipY - 0.12, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.53, y: hipY - 0.08, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.65, y: hipY, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.65, y: hipY, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.44, y: 0.70, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.44, y: 0.70, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.44, y: 0.90, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.44, y: 0.90, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  // =========================================================================
  // 4. CORE
  // =========================================================================
  {
    id: 'plank',
    name: 'Forearm / High Plank',
    category: 'core',
    categoryLabel: 'Core',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: true,
    defaultTarget: 20,
    unit: 'sec',
    targetMuscles: 'Rectus Abdominis · Transverse Core · Shoulders',
    setupTip: 'Hold a plank sideways to the camera. Timer only counts seconds while your back line is straight!',
    thresholdsSummary: [
      'Body Alignment (Shoulder–Hip–Ankle): 162°–195°',
      'Timer Rule: Counts only during Correct Form',
    ],
    commonMistakes: [
      'Lower back sagging downward (angle < 160°)',
      'Hips lifting high into a triangle/pike',
    ],
    wrongDemoLabel: 'Hips sagging downward',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, A])) {
        return idleResult('Lie in side view so shoulder, hip, and ankle are clearly visible.');
      }

      const shoulderWidth = Math.max(
        distance2D(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.RIGHT_SHOULDER]),
        0.04
      );
      const torsoY = Math.abs(lm[S].y - lm[H].y);
      const torsoX = Math.abs(lm[S].x - lm[H].x);
      const bodyLine = calculateAngle(lm[S], lm[H], lm[A]);
      if (torsoY > torsoX * 1.45 && torsoY > shoulderWidth * 1.0 && lm[S].y < lm[H].y - 0.14) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Get down into Plank position',
          cue: 'Hold your body horizontally off the floor on forearms or hands.',
          phase: 'hold',
          primaryAngle: bodyLine,
          readouts: [{ label: 'Spine Alignment', angle: bodyLine, targetRange: '162°–180° horizontal', isOk: false }],
          flaggedJoints: [S, H],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      const midY = (lm[S].y + lm[A].y) / 2;
      const hipSagging = lm[H].y > midY + 0.05 && bodyLine < 162;
      const hipPiking = lm[H].y < midY - 0.05 && bodyLine < 162;

      if (hipSagging) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Hips are sagging',
          cue: 'Tuck your tailbone and squeeze your abs to lift hips into a straight line.',
          phase: 'hold',
          primaryAngle: bodyLine,
          readouts: [{ label: 'Spine Alignment', angle: bodyLine, targetRange: '162°–180°', isOk: false }],
          flaggedJoints: [H],
          goodJoints: [S, A],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      if (hipPiking) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Hips raised too high',
          cue: 'Lower your hips slightly until your back is flat like a tabletop.',
          phase: 'hold',
          primaryAngle: bodyLine,
          readouts: [{ label: 'Spine Alignment', angle: bodyLine, targetRange: '162°–180°', isOk: false }],
          flaggedJoints: [H],
          goodJoints: [S, A],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: 'Correct Form: Straight plank — timer running!',
        cue: 'Breathe steadily and keep shoulders pressed away from the floor.',
        phase: 'hold',
        primaryAngle: bodyLine,
        readouts: [{ label: 'Spine Alignment', angle: bodyLine, targetRange: '162°–180°', isOk: true }],
        flaggedJoints: [],
        goodJoints: [S, H, A],
        isValidBottomOrPeak: false,
        isValidReset: false,
        isHoldCorrect: true,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const microBreath = Math.sin(progress * Math.PI * 2) * 0.008;
      const sag = simulateError ? 0.14 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.21, y: 0.50 + microBreath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.29, y: 0.54 + microBreath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.29, y: 0.54 + microBreath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.29, y: 0.66, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.29, y: 0.66, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.23, y: 0.68, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.23, y: 0.68, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.55, y: 0.61 + sag + microBreath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.55, y: 0.61 + sag + microBreath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.70, y: 0.65 + sag * 0.35, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.70, y: 0.65 + sag * 0.35, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.85, y: 0.69, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.85, y: 0.69, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'mountain-climbers',
    name: 'Mountain Climbers',
    category: 'core',
    categoryLabel: 'Core',
    difficulty: 'Intermediate',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 16,
    unit: 'reps',
    targetMuscles: 'Lower Abs · Hip Flexors · Shoulders',
    setupTip: 'Start in a high plank facing sideways. Drive one knee at a time toward your chest.',
    thresholdsSummary: [
      'Knee Drive: Hip-Knee flexion < 90°',
      'Reset Leg Extension: > 150°',
      'Plank Back Check: Shoulders stay over wrists',
    ],
    commonMistakes: [
      'Bouncing hips high up in the air while switching legs',
      'Not pulling the knee far enough forward',
    ],
    wrongDemoLabel: 'Hips bouncing too high',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const LK = LANDMARKS.LEFT_KNEE;
      const RK = LANDMARKS.RIGHT_KNEE;

      if (!areLandmarksVisible(lm, [S, H, LK, RK])) {
        return idleResult('Position yourself sideways in high plank.');
      }

      const leftDrive = calculateAngle(lm[S], lm[H], lm[LK]);
      const rightDrive = calculateAngle(lm[S], lm[H], lm[RK]);
      const minDrive = Math.min(leftDrive, rightDrive);
      const maxExtend = Math.max(leftDrive, rightDrive);

      const hipTooHigh = lm[H].y < lm[S].y - 0.05;

      if (hipTooHigh) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Hips bouncing too high',
          cue: 'Keep hips low in a plank line while driving knees forward.',
          phase: 'up',
          primaryAngle: minDrive,
          readouts: [{ label: 'Knee Drive Angle', angle: minDrive, targetRange: '< 92° drive', isOk: false }],
          flaggedJoints: [H],
          goodJoints: [S],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = minDrive <= 92;
      const isReset = minDrive >= 140 && maxExtend >= 152;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Strong knee drive!' : 'Steady plank — alternate knees quickly',
        cue: isPeak ? 'Kick back to plank and drive the opposite knee.' : 'Keep hands directly under shoulders.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: minDrive,
        readouts: [{ label: 'Knee Drive Angle', angle: minDrive, targetRange: '60°–92° drive', isOk: true }],
        flaggedJoints: [],
        goodJoints: [S, H, LK, RK],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const hipPike = simulateError ? -0.14 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.21, y: 0.45, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.28, y: 0.49, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.28, y: 0.49, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.28, y: 0.61, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.28, y: 0.61, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.27, y: 0.73, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.27, y: 0.73, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.55, y: 0.58 + hipPike, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.55, y: 0.58 + hipPike, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.70 - wave * 0.26, y: 0.65 - wave * 0.05, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.85 - wave * 0.25, y: 0.73, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.70, y: 0.65, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.85, y: 0.73, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'bicycle-crunch',
    name: 'Standing Bicycle Crunch',
    category: 'core',
    categoryLabel: 'Core',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 14,
    unit: 'reps',
    targetMuscles: 'Obliques · Upper & Lower Abs',
    setupTip: 'Stand facing camera with hands behind ears. Bring opposite elbow toward lifted knee.',
    thresholdsSummary: [
      'Crunch Knee Lift: Hip angle < 95°',
      'Standing Reset: Both hips > 152°',
      'Torso Twist: Elbow moves toward opposite knee',
    ],
    commonMistakes: [
      'Pulling head forward without lifting the knee high',
      'Using momentum without twisting through the core',
    ],
    wrongDemoLabel: 'Shallow crunch — knee barely lifted',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_ELBOW,
          LANDMARKS.RIGHT_ELBOW,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
          LANDMARKS.LEFT_KNEE,
          LANDMARKS.RIGHT_KNEE,
        ])
      ) {
        return idleResult('Face the camera with elbows, hips, and knees visible.');
      }

      const lHip = calculateAngle(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE]);
      const rHip = calculateAngle(lm[LANDMARKS.RIGHT_SHOULDER], lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE]);
      const minHip = Math.min(lHip, rHip);

      const leftCrunchDist = distance2D(lm[LANDMARKS.RIGHT_ELBOW], lm[LANDMARKS.LEFT_KNEE]);
      const rightCrunchDist = distance2D(lm[LANDMARKS.LEFT_ELBOW], lm[LANDMARKS.RIGHT_KNEE]);
      const bestDist = Math.min(leftCrunchDist, rightCrunchDist);

      const isPeak = minHip <= 96 && bestDist < 0.34;
      const isReset = lHip >= 152 && rHip >= 152;

      if (minHip > 98 && minHip < 130 && bestDist > 0.38) {
        return {
          formStatus: 'warning',
          headline: 'Lift Knee Higher: Twist elbow toward knee',
          cue: 'Drive your knee up past hip level while twisting your opposite elbow toward it.',
          phase: 'up',
          primaryAngle: minHip,
          readouts: [{ label: 'Crunch Hip Angle', angle: minHip, targetRange: '< 95° peak', isOk: false }],
          flaggedJoints: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Full oblique crunch!' : 'Good control — rotate chest toward knee',
        cue: isPeak ? 'Return foot down and switch to the other side.' : 'Keep elbows wide at the start of each rep.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: minHip,
        readouts: [{ label: 'Crunch Hip Angle', angle: minHip, targetRange: '< 95° peak', isOk: true }],
        flaggedJoints: [],
        goodJoints: [LANDMARKS.LEFT_ELBOW, LANDMARKS.RIGHT_ELBOW, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const lift = simulateError ? wave * 0.08 : wave * 0.21;

      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.63, y: 0.22, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.56, y: 0.17, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.37 + wave * 0.12, y: 0.22 + wave * 0.17, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.44 + wave * 0.06, y: 0.17 + wave * 0.10, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.55 - wave * 0.04, y: 0.72 - lift, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.55, y: 0.90 - lift, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'side-plank',
    name: 'Side Plank Hold',
    category: 'core',
    categoryLabel: 'Core',
    difficulty: 'Intermediate',
    cameraView: 'Front View',
    isHold: true,
    defaultTarget: 20,
    unit: 'sec',
    targetMuscles: 'Obliques · Lateral Core · Hip Abductors',
    setupTip: 'Hold a side plank facing the camera so your shoulder, hip, and ankle form one straight diagonal line.',
    thresholdsSummary: [
      'Body Line (Shoulder–Hip–Ankle): 160°–195°',
      'Timer Rule: Counts seconds only while hips stay lifted',
    ],
    commonMistakes: [
      'Letting bottom hip drop toward the floor',
      'Over-arching hips up too high',
    ],
    wrongDemoLabel: 'Bottom hip sagging toward floor',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, A])) {
        return idleResult('Face the camera in a side plank showing shoulder, hip, and ankle.');
      }

      const shoulderWidth = Math.max(
        distance2D(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.RIGHT_SHOULDER]),
        0.04
      );
      const torsoY = Math.abs(lm[S].y - lm[H].y);
      const torsoX = Math.abs(lm[S].x - lm[H].x);
      const lineAngle = calculateAngle(lm[S], lm[H], lm[A]);
      if (torsoY > torsoX * 1.45 && torsoY > shoulderWidth * 1.0 && lm[S].y < lm[H].y - 0.14) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Get into Side Plank on floor',
          cue: 'Lie sideways supported by one forearm with hips lifted off the mat.',
          phase: 'hold',
          primaryAngle: lineAngle,
          readouts: [{ label: 'Side Line Angle', angle: lineAngle, targetRange: '160°–180° horizontal', isOk: false }],
          flaggedJoints: [S, H],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      if (lineAngle < 160) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Hips are dropping',
          cue: 'Push your bottom forearm into the floor and lift your hips into a straight line.',
          phase: 'hold',
          primaryAngle: lineAngle,
          readouts: [{ label: 'Side Line Angle', angle: lineAngle, targetRange: '160°–180°', isOk: false }],
          flaggedJoints: [H],
          goodJoints: [S, A],
          isValidBottomOrPeak: false,
          isValidReset: false,
          isHoldCorrect: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: 'Correct Form: Strong side plank — timer running!',
        cue: 'Keep chest open and stack top hip directly above bottom hip.',
        phase: 'hold',
        primaryAngle: lineAngle,
        readouts: [{ label: 'Side Line Angle', angle: lineAngle, targetRange: '160°–180°', isOk: true }],
        flaggedJoints: [],
        goodJoints: [S, H, A],
        isValidBottomOrPeak: false,
        isValidReset: false,
        isHoldCorrect: true,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const breath = Math.sin(progress * Math.PI * 2) * 0.006;
      const hipDrop = simulateError ? 0.13 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.25, y: 0.44 + breath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.31, y: 0.50 + breath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.31, y: 0.46 + breath, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.31, y: 0.65, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.23, y: 0.69, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.31, y: 0.37, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.31, y: 0.26, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.56, y: 0.60 + hipDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.56, y: 0.58 + hipDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.70, y: 0.66 + hipDrop * 0.35, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.70, y: 0.64 + hipDrop * 0.35, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.84, y: 0.72, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.84, y: 0.70, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'side-bend',
    name: 'Standing Side Bend',
    category: 'core',
    categoryLabel: 'Core',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Obliques · Waist · Quadratus Lumborum',
    setupTip: 'Stand facing the camera with feet shoulder-width apart and slide one hand down your thigh.',
    thresholdsSummary: [
      'Lateral Bend: Torso angle 16°–34° to the side',
      'Upright Reset: Torso angle < 7°',
      'Hip Alignment: Keep hips level without shifting sideways',
    ],
    commonMistakes: [
      'Over-bending past 38° and straining lower back',
      'Barely tilting sideways (< 12°)',
    ],
    wrongDemoLabel: 'Over-bending spine too sharply (> 38°)',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
        ])
      ) {
        return idleResult('Face the camera with both shoulders and hips visible.');
      }

      const shoulderMid = {
        x: (lm[LANDMARKS.LEFT_SHOULDER].x + lm[LANDMARKS.RIGHT_SHOULDER].x) / 2,
        y: (lm[LANDMARKS.LEFT_SHOULDER].y + lm[LANDMARKS.RIGHT_SHOULDER].y) / 2,
        z: 0,
      };
      const hipMid = {
        x: (lm[LANDMARKS.LEFT_HIP].x + lm[LANDMARKS.RIGHT_HIP].x) / 2,
        y: (lm[LANDMARKS.LEFT_HIP].y + lm[LANDMARKS.RIGHT_HIP].y) / 2,
        z: 0,
      };

      const sideTilt = angleFromVertical(hipMid, shoulderMid);

      if (sideTilt > 38) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Bending too far sideways',
          cue: 'Limit your side crunch to a controlled 20°–32° tilt to protect your lower spine.',
          phase: 'down',
          primaryAngle: sideTilt,
          readouts: [{ label: 'Side Bend Angle', angle: sideTilt, targetRange: '16°–34° peak', isOk: false }],
          flaggedJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER, LANDMARKS.LEFT_HIP],
          goodJoints: [],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = sideTilt >= 16 && sideTilt <= 36;
      const isReset = sideTilt <= 7;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Clean oblique side bend!' : 'Stand tall — glide straight sideways',
        cue: isPeak ? 'Pull back upright using your opposite oblique.' : 'Keep chest open facing forward.',
        phase: isPeak ? 'down' : 'up',
        primaryAngle: sideTilt,
        readouts: [{ label: 'Side Bend Angle', angle: sideTilt, targetRange: '16°–34° peak', isOk: true }],
        flaggedJoints: [],
        goodJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER, LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const shiftX = simulateError ? wave * 0.21 : wave * 0.11;

      lm[LANDMARKS.NOSE].x += shiftX * 1.1;
      lm[LANDMARKS.LEFT_SHOULDER].x += shiftX;
      lm[LANDMARKS.RIGHT_SHOULDER].x += shiftX;
      lm[LANDMARKS.LEFT_SHOULDER].y += wave * 0.04;
      lm[LANDMARKS.RIGHT_SHOULDER].y -= wave * 0.02;
      lm[LANDMARKS.LEFT_ELBOW].x += shiftX * 0.8;
      lm[LANDMARKS.LEFT_WRIST].x += shiftX * 0.6;
      lm[LANDMARKS.LEFT_WRIST].y += wave * 0.09;
      return lm;
    },
  },

  // =========================================================================
  // 5. GLUTES
  // =========================================================================
  {
    id: 'glute-bridge',
    name: 'Glute Bridge',
    category: 'glutes',
    categoryLabel: 'Glutes',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Gluteus Maximus · Hamstrings',
    setupTip: 'Lie on your back sideways to the camera with knees bent and feet flat on the floor.',
    thresholdsSummary: [
      'Top Extension (Shoulder–Hip–Knee): 162°–180°',
      'Bottom Reset: Hip angle < 135°',
      'Knee Angle: 75°–110° (feet planted close to hips)',
    ],
    commonMistakes: [
      'Not lifting hips all the way into a straight shoulder-hip-knee bridge',
      'Placing feet too far away from hips',
    ],
    wrongDemoLabel: 'Partial lift — hips stopping too low',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, K, A])) {
        return idleResult('Lie sideways so shoulder, hip, knee, and ankle show clearly.');
      }

      const hipAngle = calculateAngle(lm[S], lm[H], lm[K]);
      const kneeAngle = calculateAngle(lm[H], lm[K], lm[A]);

      if (kneeAngle > 125) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Feet are too far away',
          cue: 'Walk your heels closer to your glutes so your shins are nearly vertical at the top.',
          phase: 'up',
          primaryAngle: hipAngle,
          secondaryAngle: kneeAngle,
          readouts: [
            { label: 'Hip Extension', angle: hipAngle, targetRange: '162°–180° top', isOk: hipAngle >= 162 },
            { label: 'Knee Angle', angle: kneeAngle, targetRange: '75°–115°', isOk: false },
          ],
          flaggedJoints: [K, A],
          goodJoints: [H],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = hipAngle >= 160;
      const isReset = hipAngle <= 138;

      if (hipAngle > 138 && hipAngle < 158) {
        return {
          formStatus: 'warning',
          headline: 'Lift Higher: Squeeze glutes to finish bridge',
          cue: 'Drive through your heels until shoulder, hip, and knee form a straight line.',
          phase: 'up',
          primaryAngle: hipAngle,
          secondaryAngle: kneeAngle,
          readouts: [
            { label: 'Hip Extension', angle: hipAngle, targetRange: '160°–180° top', isOk: false },
            { label: 'Knee Angle', angle: kneeAngle, targetRange: '75°–115°', isOk: true },
          ],
          flaggedJoints: [H],
          goodJoints: [S, K],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Full glute bridge lockout!' : 'Lower hips slowly to start next rep',
        cue: isPeak ? 'Squeeze glutes for 1 second without arching lower back.' : 'Push through heels, not toes.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: hipAngle,
        secondaryAngle: kneeAngle,
        readouts: [
          { label: 'Hip Extension', angle: hipAngle, targetRange: '160°–180° top', isOk: true },
          { label: 'Knee Angle', angle: kneeAngle, targetRange: '75°–115°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, K, A],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const lift = simulateError ? wave * 0.07 : wave * 0.19;

      // Lying supine in side view (head on left, feet on right)
      lm[LANDMARKS.NOSE] = { x: 0.22, y: 0.72, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.31, y: 0.74, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.31, y: 0.74, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.42, y: 0.76, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.42, y: 0.76, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.52, y: 0.77, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.52, y: 0.77, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.54, y: 0.75 - lift, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.54, y: 0.75 - lift, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.72, y: 0.55, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.72, y: 0.55, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: simulateError ? 0.88 : 0.76, y: 0.77, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: simulateError ? 0.88 : 0.76, y: 0.77, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'donkey-kick',
    name: 'Donkey Kick',
    category: 'glutes',
    categoryLabel: 'Glutes',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Glutes · Hamstrings',
    setupTip: 'Start on hands and knees in side view. Kick one heel up toward the ceiling while keeping your back flat.',
    thresholdsSummary: [
      'Peak Kick (Shoulder–Hip–Knee): > 140°',
      'Reset Knee Return: < 95°',
      'Lower Back Stability: Avoid arching spine',
    ],
    commonMistakes: [
      'Swinging the leg so high that the lower back arches deeply',
      'Only kicking halfway up',
    ],
    wrongDemoLabel: 'Incomplete kick height',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;
      const K = side === 'left' ? LANDMARKS.LEFT_KNEE : LANDMARKS.RIGHT_KNEE;
      const A = side === 'left' ? LANDMARKS.LEFT_ANKLE : LANDMARKS.RIGHT_ANKLE;

      if (!areLandmarksVisible(lm, [S, H, K, A])) {
        return idleResult('Position yourself sideways on hands and knees.');
      }

      const hipKickAngle = calculateAngle(lm[S], lm[H], lm[K]);
      const kneeAngle = calculateAngle(lm[H], lm[K], lm[A]);

      if (lm[H].y > lm[S].y + 0.09) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Lower back arching',
          cue: 'Brace your abs and keep your hips level with your shoulders.',
          phase: 'up',
          primaryAngle: hipKickAngle,
          readouts: [{ label: 'Hip Kick Angle', angle: hipKickAngle, targetRange: '140°–170°', isOk: false }],
          flaggedJoints: [S, H],
          goodJoints: [K],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      if (hipKickAngle > 105 && hipKickAngle < 135) {
        return {
          formStatus: 'warning',
          headline: 'Kick Slightly Higher: Engage glutes at top',
          cue: 'Press your heel smoothly upward until thigh aligns with your torso.',
          phase: 'up',
          primaryAngle: hipKickAngle,
          readouts: [{ label: 'Hip Kick Angle', angle: hipKickAngle, targetRange: '140°–170°', isOk: false }],
          flaggedJoints: [H, K],
          goodJoints: [S],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = hipKickAngle >= 138;
      const isReset = hipKickAngle <= 98;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Strong glute kickback!' : 'Flat back — drive heel up cleanly',
        cue: isPeak ? 'Lower knee back under hip with control.' : 'Keep core tight so lower back stays flat.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: hipKickAngle,
        secondaryAngle: kneeAngle,
        readouts: [{ label: 'Hip Kick Angle', angle: hipKickAngle, targetRange: '90°–165°', isOk: true }],
        flaggedJoints: [],
        goodJoints: [S, H, K, A],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const kick = simulateError ? wave * 0.08 : wave * 0.22;

      lm[LANDMARKS.NOSE] = { x: 0.24, y: 0.45, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.32, y: 0.50, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.32, y: 0.50, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.32, y: 0.63, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.32, y: 0.76, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.58, y: 0.51, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.58, y: 0.51, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.58 + kick * 0.7, y: 0.73 - kick * 1.1, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.68 + kick * 0.7, y: 0.76 - kick * 1.6, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.58, y: 0.74, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.70, y: 0.76, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'step-back-lunge',
    name: 'Reverse Glute Lunge',
    category: 'glutes',
    categoryLabel: 'Glutes',
    difficulty: 'Beginner',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 10,
    unit: 'reps',
    targetMuscles: 'Glutes · Quads · Hamstrings',
    setupTip: 'Stand sideways, step one foot back, and lower back knee gently toward the floor.',
    thresholdsSummary: [
      'Front Knee Depth: 80°–105°',
      'Standing Reset: Both knees > 158°',
      'Torso Posture: Upright (< 24° lean)',
    ],
    commonMistakes: [
      'Collapsing torso forward over the front thigh',
      'Shallow step-back without bending knees',
    ],
    wrongDemoLabel: 'Torso collapsing forward',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;

      if (!areLandmarksVisible(lm, [S, H, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE, LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE])) {
        return idleResult('Stand sideways with full legs and torso visible.');
      }

      const lKnee = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE], lm[LANDMARKS.LEFT_ANKLE]);
      const rKnee = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE], lm[LANDMARKS.RIGHT_ANKLE]);
      const minKnee = Math.min(lKnee, rKnee);
      const torsoLean = angleFromVertical(lm[H], lm[S]);

      if (torsoLean > 26) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Torso leaning too far forward',
          cue: 'Keep your shoulders tall above your hips while stepping back.',
          phase: 'down',
          primaryAngle: minKnee,
          secondaryAngle: torsoLean,
          readouts: [
            { label: 'Knee Angle', angle: minKnee, targetRange: '80°–105°', isOk: minKnee <= 108 },
            { label: 'Torso Lean', angle: torsoLean, targetRange: '< 24°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = minKnee <= 105;
      const isReset = lKnee >= 150 && rKnee >= 150;

      return {
        formStatus: 'correct',
        headline: isBottom ? 'Correct Form: Deep glute lunge!' : 'Controlled step back — stay tall',
        cue: isBottom ? 'Drive through your front heel to stand up.' : 'Keep front shin steady.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: minKnee,
        secondaryAngle: torsoLean,
        readouts: [
          { label: 'Knee Angle', angle: minKnee, targetRange: '80°–105° bottom', isOk: true },
          { label: 'Torso Lean', angle: torsoLean, targetRange: '< 24°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const drop = wave * 0.16;
      const badLean = simulateError ? wave * 0.15 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.48 - badLean, y: 0.16 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.50 - badLean, y: 0.27 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.46 - badLean, y: 0.27 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.50, y: 0.53 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.46, y: 0.53 + drop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.50 - wave * 0.11, y: 0.72, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.50 - wave * 0.11, y: 0.90, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.47 + wave * 0.11, y: 0.72 + drop * 0.85, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.47 + wave * 0.20, y: 0.90, z: 0, visibility: 0.99 };
      return lm;
    },
  },
  {
    id: 'fire-hydrant',
    name: 'Fire Hydrant',
    category: 'glutes',
    categoryLabel: 'Glutes',
    difficulty: 'Beginner',
    cameraView: 'Front View',
    isHold: false,
    defaultTarget: 12,
    unit: 'reps',
    targetMuscles: 'Gluteus Medius · Outer Hips',
    setupTip: 'Start on hands and knees facing the camera (or at 45°), then lift one bent knee out to the side.',
    thresholdsSummary: [
      'Hip Abduction Lift: Knee rises close to hip height',
      'Torso Level: Shoulders stay balanced (< 14° tilt)',
      'Reset: Knee returns underneath hip',
    ],
    commonMistakes: [
      'Tilting torso heavily to the opposite side to lift higher',
      'Tiny lift without opening the hip joint',
    ],
    wrongDemoLabel: 'Leaning torso sideways to cheat the lift',
    evaluate: (lm) => {
      if (
        !areLandmarksVisible(lm, [
          LANDMARKS.LEFT_SHOULDER,
          LANDMARKS.RIGHT_SHOULDER,
          LANDMARKS.LEFT_HIP,
          LANDMARKS.RIGHT_HIP,
          LANDMARKS.LEFT_KNEE,
          LANDMARKS.RIGHT_KNEE,
        ])
      ) {
        return idleResult('Face the camera on hands and knees with shoulders, hips, and knees visible.');
      }

      const lAbduct = calculateAngle(lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE]);
      const rAbduct = calculateAngle(lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE]);
      const maxAbduct = Math.max(lAbduct, rAbduct);

      const shoulderWidth = Math.max(
        distance2D(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.RIGHT_SHOULDER]),
        0.04
      );
      const shoulderTilt = Math.round(
        Math.atan(Math.abs(lm[LANDMARKS.LEFT_SHOULDER].y - lm[LANDMARKS.RIGHT_SHOULDER].y) / shoulderWidth) *
          (180 / Math.PI)
      );

      if (shoulderTilt > 16) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Leaning torso sideways',
          cue: 'Keep weight evenly balanced over both palms—lift only from your outer hip.',
          phase: 'up',
          primaryAngle: maxAbduct,
          secondaryAngle: shoulderTilt,
          readouts: [
            { label: 'Hip Abduction', angle: maxAbduct, targetRange: '125°–165°', isOk: true },
            { label: 'Shoulder Tilt', angle: shoulderTilt, targetRange: '< 14° level', isOk: false },
          ],
          flaggedJoints: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
          goodJoints: [LANDMARKS.LEFT_KNEE],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isPeak = maxAbduct >= 126;
      const isReset = lAbduct <= 102 && rAbduct <= 102;

      return {
        formStatus: 'correct',
        headline: isPeak ? 'Correct Form: Great outer-glute lift!' : 'Square hips — lift bent knee outward',
        cue: isPeak ? 'Lower knee slowly without touching the mat.' : 'Keep elbows locked softly under shoulders.',
        phase: isPeak ? 'up' : 'down',
        primaryAngle: maxAbduct,
        secondaryAngle: shoulderTilt,
        readouts: [
          { label: 'Hip Abduction', angle: maxAbduct, targetRange: '125°–165°', isOk: true },
          { label: 'Shoulder Tilt', angle: shoulderTilt, targetRange: '< 14° level', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
        isValidBottomOrPeak: isPeak,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const liftOut = wave * 0.16;
      const tilt = simulateError ? wave * 0.08 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.50, y: 0.25, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.58, y: 0.34 - tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.42, y: 0.34 + tilt, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.58, y: 0.66, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.42, y: 0.66, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.56, y: 0.52, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.44, y: 0.52, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.58 + liftOut, y: 0.74 - liftOut * 1.1, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.58 + liftOut, y: 0.80 - liftOut * 0.9, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.44, y: 0.74, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.44, y: 0.80, z: 0, visibility: 0.99 };
      return lm;
    },
  },

  {
    id: 'single-leg-rdl',
    name: 'Single-Leg Romanian Deadlift',
    category: 'glutes',
    categoryLabel: 'Glutes',
    difficulty: 'Intermediate',
    cameraView: 'Side View',
    isHold: false,
    defaultTarget: 10,
    unit: 'reps',
    targetMuscles: 'Glutes · Hamstrings · Balance',
    setupTip: 'Stand sideways, hinge smoothly at the hips as one leg extends straight behind you.',
    thresholdsSummary: [
      'Hip Hinge Angle: 75°–115° at bottom stretch',
      'Standing Reset: Hip angle > 160°',
      'Back Straightness: Shoulder–Hip–Lifted Ankle > 152°',
    ],
    commonMistakes: [
      'Rounding the upper back instead of hinging at the hips',
      'Dropping the back leg without reaching straight behind',
    ],
    wrongDemoLabel: 'Rounding back during hip hinge',
    evaluate: (lm) => {
      const side = pickVisibleSide(lm);
      const S = side === 'left' ? LANDMARKS.LEFT_SHOULDER : LANDMARKS.RIGHT_SHOULDER;
      const H = side === 'left' ? LANDMARKS.LEFT_HIP : LANDMARKS.RIGHT_HIP;

      if (!areLandmarksVisible(lm, [S, H, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE, LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE])) {
        return idleResult('Stand sideways with torso and both legs clearly visible.');
      }

      const lHinge = calculateAngle(lm[LANDMARKS.LEFT_SHOULDER], lm[LANDMARKS.LEFT_HIP], lm[LANDMARKS.LEFT_KNEE]);
      const rHinge = calculateAngle(lm[LANDMARKS.RIGHT_SHOULDER], lm[LANDMARKS.RIGHT_HIP], lm[LANDMARKS.RIGHT_KNEE]);
      const hingeAngle = Math.min(lHinge, rHinge);

      // Pick whichever ankle is lifted higher so left- and right-facing side views both work
      const backLegAnkle =
        lm[LANDMARKS.RIGHT_ANKLE].y < lm[LANDMARKS.LEFT_ANKLE].y
          ? lm[LANDMARKS.RIGHT_ANKLE]
          : lm[LANDMARKS.LEFT_ANKLE];
      const backLine = calculateAngle(lm[S], lm[H], backLegAnkle);

      if (hingeAngle < 135 && backLine < 142) {
        return {
          formStatus: 'wrong',
          headline: 'Wrong Posture: Back rounding during hinge',
          cue: 'Keep your back flat and lift your back heel higher as your chest lowers.',
          phase: 'down',
          primaryAngle: hingeAngle,
          secondaryAngle: backLine,
          readouts: [
            { label: 'Hip Hinge', angle: hingeAngle, targetRange: '80°–115° bottom', isOk: true },
            { label: 'Back–Leg Line', angle: backLine, targetRange: '150°–180°', isOk: false },
          ],
          flaggedJoints: [S, H],
          goodJoints: [LANDMARKS.LEFT_KNEE],
          isValidBottomOrPeak: false,
          isValidReset: false,
        };
      }

      const isBottom = hingeAngle <= 115;
      const isReset = lHinge >= 158 && rHinge >= 158;

      return {
        formStatus: 'correct',
        headline: isBottom ? 'Correct Form: Balanced T-hinge!' : 'Soft standing knee — hinge smoothly at hips',
        cue: isBottom ? 'Squeeze standing glute to return tall.' : 'Keep hips square toward the floor.',
        phase: isBottom ? 'down' : 'up',
        primaryAngle: hingeAngle,
        secondaryAngle: backLine,
        readouts: [
          { label: 'Hip Hinge', angle: hingeAngle, targetRange: '80°–115° bottom', isOk: true },
          { label: 'Back–Leg Line', angle: backLine, targetRange: '150°–180°', isOk: true },
        ],
        flaggedJoints: [],
        goodJoints: [S, H, LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
        isValidBottomOrPeak: isBottom,
        isValidReset: isReset,
      };
    },
    generateDemoPose: (progress, simulateError) => {
      const lm = buildBaseStandingSkeleton();
      const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const backDrop = simulateError ? wave * 0.14 : 0;

      lm[LANDMARKS.NOSE] = { x: 0.50 - wave * 0.25, y: 0.16 + wave * 0.28 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_SHOULDER] = { x: 0.52 - wave * 0.22, y: 0.27 + wave * 0.22 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_SHOULDER] = { x: 0.48 - wave * 0.22, y: 0.27 + wave * 0.22 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ELBOW] = { x: 0.52 - wave * 0.19, y: 0.41 + wave * 0.21 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ELBOW] = { x: 0.48 - wave * 0.19, y: 0.41 + wave * 0.21 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_WRIST] = { x: 0.52 - wave * 0.16, y: 0.54 + wave * 0.20 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_WRIST] = { x: 0.48 - wave * 0.16, y: 0.54 + wave * 0.20 + backDrop, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_HIP] = { x: 0.50, y: 0.53, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_HIP] = { x: 0.50, y: 0.53, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_KNEE] = { x: 0.49, y: 0.72, z: 0, visibility: 0.99 };
      lm[LANDMARKS.LEFT_ANKLE] = { x: 0.50, y: 0.90, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_KNEE] = { x: 0.49 + wave * 0.17, y: 0.72 - wave * 0.19, z: 0, visibility: 0.99 };
      lm[LANDMARKS.RIGHT_ANKLE] = { x: 0.49 + wave * 0.34, y: 0.90 - wave * 0.37, z: 0, visibility: 0.99 };
      return lm;
    },
  },
];

export function getExerciseById(id: string): ExerciseDefinition {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];
}
