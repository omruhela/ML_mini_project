import { useEffect, useState } from 'react';
import { Download, Moon, Sparkles, Sun } from 'lucide-react';
import { CustomWorkoutBuilder } from './components/CustomWorkoutBuilder';
import { ExerciseLibrary } from './components/ExerciseLibrary';
import { WorkoutStudio } from './components/WorkoutStudio';
import type { CustomWorkoutItem, FeedbackLanguage } from './types/fitness';

type AppTab = 'studio' | 'builder' | 'library';
type AppTheme = 'light' | 'dark' | 'emerald';

const THEME_STORAGE_KEY = 'formmate-theme';

function readInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'emerald') {
    return saved;
  }
  return 'light';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('bicep-curl');
  const [language, setLanguage] = useState<FeedbackLanguage>('en');
  const [customWorkoutPlan, setCustomWorkoutPlan] = useState<CustomWorkoutItem[] | null>(null);
  const [theme, setTheme] = useState<AppTheme>(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const handlePracticeFromLibrary = (exerciseId: string) => {
    setCustomWorkoutPlan(null);
    setSelectedExerciseId(exerciseId);
    setActiveTab('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCustomWorkout = (items: CustomWorkoutItem[]) => {
    if (items.length === 0) return;
    setCustomWorkoutPlan(items);
    setSelectedExerciseId(items[0].exerciseId);
    setActiveTab('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'studio', label: 'Workout Studio' },
    { id: 'builder', label: 'Workout Builder' },
    { id: 'library', label: 'Exercise Library' },
  ];

  const themeOptions: Array<{ id: AppTheme; label: string; icon: typeof Sun }> = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'emerald', label: 'Emerald', icon: Sparkles },
  ];

  return (
    <div
      data-theme={theme}
      className="app-theme min-h-screen bg-[#EFF4F9] text-slate-900 flex flex-col transition-colors duration-200"
    >
      {/* Three-Zone Top Bar */}
      <header className="app-header sticky top-0 z-30 bg-[#0B1324] text-white border-b border-slate-800">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('studio');
            }}
            className="text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            FormMate
          </a>

          {/* Zone 2: Clean Text Navigation Links */}
          <nav className="flex items-center gap-4 sm:gap-7 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    isActive
                      ? 'text-cyan-300 border-cyan-400'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-slate-500'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: App Theme Switcher */}
          <div
            role="group"
            aria-label="Color theme"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-slate-700/80 shrink-0"
          >
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'studio' && (
          <div className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                  Real-Time AI Pose Corrector &amp; Rep Counter
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Switch between Guided Mode and Auto-Correction Mode across Warmup, Upper Body,
                  Lower Body, Core, and Glutes.
                </p>
              </div>
              <div className="text-xs font-medium text-cyan-800 whitespace-nowrap">
                Local MediaPipe Pose · 25 Exercises · Zero Cloud Upload
              </div>
            </div>

            <WorkoutStudio
              selectedExerciseId={selectedExerciseId}
              onSelectExerciseId={setSelectedExerciseId}
              language={language}
              onChangeLanguage={setLanguage}
              customPlan={customWorkoutPlan}
              onClearCustomPlan={() => setCustomWorkoutPlan(null)}
            />
          </div>
        )}

        {activeTab === 'builder' && (
          <CustomWorkoutBuilder
            language={language}
            onStartCustomWorkout={handleStartCustomWorkout}
          />
        )}

        {activeTab === 'library' && (
          <ExerciseLibrary onPracticeExercise={handlePracticeFromLibrary} language={language} />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>FormMate — AI Fitness &amp; Pose Corrector</span>
          <div className="flex flex-wrap items-center gap-4">
            <span>Runs locally in your browser · No video leaves your device</span>
            <a
              href="/FormMate_Source_Code.zip"
              download="FormMate_Source_Code.zip"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-cyan-700" />
              Download Source Code (.zip)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
