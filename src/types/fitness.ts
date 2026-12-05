export type ExerciseCategory = 'warmup' | 'upper' | 'lower' | 'core' | 'glutes';

export type FormStatus = 'correct' | 'warning' | 'wrong' | 'idle';

export type RepPhase = 'up' | 'down' | 'hold' | 'neutral';

export interface PoseLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface JointAngleReadout {
  label: string;
  angle: number;
  targetRange: string;
  isOk: boolean;
}

export interface PoseEvaluation {
  formStatus: FormStatus;
  headline: string;
  cue: string;
  phase: RepPhase;
  primaryAngle: number;
  secondaryAngle?: number;
  readouts: JointAngleReadout[];
  flaggedJoints: number[];
  goodJoints: number[];
  isValidBottomOrPeak: boolean;
  isValidReset: boolean;
  isHoldCorrect?: boolean;
}

export interface ExerciseDefinition {
  id: string;
  name: string;
  category: ExerciseCategory;
  categoryLabel: string;
  difficulty: 'Beginner' | 'Intermediate';
  cameraView: 'Front View' | 'Side View' | 'Front or Side';
  isHold: boolean;
  defaultTarget: number;
  unit: 'reps' | 'sec';
  targetMuscles: string;
  setupTip: string;
  thresholdsSummary: string[];
  commonMistakes: string[];
  wrongDemoLabel: string;
  evaluate: (landmarks: PoseLandmark[]) => PoseEvaluation;
  generateDemoPose: (progress: number, simulateError: boolean) => PoseLandmark[];
}

export interface SessionRecord {
  id: string;
  exerciseName: string;
  categoryLabel: string;
  mode: 'Guided' | 'Auto-Detect';
  validCount: number;
  badFormCount: number;
  targetCount: number;
  unit: 'reps' | 'sec';
  timestamp: string;
}

export interface TeamInfo {
  projectTitle: string;
  subtitle: string;
  collegeName: string;
  department: string;
  semester: string;
  academicYear: string;
  guideName: string;
  members: Array<{
    name: string;
    rollNo: string;
    role: string;
  }>;
}

export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type EquipmentOption = 'none' | 'dumbbells' | 'bands' | 'gym';

export type FeedbackLanguage = 'en' | 'hi';

export type RomLevel = 'low' | 'good' | 'full';

export interface CameraGuideResult {
  isOk: boolean;
  status: 'ok' | 'warning';
  messageEn: string;
  messageHi: string;
}

export interface SpeedMonitorResult {
  status: 'idle' | 'fast' | 'good' | 'slow';
  lastRepSeconds: number | null;
  messageEn: string;
  messageHi: string;
}

export interface SymmetryResult {
  hasDifference: boolean;
  diffDegrees: number;
  messageEn: string;
  messageHi: string;
}

export interface CustomWorkoutItem {
  id: string;
  exerciseId: string;
  targetCount: number;
  sets: number;
}

export interface WorkoutReportSummary {
  totalReps: number;
  correctReps: number;
  incorrectReps: number;
  accuracyScore: number;
  frequentMistakes: Array<{ mistake: string; count: number }>;
  suggestionEn: string;
  suggestionHi: string;
  exercisesCompleted: string[];
  holdSecondsTotal: number;
}

