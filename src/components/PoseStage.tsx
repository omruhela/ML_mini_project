import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  VideoOff,
  Play,
  Pause,
  AlertCircle,
  CheckCircle2,
  Info,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { UI_LABELS, getLocalizedText } from '../data/hindiMessages';
import type {
  CameraGuideResult,
  ExerciseDefinition,
  FeedbackLanguage,
  PoseEvaluation,
  PoseLandmark,
} from '../types/fitness';
import { LANDMARKS } from '../utils/angleMath';

interface PoseStageProps {
  exercise: ExerciseDefinition;
  isPaused: boolean;
  onTogglePause: () => void;
  evaluation: PoseEvaluation;
  detectedExerciseName: string;
  mode: 'guided' | 'auto';
  onLandmarks: (landmarks: PoseLandmark[]) => void;
  cameraGuide?: CameraGuideResult;
  language?: FeedbackLanguage;
}

const POSE_CONNECTIONS: Array<[number, number]> = [
  [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
  [LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_ELBOW],
  [LANDMARKS.LEFT_ELBOW, LANDMARKS.LEFT_WRIST],
  [LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_ELBOW],
  [LANDMARKS.RIGHT_ELBOW, LANDMARKS.RIGHT_WRIST],
  [LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_HIP],
  [LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_HIP],
  [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
  [LANDMARKS.LEFT_HIP, LANDMARKS.LEFT_KNEE],
  [LANDMARKS.LEFT_KNEE, LANDMARKS.LEFT_ANKLE],
  [LANDMARKS.RIGHT_HIP, LANDMARKS.RIGHT_KNEE],
  [LANDMARKS.RIGHT_KNEE, LANDMARKS.RIGHT_ANKLE],
];

const BODY_JOINTS = [
  LANDMARKS.NOSE,
  LANDMARKS.LEFT_SHOULDER,
  LANDMARKS.RIGHT_SHOULDER,
  LANDMARKS.LEFT_ELBOW,
  LANDMARKS.RIGHT_ELBOW,
  LANDMARKS.LEFT_WRIST,
  LANDMARKS.RIGHT_WRIST,
  LANDMARKS.LEFT_HIP,
  LANDMARKS.RIGHT_HIP,
  LANDMARKS.LEFT_KNEE,
  LANDMARKS.RIGHT_KNEE,
  LANDMARKS.LEFT_ANKLE,
  LANDMARKS.RIGHT_ANKLE,
];

export function PoseStage({
  exercise,
  isPaused,
  onTogglePause,
  evaluation,
  detectedExerciseName,
  mode,
  onLandmarks,
  cameraGuide,
  language = 'en',
}: PoseStageProps) {
  const labels = UI_LABELS[language];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const landmarkerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const landmarkerPromiseRef = useRef<Promise<any> | null>(null);
  const rafIdRef = useRef<number>(0);
  const objectUrlRef = useRef<string | null>(null);
  const sessionIdRef = useRef<number>(0);

  const evalRef = useRef<PoseEvaluation>(evaluation);
  evalRef.current = evaluation;

  const onLandmarksRef = useRef(onLandmarks);
  onLandmarksRef.current = onLandmarks;

  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;

  const [sourceType, setSourceType] = useState<'webcam' | 'video'>('webcam');
  const [cameraStatus, setCameraStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cameraError, setCameraError] = useState<string>('');
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);
  const [videoAspect, setVideoAspect] = useState<{ w: number; h: number }>({ w: 4, h: 3 });

  // Draw live body structure + joint angle label directly over the rendered video frame on the same canvas
  const drawBodyStructure = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      landmarks: PoseLandmark[],
      mirrorX: boolean
    ) => {
      if (!landmarks || landmarks.length === 0) return;

      const scale = Math.max(0.85, Math.min(1.6, width / 720));
      const currentEval = evalRef.current;
      const flaggedSet = new Set(currentEval.flaggedJoints);

      const mapPoint = (lm: PoseLandmark) => ({
        x: (mirrorX ? 1 - lm.x : lm.x) * width,
        y: lm.y * height,
      });

      // 1. Bones / Structure Lines
      for (const [aIdx, bIdx] of POSE_CONNECTIONS) {
        const a = landmarks[aIdx];
        const b = landmarks[bIdx];
        if (!a || !b || (a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;

        const p1 = mapPoint(a);
        const p2 = mapPoint(b);

        const isFlagged = flaggedSet.has(aIdx) || flaggedSet.has(bIdx);
        let stroke = '#22C55E';
        if (isFlagged) {
          stroke = currentEval.formStatus === 'warning' ? '#F59E0B' : '#EF4444';
        } else if (currentEval.formStatus === 'idle') {
          stroke = '#94A3B8';
        }

        ctx.strokeStyle = stroke;
        ctx.lineWidth = (isFlagged ? 5 : 4) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // 2. Head ring
      const nose = landmarks[LANDMARKS.NOSE];
      if (nose && (nose.visibility ?? 1) >= 0.35) {
        const np = mapPoint(nose);
        ctx.strokeStyle =
          currentEval.formStatus === 'wrong'
            ? '#EF4444'
            : currentEval.formStatus === 'warning'
            ? '#F59E0B'
            : '#22C55E';
        ctx.lineWidth = 2.5 * scale;
        ctx.beginPath();
        ctx.arc(np.x, np.y, 14 * scale, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Body Joints
      for (const idx of BODY_JOINTS) {
        if (idx === LANDMARKS.NOSE) continue;
        const lm = landmarks[idx];
        if (!lm || (lm.visibility ?? 1) < 0.35) continue;
        const pt = mapPoint(lm);
        const isFlagged = flaggedSet.has(idx);

        if (isFlagged) {
          ctx.strokeStyle = currentEval.formStatus === 'warning' ? '#F59E0B' : '#EF4444';
          ctx.lineWidth = 2.5 * scale;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 13 * scale, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isFlagged
          ? currentEval.formStatus === 'warning'
            ? '#F59E0B'
            : '#EF4444'
          : currentEval.formStatus === 'correct'
          ? '#22C55E'
          : '#E2E8F0';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5 * scale;
        ctx.stroke();
      }

      // 4. Live joint angle tag placed near the active or flagged joint
      if (currentEval.primaryAngle > 0) {
        const anchorIdx =
          currentEval.flaggedJoints[0] ??
          currentEval.goodJoints[1] ??
          currentEval.goodJoints[0] ??
          LANDMARKS.LEFT_ELBOW;
        const anchorLm = landmarks[anchorIdx];
        if (anchorLm && (anchorLm.visibility ?? 1) >= 0.35) {
          const ap = mapPoint(anchorLm);
          const tagText = `${currentEval.primaryAngle}°`;
          const fontSize = Math.round(14 * scale);
          ctx.font = `700 ${fontSize}px "IBM Plex Mono", monospace`;
          const tw = ctx.measureText(tagText).width;
          const padX = Math.round(8 * scale);
          const boxH = Math.round(26 * scale);
          const bx = Math.min(Math.max(12, ap.x + 12 * scale), width - tw - padX * 2 - 12);
          const by = Math.min(Math.max(boxH + 10, ap.y - 12 * scale), height - 96 * scale);

          ctx.fillStyle =
            currentEval.formStatus === 'wrong'
              ? 'rgba(185, 28, 28, 0.92)'
              : currentEval.formStatus === 'warning'
              ? 'rgba(180, 83, 9, 0.92)'
              : 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(bx, by - boxH + 4, tw + padX * 2, boxH, 6);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(tagText, bx + padX, by - Math.round(4 * scale));
        }
      }
    },
    []
  );

  const stopActiveResources = useCallback(() => {
    cancelAnimationFrame(rafIdRef.current);
    rafIdRef.current = 0;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    const v = videoRef.current;
    if (v) {
      v.pause();
      v.srcObject = null;
      v.removeAttribute('src');
      v.load();
    }

    const c = canvasRef.current;
    if (c) {
      const ctx = c.getContext('2d');
      ctx?.clearRect(0, 0, c.width, c.height);
    }
  }, []);

  const ensureLandmarker = useCallback(async () => {
    if (landmarkerRef.current) return landmarkerRef.current;
    if (landmarkerPromiseRef.current) return landmarkerPromiseRef.current;

    landmarkerPromiseRef.current = (async () => {
      const vision = await import('@mediapipe/tasks-vision');
      const filesetResolver = await vision.FilesetResolver.forVisionTasks('/wasm');
      const instance = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      landmarkerRef.current = instance;
      return instance;
    })();

    try {
      return await landmarkerPromiseRef.current;
    } finally {
      landmarkerPromiseRef.current = null;
    }
  }, []);

  const startDetectionLoop = useCallback(
    (sessionId: number, mirrorX: boolean) => {
      cancelAnimationFrame(rafIdRef.current);
      let lastVideoTime = -1;
      let lastDetectTimestamp = 0;

      const detectLoop = () => {
        if (sessionIdRef.current !== sessionId) return;
        const v = videoRef.current;
        const c = canvasRef.current;
        const poseLandmarker = landmarkerRef.current;

        if (
          v &&
          c &&
          poseLandmarker &&
          v.readyState >= 2 &&
          v.videoWidth > 0 &&
          v.videoHeight > 0 &&
          !isPausedRef.current
        ) {
          if (c.width !== v.videoWidth || c.height !== v.videoHeight) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            setVideoAspect({ w: v.videoWidth, h: v.videoHeight });
          }
          if (v.currentTime !== lastVideoTime) {
            lastVideoTime = v.currentTime;
            const timestamp = Math.max(performance.now(), lastDetectTimestamp + 1);
            lastDetectTimestamp = timestamp;
            try {
              const result = poseLandmarker.detectForVideo(v, timestamp);
              const ctx = c.getContext('2d');
              if (ctx) {
                // Draw the exact analyzed video frame onto the canvas first so skeleton & video share 1:1 coordinates
                ctx.save();
                if (mirrorX) {
                  ctx.translate(c.width, 0);
                  ctx.scale(-1, 1);
                }
                ctx.drawImage(v, 0, 0, c.width, c.height);
                ctx.restore();
              }

              if (result?.landmarks && result.landmarks.length > 0) {
                const lms = result.landmarks[0] as PoseLandmark[];
                onLandmarksRef.current(lms);
                if (ctx) {
                  drawBodyStructure(ctx, c.width, c.height, lms, mirrorX);
                }
              } else {
                onLandmarksRef.current([]);
              }
            } catch {
              // Skip transient frame error during stream resize/teardown
            }
          }
        }

        rafIdRef.current = requestAnimationFrame(detectLoop);
      };

      rafIdRef.current = requestAnimationFrame(detectLoop);
    },
    [drawBodyStructure]
  );

  // Call getUserMedia immediately (works both on mount and synchronously inside user-click gesture)
  const startLiveCamera = useCallback(async () => {
    const mySession = ++sessionIdRef.current;
    stopActiveResources();
    setSourceType('webcam');
    setCameraStatus('loading');
    setCameraError('');
    setIsPermissionDenied(false);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Webcam API is not supported in this browser or context (requires HTTPS).');
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 960 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
      } catch (firstErr) {
        const errName = firstErr instanceof DOMException ? firstErr.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          throw firstErr;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (sessionIdRef.current !== mySession) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const landmarker = await ensureLandmarker();
      if (!landmarker || sessionIdRef.current !== mySession) return;

      setCameraStatus('ready');
      startDetectionLoop(mySession, true);
    } catch (err) {
      if (sessionIdRef.current !== mySession) return;
      const errName = err instanceof DOMException ? err.name : '';
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'Unable to access webcam or load MediaPipe Pose model.';
      const denied =
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        rawMsg.toLowerCase().includes('permission') ||
        rawMsg.toLowerCase().includes('denied');

      setIsPermissionDenied(denied);
      setCameraStatus('error');
      setCameraError(
        denied ? 'Camera permission was denied or blocked by the browser.' : rawMsg
      );
    }
  }, [ensureLandmarker, startDetectionLoop, stopActiveResources]);

  const handleUploadVideo = useCallback(
    async (file: File) => {
      const mySession = ++sessionIdRef.current;
      stopActiveResources();
      setSourceType('video');
      setCameraStatus('loading');
      setCameraError('');
      setIsPermissionDenied(false);

      try {
        const url = URL.createObjectURL(file);
        objectUrlRef.current = url;

        const video = videoRef.current;
        if (!video) return;
        video.src = url;
        video.loop = true;
        await video.play();

        const landmarker = await ensureLandmarker();
        if (!landmarker || sessionIdRef.current !== mySession) return;

        setCameraStatus('ready');
        startDetectionLoop(mySession, false);
      } catch (err) {
        if (sessionIdRef.current !== mySession) return;
        setCameraStatus('error');
        setCameraError(
          err instanceof Error ? err.message : 'Unable to play the selected video file.'
        );
      }
    },
    [ensureLandmarker, startDetectionLoop, stopActiveResources]
  );

  // Sync video pause/resume cleanly without restarting camera stream
  useEffect(() => {
    const v = videoRef.current;
    if (!v || cameraStatus !== 'ready') return;
    if (isPaused) {
      v.pause();
    } else {
      v.play().catch(() => {
        // ignore play interrupt
      });
    }
  }, [isPaused, cameraStatus]);

  // Initial mount: filter benign MediaPipe WASM stderr logs & start live camera
  useEffect(() => {
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      const msg = args.map((a) => String(a ?? '')).join(' ');
      if (
        msg.includes('Created TensorFlow Lite') ||
        msg.includes('XNNPACK delegate') ||
        msg.startsWith('I0000 ') ||
        msg.startsWith('W0000 ')
      ) {
        console.debug(...args);
        return;
      }
      originalConsoleError(...args);
    };

    startLiveCamera();

    return () => {
      sessionIdRef.current += 1;
      console.error = originalConsoleError;
      stopActiveResources();
      if (landmarkerRef.current && typeof landmarkerRef.current.close === 'function') {
        try {
          landmarkerRef.current.close();
        } catch {
          // ignore cleanup error
        }
        landmarkerRef.current = null;
      }
    };
  }, [startLiveCamera, stopActiveResources]);

  const statusTone =
    evaluation.formStatus === 'correct'
      ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-100'
      : evaluation.formStatus === 'wrong'
      ? 'bg-red-950/90 border-red-500/70 text-red-100'
      : evaluation.formStatus === 'warning'
      ? 'bg-amber-950/90 border-amber-500/70 text-amber-100'
      : 'bg-slate-900/90 border-slate-700 text-slate-200';

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Hidden file input for optional workout video upload fallback */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleUploadVideo(file);
          }
          e.target.value = '';
        }}
      />

      {/* Stage Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0B1324] text-white">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
          <Camera className="w-4 h-4 shrink-0" />
          <span>
            {sourceType === 'webcam'
              ? 'Live Camera · Structure, Angle & Posture Detection'
              : 'Uploaded Video · Structure, Angle & Posture Detection'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {sourceType === 'video' ? (
            <button
              type="button"
              onClick={() => startLiveCamera()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-300 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Use Live Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Test Video
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePause}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {isPaused ? labels.resumeWorkout : labels.pauseWorkout}
          </button>
        </div>
      </div>

      {/* Live Video + Body Structure Overlay Viewport */}
      <div
        className="pose-viewport relative w-full max-h-[75vh] bg-slate-950 overflow-hidden"
        style={{ aspectRatio: `${videoAspect.w} / ${videoAspect.h}` }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-contain opacity-0 pointer-events-none"
        />

        <canvas
          ref={canvasRef}
          width={720}
          height={540}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />

        {/* Top-left Exercise & Live Angle Badge */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 bg-slate-950/80 backdrop-blur-xs border border-slate-700/80 text-slate-100 px-3 py-1.5 rounded-lg text-xs">
          <span className="font-semibold">
            {mode === 'auto' ? `Auto-Detected: ${detectedExerciseName}` : exercise.name}
          </span>
          {evaluation.primaryAngle > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                {evaluation.primaryAngle}°
              </span>
            </>
          )}
        </div>

        {/* Top-right Warning Indicator (only shown when webcam cannot detect the person properly) */}
        {cameraStatus === 'ready' && cameraGuide && !cameraGuide.isOk && (
          <div className="absolute top-3 right-3 max-w-[280px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border backdrop-blur-xs bg-amber-950/92 border-amber-500/80 text-amber-100">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              {language === 'hi' ? cameraGuide.messageHi : cameraGuide.messageEn}
            </span>
          </div>
        )}

        {/* Live Feedback & Target Angle Overlay Banner inside Viewport */}
        <div
          className={`absolute bottom-3 left-3 right-3 border rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 backdrop-blur-xs ${statusTone}`}
        >
          {evaluation.formStatus === 'correct' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : evaluation.formStatus === 'wrong' ? (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              {getLocalizedText(evaluation.headline, language, evaluation.formStatus)}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              {getLocalizedText(evaluation.cue, language, evaluation.formStatus)}
            </p>
            {evaluation.readouts.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-2">
                {evaluation.readouts.map((r) => (
                  <span
                    key={r.label}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono tabular-nums border ${
                      r.isOk
                        ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                        : 'bg-red-950/80 border-red-400/50 text-red-200'
                    }`}
                  >
                    <span>
                      {r.label}: <strong>{r.angle}°</strong>
                    </span>
                    <span className="opacity-75">· Correct at {r.targetRange}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Webcam Loading Overlay */}
        {cameraStatus === 'loading' && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center p-6 text-center text-slate-100">
            <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm font-semibold">Starting live camera &amp; body structure tracking...</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Allow camera permission in your browser prompt. All processing stays local on your device.
            </p>
          </div>
        )}

        {/* Webcam Error / Permission Denied Overlay */}
        {cameraStatus === 'error' && (
          <div className="absolute inset-0 bg-slate-950/94 flex flex-col items-center justify-center p-6 text-center text-slate-100">
            <VideoOff className="w-9 h-9 text-red-400 mb-3" />
            <p className="text-sm font-semibold">
              {isPermissionDenied ? 'Camera Permission Blocked' : 'Live Camera Unavailable'}
            </p>
            <p className="text-xs text-slate-300 mt-1.5 max-w-md">{cameraError}</p>

            {isPermissionDenied && (
              <div className="mt-3 bg-slate-900/90 border border-slate-700 rounded-lg px-4 py-2.5 text-left text-[11px] text-slate-300 max-w-md space-y-1">
                <p className="font-semibold text-white">How to allow camera access:</p>
                <p>1. Click the lock or camera icon in your browser&apos;s address bar.</p>
                <p>2. Set Camera permission to &ldquo;Allow&rdquo; and click Retry Live Camera below.</p>
                <p>3. Or upload a workout video to test structure &amp; angle tracking immediately.</p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startLiveCamera()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Live Camera
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 rounded-lg transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Workout Video
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
