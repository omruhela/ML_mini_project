import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  ScanLine,
  ListChecks,
  Search,
  Pause,
  Play,
  SkipForward,
  Square,
  Droplets,
  Gauge,
  Activity,
  Scale,
  Lightbulb,
  Languages,
  X,
  Bell,
  BellOff,
} from 'lucide-react';
import { CATEGORY_META, EXERCISES, getExerciseById } from '../data/exercises';
import {
  BEGINNER_ALTERNATIVES,
  EQUIPMENT_OPTIONS,
  FITNESS_LEVEL_CONFIG,
  getLevelAdjustedTarget,
  isExerciseSuitableForEquipment,
} from '../data/fitnessPlanExtras';
import { UI_LABELS, getLocalizedText } from '../data/hindiMessages';
import type {
  CameraGuideResult,
  CustomWorkoutItem,
  EquipmentOption,
  ExerciseCategory,
  FeedbackLanguage,
  FitnessLevel,
  PoseEvaluation,
  PoseLandmark,
  SpeedMonitorResult,
  SymmetryResult,
  WorkoutReportSummary,
} from '../types/fitness';
import {
  areExercisesCompatible,
  checkExerciseOrientation,
  classifyExerciseFromHistory,
  summarizeFrame,
} from '../utils/autoClassifier';
import { LANDMARKS } from '../utils/angleMath';
import {
  buildImprovementSuggestion,
  calculateFormAccuracy,
  checkCameraPosition,
  compareLeftRightMovement,
  evaluateExerciseSpeed,
  evaluateRangeOfMotion,
} from '../utils/workoutHelpers';
import { playWrongPoseAlarm } from '../utils/alarmSound';
import { PoseStage } from './PoseStage';
import { WorkoutSummaryModal } from './WorkoutSummaryModal';

interface WorkoutStudioProps {
  selectedExerciseId: string;
  onSelectExerciseId: (id: string) => void;
  language: FeedbackLanguage;
  onChangeLanguage: (lang: FeedbackLanguage) => void;
  customPlan: CustomWorkoutItem[] | null;
  onClearCustomPlan: () => void;
}

const INITIAL_EVAL: PoseEvaluation = {
  formStatus: 'idle',
  headline: 'Ready to track your posture',
  cue: 'Waiting for webcam pose detection to begin.',
  phase: 'neutral',
  primaryAngle: 0,
  readouts: [],
  flaggedJoints: [],
  goodJoints: [],
  isValidBottomOrPeak: false,
  isValidReset: false,
};

