import { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { CATEGORY_META, EXERCISES } from '../data/exercises';
import {
  BEGINNER_ALTERNATIVES,
  EQUIPMENT_OPTIONS,
  isExerciseSuitableForEquipment,
} from '../data/fitnessPlanExtras';
import { UI_LABELS } from '../data/hindiMessages';
import type { EquipmentOption, ExerciseCategory, FeedbackLanguage } from '../types/fitness';

interface ExerciseLibraryProps {
  onPracticeExercise: (exerciseId: string) => void;
  language?: FeedbackLanguage;
}

export function ExerciseLibrary({ onPracticeExercise, language = 'en' }: ExerciseLibraryProps) {
  const [filter, setFilter] = useState<'all' | ExerciseCategory>('all');
  const [cameraFilter, setCameraFilter] = useState<'all' | 'Front View' | 'Side View'>('all');
  const [equipmentFilter, setEquipmentFilter] = useState<'all' | EquipmentOption>('all');
  const [query, setQuery] = useState<string>('');

  const labels = UI_LABELS[language];
  const trimmed = query.trim().toLowerCase();

  const visibleExercises = EXERCISES.filter((e) => {
    const matchesCat = filter === 'all' || e.category === filter;
    const matchesCamera =
      cameraFilter === 'all' ||
      e.cameraView === cameraFilter ||
      e.cameraView === 'Front or Side';
    const matchesEquipment =
      equipmentFilter === 'all' || isExerciseSuitableForEquipment(e.id, equipmentFilter);
    const matchesQuery =
      !trimmed ||
      e.name.toLowerCase().includes(trimmed) ||
      e.targetMuscles.toLowerCase().includes(trimmed) ||
      e.categoryLabel.toLowerCase().includes(trimmed);
    return matchesCat && matchesCamera && matchesEquipment && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Cool Midnight Header Card */}
      <div className="bg-[#0B1324] text-white border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Complete 5-Category Fitness Plan
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 max-w-2xl">
              Browse all {EXERCISES.length} guided exercises across Warmup, Upper Body, Lower Body,
              Core, and Glutes. Pick any movement to launch live posture correction.
            </p>
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises or muscles..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Category + Camera Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'all'
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              All ({EXERCISES.length})
            </button>
            {CATEGORY_META.map((cat) => {
              const count = EXERCISES.filter((e) => e.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilter(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === cat.id
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cat.label.replace(' Routines', '')} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
              {(['all', 'Front View', 'Side View'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setCameraFilter(view)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraFilter === view
                      ? 'bg-slate-700 text-cyan-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {view === 'all' ? 'All Views' : view}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by equipment"
              value={equipmentFilter}
              onChange={(e) => setEquipmentFilter(e.target.value as 'all' | EquipmentOption)}
              className="px-2.5 py-1.5 text-xs font-medium bg-slate-900 border border-slate-700 text-slate-200 rounded-lg focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value="all">All Equipment</option>
              {EQUIPMENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {language === 'hi' ? opt.labelHi : opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Category Cards Grid */}
      {visibleExercises.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">No exercises match your filters</p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setCameraFilter('all');
              setEquipmentFilter('all');
              setQuery('');
            }}
            className="mt-3 px-4 py-2 text-xs font-semibold bg-[#0B1324] text-cyan-300 rounded-lg cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleExercises.map((ex) => (
            <article
              key={ex.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-cyan-400 transition-colors"
            >
              <div>
                <div className="text-xs font-medium text-cyan-800">
                  {ex.categoryLabel} · {ex.difficulty} · {ex.cameraView}
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-1">{ex.name}</h3>
                <p className="text-xs text-slate-600 mt-1">{ex.targetMuscles}</p>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-700">Angle Threshold Rules</p>
                    <ul className="mt-1 space-y-1 text-slate-600">
                      {ex.thresholdsSummary.map((rule) => (
                        <li key={rule}>• {rule}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="font-semibold text-slate-700">Wrong Form Alerts</p>
                    <ul className="mt-1 space-y-1 text-slate-600">
                      {ex.commonMistakes.map((m) => (
                        <li key={m}>• {m}</li>
                      ))}
                    </ul>
                  </div>

                  {BEGINNER_ALTERNATIVES[ex.id] && (
                    <div className="border border-cyan-200 bg-cyan-50/70 rounded-lg px-3 py-2">
                      <span className="font-semibold text-cyan-900">{labels.easierAlternative}: </span>
                      <span className="font-bold text-slate-900">
                        {language === 'hi'
                          ? BEGINNER_ALTERNATIVES[ex.id].easierNameHi
                          : BEGINNER_ALTERNATIVES[ex.id].easierName}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Default: {ex.defaultTarget} {ex.unit}
                </span>
                <button
                  type="button"
                  onClick={() => onPracticeExercise(ex.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0B1324] hover:bg-slate-800 text-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Practice Exercise
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
