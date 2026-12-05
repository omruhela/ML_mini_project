import { useState } from 'react';
import { Plus, Trash2, Play, ArrowUp, ArrowDown } from 'lucide-react';
import { EXERCISES, getExerciseById } from '../data/exercises';
import type { CustomWorkoutItem, FeedbackLanguage } from '../types/fitness';

interface CustomWorkoutBuilderProps {
  language: FeedbackLanguage;
  onStartCustomWorkout: (items: CustomWorkoutItem[]) => void;
}

export function CustomWorkoutBuilder({
  language,
  onStartCustomWorkout,
}: CustomWorkoutBuilderProps) {
  const [selectedExId, setSelectedExId] = useState<string>('squat');
  const [repsOrSec, setRepsOrSec] = useState<number>(12);
  const [sets, setSets] = useState<number>(2);

  const [plan, setPlan] = useState<CustomWorkoutItem[]>([
    { id: 'item-1', exerciseId: 'jumping-jacks', targetCount: 15, sets: 1 },
    { id: 'item-2', exerciseId: 'squat', targetCount: 10, sets: 2 },
    { id: 'item-3', exerciseId: 'push-up', targetCount: 8, sets: 2 },
    { id: 'item-4', exerciseId: 'plank', targetCount: 20, sets: 2 },
  ]);

  const currentExercise = getExerciseById(selectedExId);

  const handleSelectChange = (exId: string) => {
    setSelectedExId(exId);
    const ex = getExerciseById(exId);
    setRepsOrSec(ex.defaultTarget);
  };

  const handleAddItem = () => {
    setPlan((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        exerciseId: selectedExId,
        targetCount: Math.max(3, repsOrSec),
        sets: Math.max(1, sets),
      },
    ]);
  };

  const handleRemove = (id: string) => {
    setPlan((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= plan.length) return;
    setPlan((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[nextIdx];
      copy[nextIdx] = temp;
      return copy;
    });
  };

  const loadPreset = (preset: 'beginner' | 'upper-core' | 'lower-glutes') => {
    if (preset === 'beginner') {
      setPlan([
        { id: `p-${Date.now()}-1`, exerciseId: 'arm-circles', targetCount: 10, sets: 1 },
        { id: `p-${Date.now()}-2`, exerciseId: 'squat', targetCount: 8, sets: 2 },
        { id: `p-${Date.now()}-3`, exerciseId: 'push-up', targetCount: 8, sets: 2 },
        { id: `p-${Date.now()}-4`, exerciseId: 'plank', targetCount: 15, sets: 2 },
      ]);
    } else if (preset === 'upper-core') {
      setPlan([
        { id: `p-${Date.now()}-1`, exerciseId: 'jumping-jacks', targetCount: 15, sets: 1 },
        { id: `p-${Date.now()}-2`, exerciseId: 'bicep-curl', targetCount: 12, sets: 3 },
        { id: `p-${Date.now()}-3`, exerciseId: 'shoulder-press', targetCount: 10, sets: 3 },
        { id: `p-${Date.now()}-4`, exerciseId: 'bicycle-crunch', targetCount: 14, sets: 2 },
      ]);
    } else {
      setPlan([
        { id: `p-${Date.now()}-1`, exerciseId: 'high-knees', targetCount: 14, sets: 1 },
        { id: `p-${Date.now()}-2`, exerciseId: 'sumo-squat', targetCount: 12, sets: 3 },
        { id: `p-${Date.now()}-3`, exerciseId: 'glute-bridge', targetCount: 12, sets: 3 },
        { id: `p-${Date.now()}-4`, exerciseId: 'wall-sit', targetCount: 25, sets: 2 },
      ]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0B1324] text-white border border-slate-800 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              {language === 'hi' ? 'कस्टम वर्कआउट बिल्डर' : 'Custom Workout Builder'}
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              {language === 'hi'
                ? 'अपने पसंदीदा व्यायाम, रेप्स/समय और सेट चुनें और तुरंत वर्कआउट शुरू करें।'
                : 'Select exercises, set your desired repetitions or hold duration, choose number of sets, and launch your personalized routine.'}
            </p>
          </div>

          <button
            type="button"
            disabled={plan.length === 0}
            onClick={() => onStartCustomWorkout(plan)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {language === 'hi' ? 'कस्टम वर्कआउट शुरू करें' : 'Start Custom Workout'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add Exercise Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Add Exercise to Plan</h3>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="builder-ex" className="block font-semibold text-slate-700 mb-1">
                Choose Exercise
              </label>
              <select
                id="builder-ex"
                value={selectedExId}
                onChange={(e) => handleSelectChange(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 font-medium"
              >
                {EXERCISES.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.categoryLabel}: {ex.name} ({ex.isHold ? 'Timed' : 'Reps'})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="builder-target" className="block font-semibold text-slate-700 mb-1">
                  {currentExercise.isHold ? 'Duration (seconds)' : 'Target Repetitions'}
                </label>
                <input
                  id="builder-target"
                  type="number"
                  min={3}
                  max={120}
                  value={repsOrSec}
                  onChange={(e) => setRepsOrSec(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-slate-900 bg-white"
                />
              </div>

              <div>
                <label htmlFor="builder-sets" className="block font-semibold text-slate-700 mb-1">
                  Number of Sets
                </label>
                <input
                  id="builder-sets"
                  type="number"
                  min={1}
                  max={6}
                  value={sets}
                  onChange={(e) => setSets(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-slate-900 bg-white"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#0B1324] hover:bg-slate-800 text-cyan-300 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Exercise
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Quick Starter Templates</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => loadPreset('beginner')}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
              >
                Beginner Full Body
              </button>
              <button
                type="button"
                onClick={() => loadPreset('upper-core')}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
              >
                Upper & Core
              </button>
              <button
                type="button"
                onClick={() => loadPreset('lower-glutes')}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
              >
                Lower & Glutes
              </button>
            </div>
          </div>
        </div>

        {/* Right: Workout Queue */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Your Custom Workout Queue</h3>
              <p className="text-xs text-slate-500">
                {plan.length} exercises · Water break reminder shown between exercises
              </p>
            </div>
            {plan.length > 0 && (
              <button
                type="button"
                onClick={() => setPlan([])}
                className="text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          {plan.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Your custom workout is empty. Add exercises on the left or pick a starter template.
            </p>
          ) : (
            <div className="space-y-2">
              {plan.map((item, idx) => {
                const ex = getExerciseById(item.exerciseId);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 border border-slate-200 rounded-lg px-4 py-3 bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {idx + 1}. {ex.name}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {ex.categoryLabel} ·{' '}
                        <span className="font-mono tabular-nums font-semibold text-cyan-800">
                          {item.sets} {item.sets === 1 ? 'set' : 'sets'} × {item.targetCount}{' '}
                          {ex.unit}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === plan.length - 1}
                        aria-label="Move down"
                        className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label="Remove exercise"
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
