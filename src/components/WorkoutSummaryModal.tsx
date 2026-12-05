import { Droplets, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { UI_LABELS } from '../data/hindiMessages';
import type { FeedbackLanguage, WorkoutReportSummary } from '../types/fitness';

interface WorkoutSummaryModalProps {
  summary: WorkoutReportSummary;
  language: FeedbackLanguage;
  onClose: () => void;
}

export function WorkoutSummaryModal({
  summary,
  language,
  onClose,
}: WorkoutSummaryModalProps) {
  const labels = UI_LABELS[language];
  const barColor =
    summary.accuracyScore >= 80
      ? 'bg-emerald-500'
      : summary.accuracyScore >= 60
      ? 'bg-cyan-500'
      : 'bg-amber-500';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
        {/* Header */}
        <div className="bg-[#0B1324] text-white px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold">{labels.mistakeReportTitle}</h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {summary.exercisesCompleted.join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Form Accuracy Score Bar */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">{labels.accuracyScore}</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {summary.accuracyScore}%
              </span>
            </div>
            <div className="h-3 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${barColor}`}
                style={{ width: `${summary.accuracyScore}%` }}
              />
            </div>
          </div>

          {/* 3 Rep Stat Columns */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] font-medium text-slate-500">
                {language === 'hi' ? 'कुल प्रयास' : 'Total Reps'}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {summary.totalReps}
              </div>
            </div>
            <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3">
              <div className="text-[11px] font-medium text-emerald-800">
                {language === 'hi' ? 'सही रेप्स' : 'Correct Reps'}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                {summary.correctReps}
              </div>
            </div>
            <div className="border border-red-200 bg-red-50 rounded-lg p-3">
              <div className="text-[11px] font-medium text-red-800">
                {language === 'hi' ? 'गलत रेप्स' : 'Incorrect Reps'}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-0.5">
                {summary.incorrectReps}
              </div>
            </div>
          </div>

          {summary.holdSecondsTotal > 0 && (
            <div className="text-xs text-slate-600 text-center font-mono tabular-nums">
              {language === 'hi'
                ? `सही होल्ड समय: ${summary.holdSecondsTotal} सेकंड`
                : `Total Valid Static Hold Time: ${summary.holdSecondsTotal} seconds`}
            </div>
          )}

          {/* Most Frequent Mistakes */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-700">
              {language === 'hi' ? 'मुख्य रूप से पाई गई गलतियां' : 'Most Frequent Posture Mistakes'}
            </h4>
            {summary.frequentMistakes.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {language === 'hi'
                    ? 'कोई बड़ी गलती नहीं मिली! आपकी मुद्रा बढ़िया रही।'
                    : 'No posture mistakes recorded during this workout!'}
                </span>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {summary.frequentMistakes.map((item) => (
                  <li
                    key={item.mistake}
                    className="flex items-center justify-between gap-2 text-xs bg-red-50 border border-red-200 text-red-900 rounded-lg px-3 py-2"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span className="truncate">{item.mistake}</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold shrink-0">
                      {item.count}×
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Simple Improvement Suggestion */}
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 text-xs text-slate-700 leading-relaxed">
            <span className="font-semibold text-slate-900">
              {language === 'hi' ? 'सुझाव: ' : 'Improvement Tip: '}
            </span>
            {language === 'hi' ? summary.suggestionHi : summary.suggestionEn}
          </div>

          {/* Hydration Reminder */}
          <div className="flex items-center gap-3 border border-cyan-200 bg-cyan-50 text-cyan-950 rounded-lg p-3 text-xs">
            <Droplets className="w-5 h-5 text-cyan-700 shrink-0" />
            <div>
              <p className="font-semibold">{labels.hydrationTitle}</p>
              <p className="text-cyan-800 mt-0.5">{labels.hydrationMessage}</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold bg-[#0B1324] hover:bg-slate-800 text-cyan-300 rounded-lg transition-colors cursor-pointer"
          >
            {language === 'hi' ? 'ठीक है' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