export function WorkoutStudio({
  selectedExerciseId,
  onSelectExerciseId,
  language,
  onChangeLanguage,
  customPlan,
  onClearCustomPlan,
}: WorkoutStudioProps) {
  const [mode, setMode] = useState<'guided' | 'auto'>('guided');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [alarmEnabled, setAlarmEnabled] = useState<boolean>(true);

  // Fitness Level & Equipment Selection
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevel>('intermediate');
  const [equipment, setEquipment] = useState<EquipmentOption>('none');

  const [activeCategory, setActiveCategory] = useState<ExerciseCategory>(() => {
    return getExerciseById(selectedExerciseId).category;
  });
  const [exerciseQuery, setExerciseQuery] = useState<string>('');

  const [targetCount, setTargetCount] = useState<number>(() => {
    return getLevelAdjustedTarget(getExerciseById(selectedExerciseId).defaultTarget, 'intermediate');
  });
  const [validReps, setValidReps] = useState<number>(0);
  const [badFormAttempts, setBadFormAttempts] = useState<number>(0);
  const [holdSeconds, setHoldSeconds] = useState<number>(0);

  // Custom Workout progress
  const [customIndex, setCustomIndex] = useState<number>(0);
  const [customSet, setCustomSet] = useState<number>(1);

  // Hydration reminder & Workout Mistake Report modal
  const [showHydrationReminder, setShowHydrationReminder] = useState<boolean>(false);
  const [summaryReport, setSummaryReport] = useState<WorkoutReportSummary | null>(null);

  // Camera Position Guide, Exercise Speed Monitor, Left/Right Balance
  const [cameraGuide, setCameraGuide] = useState<CameraGuideResult>(() => checkCameraPosition([]));
  const [speedResult, setSpeedResult] = useState<SpeedMonitorResult>(() =>
    evaluateExerciseSpeed(null)
  );
  const [symmetryResult, setSymmetryResult] = useState<SymmetryResult>(() =>
    compareLeftRightMovement([], 'upper')
  );

  const [detectedId, setDetectedId] = useState<string>(selectedExerciseId);
  const [detectReason, setDetectReason] = useState<string>(
    'Analyzing body orientation and joint angles...'
  );
  const [evaluation, setEvaluation] = useState<PoseEvaluation>(INITIAL_EVAL);

  // Refs for frame-by-frame tracking
  const repStageRef = useRef<'ready' | 'peak_reached'>('ready');
  const badFormInCurrentRepRef = useRef<boolean>(false);
  const repStartTimeRef = useRef<number | null>(null);
  const frameHistoryRef = useRef<ReturnType<typeof summarizeFrame>[]>([]);
  const lastHoldTickRef = useRef<number>(performance.now());
  const lastSpokenRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const lastEvalUpdateRef = useRef<number>(0);
  const pendingDetectRef = useRef<{ id: string; count: number }>({ id: '', count: 0 });
  const prevFormStatusRef = useRef<PoseEvaluation['formStatus']>('idle');
  const lastAlarmTimeRef = useRef<number>(0);
  const lastMatchedTimeRef = useRef<number>(0);
  const activeStartedTimeRef = useRef<number>(performance.now());
  const lastMotionTimeRef = useRef<number>(performance.now());
  const guidedMismatchRef = useRef<{ id: string; count: number }>({ id: '', count: 0 });
  const lastDetectReasonRef = useRef<string>('');

  // Accumulated session stats for End Workout Summary
  const sessionCorrectTotalRef = useRef<number>(0);
  const sessionIncorrectTotalRef = useRef<number>(0);
  const sessionHoldTotalRef = useRef<number>(0);
  const sessionExercisesRef = useRef<Set<string>>(
    new Set([getExerciseById(selectedExerciseId).name])
  );
  const mistakeCountsRef = useRef<Record<string, number>>({});
  const advancingRef = useRef<boolean>(false);

  const labels = UI_LABELS[language];

  const activeExercise = useMemo(() => {
    return mode === 'guided' ? getExerciseById(selectedExerciseId) : getExerciseById(detectedId);
  }, [mode, selectedExerciseId, detectedId]);

  const resetCounters = useCallback(() => {
    setValidReps(0);
    setBadFormAttempts(0);
    setHoldSeconds(0);
    repStageRef.current = 'ready';
    badFormInCurrentRepRef.current = false;
    repStartTimeRef.current = null;
    frameHistoryRef.current = [];
    pendingDetectRef.current = { id: '', count: 0 };
    guidedMismatchRef.current = { id: '', count: 0 };
    lastMatchedTimeRef.current = 0;
    activeStartedTimeRef.current = performance.now();
    lastMotionTimeRef.current = performance.now();
    prevFormStatusRef.current = 'idle';
    setSpeedResult(evaluateExerciseSpeed(null));
    advancingRef.current = false;
  }, []);

  const resetSessionAccumulators = useCallback((initialExerciseName: string) => {
    sessionCorrectTotalRef.current = 0;
    sessionIncorrectTotalRef.current = 0;
    sessionHoldTotalRef.current = 0;
    sessionExercisesRef.current = new Set([initialExerciseName]);
    mistakeCountsRef.current = {};
  }, []);

  // Sync category & target when selected exercise or fitness level changes
  useEffect(() => {
    const ex = getExerciseById(selectedExerciseId);
    setActiveCategory(ex.category);
    sessionExercisesRef.current.add(ex.name);

    const activeCustomItem = customPlan?.[customIndex];
    if (activeCustomItem && activeCustomItem.exerciseId === ex.id) {
      setTargetCount(activeCustomItem.targetCount);
    } else {
      setTargetCount(getLevelAdjustedTarget(ex.defaultTarget, fitnessLevel));
    }
    resetCounters();
  }, [selectedExerciseId, fitnessLevel, customPlan, customIndex, resetCounters]);

  // Initialize queue whenever a new custom plan starts
  useEffect(() => {
    if (customPlan && customPlan.length > 0) {
      setMode('guided');
      setCustomIndex(0);
      setCustomSet(1);
      setIsPaused(false);
      const firstEx = getExerciseById(customPlan[0].exerciseId);
      resetSessionAccumulators(firstEx.name);
      onSelectExerciseId(firstEx.id);
      setTargetCount(customPlan[0].targetCount);
      resetCounters();
    }
  }, [customPlan, onSelectExerciseId, resetCounters, resetSessionAccumulators]);

  const equipmentExercises = useMemo(() => {
    return EXERCISES.filter((ex) => isExerciseSuitableForEquipment(ex.id, equipment));
  }, [equipment]);

  const handleEquipmentChange = (nextEq: EquipmentOption) => {
    setEquipment(nextEq);
    const matching = EXERCISES.filter((ex) => isExerciseSuitableForEquipment(ex.id, nextEq));
    if (matching.length > 0 && !matching.some((ex) => ex.id === selectedExerciseId)) {
      const sameCat = matching.find((ex) => ex.category === activeCategory) ?? matching[0];
      onSelectExerciseId(sameCat.id);
    }
  };

  const handleModeChange = (nextMode: 'guided' | 'auto') => {
    setMode(nextMode);
    if (nextMode === 'auto') {
      setDetectedId(selectedExerciseId);
    }
    resetCounters();
  };

  const handleCategoryPick = (cat: ExerciseCategory) => {
    setActiveCategory(cat);
    const firstInCat =
      equipmentExercises.find((e) => e.category === cat) ??
      EXERCISES.find((e) => e.category === cat);
    if (firstInCat) {
      onSelectExerciseId(firstInCat.id);
    }
  };

  const speakCue = useCallback(
    (text: string, status?: PoseEvaluation['formStatus']) => {
      if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const now = Date.now();
      const isNumeric = /^\d+$/.test(text);
      const spokenText = isNumeric ? text : getLocalizedText(text, language, status);

      if (now - lastSpokenRef.current.time < 3200 && lastSpokenRef.current.text === spokenText) {
        return;
      }
      if (now - lastSpokenRef.current.time < 2200) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.lang = language === 'hi' ? 'hi-IN' : 'en-US';
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
      lastSpokenRef.current = { text: spokenText, time: now };
    },
    [voiceEnabled, language]
  );

  const commitCurrentProgressToSession = useCallback(() => {
    sessionExercisesRef.current.add(activeExercise.name);
    if (activeExercise.isHold) {
      sessionHoldTotalRef.current += holdSeconds;
      if (holdSeconds > 0) {
        sessionCorrectTotalRef.current += 1;
      }
    } else {
      sessionCorrectTotalRef.current += validReps;
    }
    sessionIncorrectTotalRef.current += badFormAttempts;
  }, [activeExercise.name, activeExercise.isHold, holdSeconds, validReps, badFormAttempts]);

  const handleEndWorkout = useCallback(() => {
    commitCurrentProgressToSession();
    setIsPaused(true);

    const correctReps = sessionCorrectTotalRef.current;
    const incorrectReps = sessionIncorrectTotalRef.current;
    const totalReps = correctReps + incorrectReps;
    const accuracyScore = calculateFormAccuracy(correctReps, incorrectReps);

    const frequentMistakes = Object.entries(mistakeCountsRef.current)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([mistake, count]) => ({ mistake, count }));

    const topMistake = frequentMistakes[0]?.mistake ?? null;
    const suggestion = buildImprovementSuggestion(
      activeExercise.name,
      correctReps,
      topMistake,
      accuracyScore
    );

    setSummaryReport({
      totalReps,
      correctReps,
      incorrectReps,
      accuracyScore,
      frequentMistakes,
      suggestionEn: suggestion.en,
      suggestionHi: suggestion.hi,
      exercisesCompleted: Array.from(sessionExercisesRef.current),
      holdSecondsTotal: sessionHoldTotalRef.current,
    });
  }, [activeExercise.name, commitCurrentProgressToSession]);

  const handleCloseSummary = () => {
    setSummaryReport(null);
    resetSessionAccumulators(activeExercise.name);
    resetCounters();
    setIsPaused(false);
  };

  // Frame evaluation, rep counter, speed, camera guide & symmetry
  const handleLandmarks = useCallback(
    (landmarks: PoseLandmark[]) => {
      if (!landmarks || landmarks.length === 0) {
        const nowEmpty = performance.now();
        if (nowEmpty - lastEvalUpdateRef.current > 120) {
          lastEvalUpdateRef.current = nowEmpty;
          setEvaluation({
            ...INITIAL_EVAL,
            formStatus: 'warning',
            headline: 'Warning: Webcam unable to detect person properly',
            cue: 'Check lighting and adjust your position so your body is visible to the camera.',
          });
          setCameraGuide(checkCameraPosition([]));
        }
        prevFormStatusRef.current = 'idle';
        return;
      }

      let currentExercise =
        mode === 'auto' ? getExerciseById(detectedId) : getExerciseById(selectedExerciseId);

      const summary = summarizeFrame(landmarks);
      const hist = frameHistoryRef.current;
      if (summary) {
        hist.push(summary);
        if (hist.length > 18) hist.shift();
      }
      const nonNullHist = hist.filter((h): h is NonNullable<typeof h> => h !== null);

      if (nonNullHist.length >= 4) {
        const eR = Math.max(...nonNullHist.map((f) => f.elbow)) - Math.min(...nonNullHist.map((f) => f.elbow));
        const kR = Math.max(...nonNullHist.map((f) => f.knee)) - Math.min(...nonNullHist.map((f) => f.knee));
        const sR = Math.max(...nonNullHist.map((f) => f.shoulder)) - Math.min(...nonNullHist.map((f) => f.shoulder));
        const hR = Math.max(...nonNullHist.map((f) => f.hip)) - Math.min(...nonNullHist.map((f) => f.hip));
        const hipDropR = Math.max(...nonNullHist.map((f) => f.hipY)) - Math.min(...nonNullHist.map((f) => f.hipY));
        const spR = Math.max(...nonNullHist.map((f) => f.ankleSpread)) - Math.min(...nonNullHist.map((f) => f.ankleSpread));
        if (eR > 14 || kR > 14 || sR > 14 || hR > 14 || hipDropR > 0.04 || spR > 0.22) {
          lastMotionTimeRef.current = performance.now();
        }
      }

      if (mode === 'auto') {
        const hasLocked =
          lastMatchedTimeRef.current > 0 && performance.now() - lastMatchedTimeRef.current < 4000;
        const classification = classifyExerciseFromHistory(nonNullHist, detectedId, hasLocked);

        if (classification.reason !== lastDetectReasonRef.current) {
          lastDetectReasonRef.current = classification.reason;
          setDetectReason(classification.reason);
        }

        if (classification.confidence === 'idle') {
          prevFormStatusRef.current = 'idle';
          const nowIdle = performance.now();
          if (nowIdle - lastEvalUpdateRef.current > 100) {
            lastEvalUpdateRef.current = nowIdle;
            setEvaluation({
              ...INITIAL_EVAL,
              formStatus: 'idle',
              headline: 'Auto-Detect: Perform your exercise clearly',
              cue: 'Start Squat, Push-Up, Bicep Curl, Plank, or Jumping Jacks — posture & angles will lock on.',
            });
            setCameraGuide(checkCameraPosition(landmarks));
          }
          return;
        }

        lastMatchedTimeRef.current = performance.now();

        // Confirm after 3 consecutive agreeing frames for fast yet flicker-free switching
        if (classification.exerciseId !== detectedId) {
          if (pendingDetectRef.current.id === classification.exerciseId) {
            pendingDetectRef.current.count += 1;
          } else {
            pendingDetectRef.current = { id: classification.exerciseId, count: 1 };
          }

          if (pendingDetectRef.current.count >= 3) {
            setDetectedId(classification.exerciseId);
            repStageRef.current = 'ready';
            badFormInCurrentRepRef.current = false;
            repStartTimeRef.current = null;
            pendingDetectRef.current = { id: '', count: 0 };
            currentExercise = getExerciseById(classification.exerciseId);
            sessionExercisesRef.current.add(currentExercise.name);
          }
        } else {
          pendingDetectRef.current = { id: '', count: 0 };
          sessionExercisesRef.current.add(currentExercise.name);
        }
      }

      let res = currentExercise.evaluate(landmarks);

      // Guided Mode: verify orientation & whether user is performing a clearly different exercise
      if (mode === 'guided' && summary && res.formStatus !== 'idle') {
        const orientCheck = checkExerciseOrientation(
          selectedExerciseId,
          summary,
          nonNullHist,
          currentExercise.name,
          currentExercise.setupTip
        );

        if (!orientCheck.ok) {
          res = {
            ...res,
            formStatus: 'wrong',
            headline: orientCheck.headline,
            cue: orientCheck.cue,
            flaggedJoints:
              res.flaggedJoints.length > 0
                ? res.flaggedJoints
                : [
                    LANDMARKS.LEFT_SHOULDER,
                    LANDMARKS.RIGHT_SHOULDER,
                    LANDMARKS.LEFT_HIP,
                    LANDMARKS.RIGHT_HIP,
                  ],
            goodJoints: [],
            isValidBottomOrPeak: false,
            isValidReset: false,
            isHoldCorrect: false,
          };
          guidedMismatchRef.current = { id: '', count: 0 };
        } else {
          const guidedClass = classifyExerciseFromHistory(nonNullHist, selectedExerciseId, false);
          if (
            guidedClass.confidence === 'matched' &&
            !areExercisesCompatible(selectedExerciseId, guidedClass.exerciseId)
          ) {
            if (guidedMismatchRef.current.id === guidedClass.exerciseId) {
              guidedMismatchRef.current.count += 1;
            } else {
              guidedMismatchRef.current = { id: guidedClass.exerciseId, count: 1 };
            }

            if (guidedMismatchRef.current.count >= 8) {
              const otherEx = getExerciseById(guidedClass.exerciseId);
              res = {
                ...res,
                formStatus: 'wrong',
                headline: `Wrong Exercise: Doing ${otherEx.name} instead of ${currentExercise.name}`,
                cue: `Stop ${otherEx.name} and perform ${currentExercise.name}. ${currentExercise.setupTip}`,
                flaggedJoints:
                  res.flaggedJoints.length > 0
                    ? res.flaggedJoints
                    : [
                        LANDMARKS.LEFT_SHOULDER,
                        LANDMARKS.RIGHT_SHOULDER,
                        LANDMARKS.LEFT_HIP,
                        LANDMARKS.RIGHT_HIP,
                      ],
                goodJoints: [],
                isValidBottomOrPeak: false,
                isValidReset: false,
                isHoldCorrect: false,
              };
            }
          } else {
            guidedMismatchRef.current = { id: '', count: 0 };
          }
        }
      }

      if (currentExercise.isHold) {
        const now = performance.now();
        if (res.isHoldCorrect) {
          if (now - lastHoldTickRef.current >= 1000) {
            lastHoldTickRef.current = now;
            setHoldSeconds((prev) => prev + 1);
          }
        } else {
          lastHoldTickRef.current = now;
        }
      } else {
        if (repStageRef.current === 'ready' && !res.isValidReset && repStartTimeRef.current === null) {
          repStartTimeRef.current = performance.now();
        }

        if (res.formStatus === 'wrong') {
          badFormInCurrentRepRef.current = true;
        }

        if (repStageRef.current === 'ready' && res.isValidBottomOrPeak && res.formStatus === 'correct') {
          if (repStartTimeRef.current === null) {
            repStartTimeRef.current = performance.now() - 800;
          }
          repStageRef.current = 'peak_reached';
        } else if (repStageRef.current === 'peak_reached' && res.isValidReset) {
          if (repStartTimeRef.current !== null) {
            const repDuration = performance.now() - repStartTimeRef.current;
            setSpeedResult(evaluateExerciseSpeed(repDuration));
            repStartTimeRef.current = null;
          }

          if (badFormInCurrentRepRef.current) {
            speakCue('Rep not counted. Keep proper form.', 'wrong');
          } else {
            setValidReps((prev) => {
              const next = prev + 1;
              speakCue(String(next), 'correct');
              return next;
            });
          }
          repStageRef.current = 'ready';
          badFormInCurrentRepRef.current = false;
        }
      }

      // Trigger immediate alarm & voice cue when entering wrong posture
      if (res.formStatus === 'wrong') {
        if (prevFormStatusRef.current !== 'wrong') {
          const nowDate = Date.now();
          if (alarmEnabled && nowDate - lastAlarmTimeRef.current > 450) {
            playWrongPoseAlarm();
            lastAlarmTimeRef.current = nowDate;
          }
        }
        speakCue(res.headline, 'wrong');
      }
      prevFormStatusRef.current = res.formStatus;

      const nowMs = performance.now();
      if (nowMs - lastEvalUpdateRef.current > 65) {
        lastEvalUpdateRef.current = nowMs;
        setEvaluation(res);
        setCameraGuide(checkCameraPosition(landmarks));
        setSymmetryResult(compareLeftRightMovement(landmarks, currentExercise.category));
      }
    },
    [mode, selectedExerciseId, detectedId, speakCue, alarmEnabled]
  );

  // Track bad form warnings, frequent mistakes, and repeat alarm while posture stays wrong
  const prevCycleRef = useRef<number>(0);
  useEffect(() => {
    if (isPaused || evaluation.formStatus !== 'wrong') return;

    const recordMistake = () => {
      const now = Date.now();
      if (now - prevCycleRef.current > 2200) {
        prevCycleRef.current = now;
        const cleanMistake = evaluation.headline.replace('Wrong Posture: ', '');
        mistakeCountsRef.current[cleanMistake] =
          (mistakeCountsRef.current[cleanMistake] ?? 0) + 1;
        setBadFormAttempts((prev) => prev + 1);
      }
    };

    recordMistake();

    if (alarmEnabled && Date.now() - lastAlarmTimeRef.current > 1200) {
      playWrongPoseAlarm();
      lastAlarmTimeRef.current = Date.now();
    }

    const timer = window.setInterval(() => {
      recordMistake();
      if (alarmEnabled) {
        playWrongPoseAlarm();
        lastAlarmTimeRef.current = Date.now();
      }
    }, 1800);

    return () => window.clearInterval(timer);
  }, [evaluation.formStatus, evaluation.headline, alarmEnabled, isPaused]);

  const currentCount = activeExercise.isHold ? holdSeconds : validReps;
  const progressPct = Math.min(100, Math.round((currentCount / Math.max(targetCount, 1)) * 100));
  const targetReached = currentCount >= targetCount;
  const romLevel = useMemo(
    () => evaluateRangeOfMotion(activeExercise, evaluation),
    [activeExercise, evaluation]
  );

  const liveAccuracy = useMemo(() => {
    const totalCorrect =
      sessionCorrectTotalRef.current + (activeExercise.isHold ? (holdSeconds > 0 ? 1 : 0) : validReps);
    const totalWrong = sessionIncorrectTotalRef.current + badFormAttempts;
    return calculateFormAccuracy(totalCorrect, totalWrong);
  }, [activeExercise.isHold, holdSeconds, validReps, badFormAttempts]);

  // Custom Workout queue auto-advance when set target is reached
  useEffect(() => {
    if (!customPlan || customPlan.length === 0 || !targetReached || advancingRef.current) return;
    const currentItem = customPlan[customIndex];
    if (!currentItem || currentItem.exerciseId !== activeExercise.id) return;

    advancingRef.current = true;
    const timer = window.setTimeout(() => {
      commitCurrentProgressToSession();

      if (customSet < currentItem.sets) {
        setCustomSet((s) => s + 1);
        setShowHydrationReminder(true);
        resetCounters();
      } else if (customIndex + 1 < customPlan.length) {
        const nextIdx = customIndex + 1;
        setCustomIndex(nextIdx);
        setCustomSet(1);
        setShowHydrationReminder(true);
        onSelectExerciseId(customPlan[nextIdx].exerciseId);
      } else {
        onClearCustomPlan();
        handleEndWorkout();
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    customPlan,
    customIndex,
    customSet,
    targetReached,
    activeExercise.id,
    commitCurrentProgressToSession,
    resetCounters,
    onSelectExerciseId,
    onClearCustomPlan,
    handleEndWorkout,
  ]);

  const handleSkipExercise = () => {
    commitCurrentProgressToSession();
    setShowHydrationReminder(true);

    if (customPlan && customPlan.length > 0) {
      if (customIndex + 1 < customPlan.length) {
        const nextIdx = customIndex + 1;
        setCustomIndex(nextIdx);
        setCustomSet(1);
        onSelectExerciseId(customPlan[nextIdx].exerciseId);
      } else {
        onClearCustomPlan();
        handleEndWorkout();
      }
      return;
    }

    const pool = equipmentExercises.length > 0 ? equipmentExercises : EXERCISES;
    const idx = pool.findIndex((e) => e.id === selectedExerciseId);
    const nextEx = pool[(idx + 1) % pool.length];
    onSelectExerciseId(nextEx.id);
    resetCounters();
  };

  const handleRestartExercise = () => {
    resetCounters();
    setIsPaused(false);
  };

  const trimmedQuery = exerciseQuery.trim().toLowerCase();
  const categoryExercises = trimmedQuery
    ? equipmentExercises.filter(
        (e) =>
          e.name.toLowerCase().includes(trimmedQuery) ||
          e.targetMuscles.toLowerCase().includes(trimmedQuery) ||
          e.categoryLabel.toLowerCase().includes(trimmedQuery)
      )
    : equipmentExercises.filter((e) => e.category === activeCategory);

  const beginnerAlt = BEGINNER_ALTERNATIVES[activeExercise.id];
  const activeCustomItem = customPlan?.[customIndex];

  return (
    <div className="space-y-5">
      {/* Simple Top Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-500">Mode</span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleModeChange('guided')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'guided'
                  ? 'bg-[#0B1324] text-cyan-300 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              Guided Mode
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('auto')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'auto'
                  ? 'bg-[#0B1324] text-cyan-300 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              Auto-Correction Mode
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Hindi / English Feedback Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <Languages className="w-3.5 h-3.5 text-slate-500 ml-1.5" />
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === 'en'
                  ? 'bg-[#0B1324] text-cyan-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('hi')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === 'hi'
                  ? 'bg-[#0B1324] text-cyan-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिंदी
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAlarmEnabled((a) => !a)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              alarmEnabled
                ? 'bg-red-50 border-red-300 text-red-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            {alarmEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            Alarm: {alarmEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              voiceEnabled
                ? 'bg-cyan-50 border-cyan-300 text-cyan-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            Voice: {voiceEnabled ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Clean 2-Card Setup Row: Fitness Level & Equipment */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Fitness Level</span>
            <span className="text-[11px] font-mono text-cyan-800 font-semibold">
              {FITNESS_LEVEL_CONFIG[fitnessLevel].defaultSets} sets recommended
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['beginner', 'intermediate', 'advanced'] as FitnessLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFitnessLevel(lvl)}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  fitnessLevel === lvl
                    ? 'bg-[#0B1324] text-cyan-300 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {FITNESS_LEVEL_CONFIG[lvl].label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="equipment-select" className="text-xs font-semibold text-slate-600">
              Available Equipment
            </label>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              {equipmentExercises.length} exercises fit
            </span>
          </div>
          <select
            id="equipment-select"
            value={equipment}
            onChange={(e) => handleEquipmentChange(e.target.value as EquipmentOption)}
            className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-cyan-500"
          >
            {EQUIPMENT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {language === 'hi' ? opt.labelHi : opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Custom Workout Queue Banner */}
      {customPlan && activeCustomItem && (
        <div className="bg-cyan-50 border border-cyan-300 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-cyan-950">
            <span className="font-bold">Custom Workout Active:</span> Exercise {customIndex + 1} of{' '}
            {customPlan.length} ({activeExercise.name}) · Set{' '}
            <span className="font-mono tabular-nums font-bold">
              {customSet} / {activeCustomItem.sets}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearCustomPlan}
            className="text-xs font-semibold text-cyan-900 hover:text-red-700 cursor-pointer"
          >
            Exit Custom Plan
          </button>
        </div>
      )}

      {/* Hydration Reminder Banner */}
      {showHydrationReminder && (
        <div className="bg-sky-50 border border-sky-300 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-sky-950">
            <Droplets className="w-5 h-5 text-sky-600 shrink-0" />
            <div>
              <span className="font-bold">{labels.hydrationTitle}: </span>
              <span>{labels.hydrationMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowHydrationReminder(false)}
            aria-label="Dismiss hydration reminder"
            className="p-1 text-sky-700 hover:text-sky-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Stage (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <PoseStage
            exercise={activeExercise}
            isPaused={isPaused}
            onTogglePause={() => setIsPaused((p) => !p)}
            evaluation={evaluation}
            detectedExerciseName={
              mode === 'auto' && evaluation.formStatus === 'idle'
                ? 'Scanning exercise...'
                : activeExercise.name
            }
            mode={mode}
            onLandmarks={handleLandmarks}
            cameraGuide={cameraGuide}
            language={language}
          />

          {/* Compact 2-Card Live Posture Checks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Gauge className="w-3.5 h-3.5 text-cyan-700" />
                <span>{labels.speedMonitor}</span>
              </div>
              <p
                className={`text-xs font-bold mt-1.5 ${
                  speedResult.status === 'good'
                    ? 'text-emerald-700'
                    : speedResult.status === 'idle'
                    ? 'text-slate-700'
                    : 'text-amber-700'
                }`}
              >
                {language === 'hi' ? speedResult.messageHi : speedResult.messageEn}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                  <Activity className="w-3.5 h-3.5 text-cyan-700" />
                  {labels.romIndicator}
                </span>
                <span
                  className={`font-bold font-mono ${
                    romLevel === 'full'
                      ? 'text-emerald-700'
                      : romLevel === 'good'
                      ? 'text-cyan-700'
                      : 'text-amber-700'
                  }`}
                >
                  {romLevel === 'full'
                    ? labels.romFull
                    : romLevel === 'good'
                    ? labels.romGood
                    : labels.romLow}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-100 flex items-start gap-1.5 text-[11px]">
                <Scale className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span
                  className={`font-medium leading-snug ${
                    symmetryResult.hasDifference ? 'text-amber-700' : 'text-slate-700'
                  }`}
                >
                  {language === 'hi' ? symmetryResult.messageHi : symmetryResult.messageEn}
                </span>
              </div>
            </div>
          </div>

          {/* Rules & Beginner Alternative Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {activeExercise.name} — Form Rules
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeExercise.categoryLabel} · {activeExercise.cameraView} ·{' '}
                  {activeExercise.targetMuscles}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-700 mb-1.5">Angle Thresholds</p>
                <ul className="space-y-1 text-slate-600">
                  {activeExercise.thresholdsSummary.map((rule) => (
                    <li key={rule}>• {rule}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-700 mb-1.5">Common Mistakes Flagged</p>
                <ul className="space-y-1 text-slate-600">
                  {activeExercise.commonMistakes.map((mistake) => (
                    <li key={mistake}>• {mistake}</li>
                  ))}
                </ul>
              </div>
            </div>

            {beginnerAlt && (
              <div className="border border-cyan-200 bg-cyan-50/70 rounded-lg p-3 flex items-start gap-2.5 text-xs">
                <Lightbulb className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-cyan-900">{labels.easierAlternative}: </span>
                  <span className="font-bold text-slate-900">
                    {language === 'hi' ? beginnerAlt.easierNameHi : beginnerAlt.easierName}
                  </span>
                  <p className="text-slate-700 mt-0.5">
                    {language === 'hi' ? beginnerAlt.howToDoHi : beginnerAlt.howToDo}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Control & Feedback Deck (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Workout Controls */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {isPaused ? labels.resumeWorkout : labels.pauseWorkout}
            </button>
            <button
              type="button"
              onClick={handleSkipExercise}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              {labels.skipExercise}
            </button>
            <button
              type="button"
              onClick={handleRestartExercise}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {labels.restartExercise}
            </button>
            <button
              type="button"
              onClick={handleEndWorkout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-[#0B1324] hover:bg-slate-800 text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              {labels.endWorkout}
            </button>
          </div>

          {/* Rep Counter / Static Timer & Live Form Accuracy Score */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {activeExercise.isHold ? labels.holdTitle : labels.repsTitle}
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-4xl font-bold font-mono tabular-nums text-slate-900">
                    {currentCount}
                  </span>
                  <span className="text-sm font-mono tabular-nums text-slate-500">
                    / {targetCount} {activeExercise.unit}
                  </span>
                </div>
                {activeExercise.isHold && (
                  <p
                    className={`text-[11px] font-semibold mt-1 ${
                      !isPaused && evaluation.isHoldCorrect ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isPaused
                      ? 'Timer Paused (Workout paused)'
                      : evaluation.isHoldCorrect
                      ? 'Timer Running — Correct Posture'
                      : 'Timer Paused — Fix Posture to Resume'}
                  </p>
                )}
              </div>

              <div className="text-right">
                <p className="text-xs font-semibold text-slate-500">{labels.formWarnings}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-red-600 mt-1">
                  {badFormAttempts}
                </p>
                <p className="text-[11px] text-slate-500">{labels.notCounted}</p>
              </div>
            </div>

            {/* Target Progress Bar */}
            <div>
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    targetReached ? 'bg-emerald-600' : 'bg-cyan-600'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
                <span>
                  {targetReached ? 'Target achieved! Great set.' : `${progressPct}% of target`}
                </span>
                <span className="text-[11px]">Click &ldquo;{labels.endWorkout}&rdquo; for report</span>
              </div>
            </div>

            {/* Live Form Accuracy Score Bar */}
            <div className="pt-3 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">{labels.accuracyScore}</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {liveAccuracy}%
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    liveAccuracy >= 80
                      ? 'bg-emerald-500'
                      : liveAccuracy >= 60
                      ? 'bg-cyan-500'
                      : 'bg-amber-500'
                  }`}
                  style={{ width: `${liveAccuracy}%` }}
                />
              </div>
            </div>

            {/* Target Rep Selector */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                Target ({activeExercise.unit}):
              </span>
              <div className="flex items-center gap-1">
                {[5, 10, 12, 15, 20, 30].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTargetCount(val)}
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                      targetCount === val
                        ? 'bg-[#0B1324] text-cyan-300 font-semibold'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Joint Angles */}
            {evaluation.readouts.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold text-slate-500">Live Joint Angles</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {evaluation.readouts.map((r) => (
                    <div
                      key={r.label}
                      className="border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
                    >
                      <div className="text-[11px] text-slate-500">{r.label}</div>
                      <div className="flex items-baseline justify-between mt-0.5">
                        <span
                          className={`text-lg font-bold font-mono tabular-nums ${
                            r.isOk ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {r.angle}°
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">{r.targetRange}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Exercise Picker (Guided) OR Auto-Correction Engine */}
          {mode === 'guided' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Select Exercise</h3>
                <span className="text-xs text-slate-500">
                  {equipmentExercises.length} available
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={exerciseQuery}
                  onChange={(e) => setExerciseQuery(e.target.value)}
                  placeholder="Search exercise or muscle..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:bg-white"
                />
              </div>

              {!trimmedQuery && (
                <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
                  {CATEGORY_META.map((cat) => {
                    const count = equipmentExercises.filter((e) => e.category === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryPick(cat.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeCategory === cat.id
                            ? 'bg-[#0B1324] text-cyan-300 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat.label.replace(' Routines', '')} ({count})
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5 max-h-[250px] overflow-y-auto pr-1">
                {categoryExercises.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No matching exercises for the selected equipment or search filter.
                  </p>
                ) : (
                  categoryExercises.map((ex) => {
                    const isActive = ex.id === selectedExerciseId;
                    const levelTarget = getLevelAdjustedTarget(ex.defaultTarget, fitnessLevel);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          onSelectExerciseId(ex.id);
                          setExerciseQuery('');
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isActive
                            ? 'bg-cyan-50 border-cyan-400 text-slate-950'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{ex.name}</div>
                          <div className="text-xs text-slate-500 truncate">
                            {ex.categoryLabel} · {ex.targetMuscles}
                          </div>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-cyan-800 font-medium shrink-0">
                          {levelTarget} {ex.unit}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Auto-Correction Engine</h3>
                <span className="text-xs font-medium text-cyan-700">Live Classification</span>
              </div>
              <div className="border border-cyan-200 rounded-lg p-3 bg-cyan-50/50">
                <p className="text-xs text-slate-500">Detected Exercise</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">{activeExercise.name}</p>
                <p className="text-xs text-slate-600 mt-1">
                  <span className="font-semibold">Why:</span> {detectReason}
                </p>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                In Auto-Correction Mode, the sliding-window classifier inspects your body orientation
                and active joint ranges to automatically select the matching posture rules.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Workout Mistake Report Modal */}
      {summaryReport && (
        <WorkoutSummaryModal
          summary={summaryReport}
          language={language}
          onClose={handleCloseSummary}
        />
      )}
    </div>
  );
}
