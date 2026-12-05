/**
 * 9. Predefined Hindi & English messages.
 * Using simple lookup dictionaries instead of external translation APIs
 * makes the code transparent, offline-friendly, and easy to explain in viva.
 */

export const UI_LABELS = {
  en: {
    postureCorrect: 'POSTURE STATUS: CORRECT',
    postureWrong: 'POSTURE STATUS: WRONG — FIX NEEDED',
    postureWarning: 'POSTURE STATUS: ADJUST FORM',
    postureWaiting: 'POSTURE STATUS: WAITING',
    repsTitle: 'Correct Reps Completed',
    holdTitle: 'Valid Hold Timer',
    formWarnings: 'Form Warnings',
    notCounted: 'Not counted as reps',
    cameraGuide: 'Camera Position',
    speedMonitor: 'Exercise Speed',
    romIndicator: 'Range of Motion',
    symmetryCheck: 'Left / Right Balance',
    romLow: 'Low',
    romGood: 'Good',
    romFull: 'Full',
    hydrationTitle: 'Hydration Reminder',
    hydrationMessage: 'Take a water break! Drink a few sips before your next set.',
    pauseWorkout: 'Pause Workout',
    resumeWorkout: 'Resume Workout',
    skipExercise: 'Skip Exercise',
    restartExercise: 'Restart Exercise',
    endWorkout: 'End Workout',
    easierAlternative: 'Beginner Alternative',
    dailyChallenge: 'Daily Workout Challenge',
    startChallenge: 'Start Challenge',
    challengeDone: 'Completed Today',
    accuracyScore: 'Form Accuracy Score',
    mistakeReportTitle: 'Workout Mistake Report & Summary',
  },
  hi: {
    postureCorrect: 'मुद्रा स्थिति: बिल्कुल सही',
    postureWrong: 'मुद्रा स्थिति: गलत — सुधारें',
    postureWarning: 'मुद्रा स्थिति: थोड़ा सुधारें',
    postureWaiting: 'मुद्रा स्थिति: प्रतीक्षा में',
    repsTitle: 'सही रेप्स पूरे हुए',
    holdTitle: 'सही होल्ड टाइमर',
    formWarnings: 'गलत मुद्रा चेतावनी',
    notCounted: 'रेप में नहीं गिना गया',
    cameraGuide: 'कैमरा स्थिति',
    speedMonitor: 'व्यायाम की गति',
    romIndicator: 'गति सीमा (ROM)',
    symmetryCheck: 'बायां / दायां संतुलन',
    romLow: 'कम (Low)',
    romGood: 'अच्छा (Good)',
    romFull: 'पूर्ण (Full)',
    hydrationTitle: 'पानी पीने की याद दिलाना',
    hydrationMessage: 'पानी पीने का ब्रेक लें! अगले सेट से पहले थोड़ा पानी पिएं।',
    pauseWorkout: 'वर्कआउट रोकें',
    resumeWorkout: 'जारी रखें',
    skipExercise: 'अगला व्यायाम',
    restartExercise: 'फिर से शुरू करें',
    endWorkout: 'वर्कआउट समाप्त करें',
    easierAlternative: 'शुरुआती आसान विकल्प',
    dailyChallenge: 'आज का वर्कआउट चैलेंज',
    startChallenge: 'चैलेंज शुरू करें',
    challengeDone: 'आज पूरा हुआ',
    accuracyScore: 'फॉर्म सटीकता स्कोर',
    mistakeReportTitle: 'वर्कआउट गलती रिपोर्ट और सारांश',
  },
} as const;

/**
 * Simple keyword-based Hindi translator for live posture headlines and cues.
 * Falls back cleanly to a clear general Hindi cue if an exact phrase is not mapped.
 */
const PHRASE_MAP: Array<[string, string]> = [
  ['Correct Form: Full bicep contraction!', 'सही मुद्रा: बाइसेप पूरा मोड़ा गया!'],
  ['Extended at bottom — curl up smoothly', 'नीचे हाथ सीधा है — अब धीरे ऊपर मोड़ें'],
  ['Good posture — elbow stays pinned', 'अच्छी मुद्रा — कोहनी शरीर के पास स्थिर है'],
  ['Wrong Posture: Upper arm swinging forward', 'गलत मुद्रा: ऊपरी बांह आगे झूल रही है'],
  ['Pin your elbow next to your ribs! Only your forearm should move.', 'अपनी कोहनी को पसलियों से सटाकर रखें! केवल आगे का हाथ हिलाएं।'],
  ['Correct Form: Great squat depth!', 'सही मुद्रा: स्क्वैट की गहराई बिल्कुल सही है!'],
  ['Standing Tall: Ready for next squat', 'सीधे खड़े हैं: अगले स्क्वैट के लिए तैयार'],
  ['Wrong Posture: Chest collapsing forward', 'गलत मुद्रा: छाती आगे झुक रही है'],
  ['Keep your chest proud and look forward! Sit hips back instead of bending at the waist.', 'छाती सीधी रखें और सामने देखें! कमर से झुकने के बजाय कूल्हों को पीछे ले जाएं।'],
  ['Go Deeper: Lower hips toward parallel', 'थोड़ा और नीचे जाएं: जांघों को फर्श के समानांतर लाएं'],
  ['Wrong Posture: Hips are sagging', 'गलत मुद्रा: कूल्हे नीचे झुक रहे हैं'],
  ['Wrong Posture: Hips are sagging or piking', 'गलत मुद्रा: कमर नीचे झुक रही है या ऊपर उठ रही है'],
  ['Tuck your tailbone and squeeze your abs to lift hips into a straight line.', 'पेट को टाइट करें और कूल्हों को कंधों व टखनों की सीध में लाएं।'],
  ['Correct Form: Straight plank — timer running!', 'सही मुद्रा: प्लैंक बिल्कुल सीधा है — टाइमर चल रहा है!'],
  ['Wrong Posture: Keep your knees straight', 'गलत मुद्रा: घुटने बिल्कुल सीधे रखें'],
  ['Wrong Posture: Knees caving inward', 'गलत मुद्रा: घुटने अंदर की ओर मुड़ रहे हैं'],
  ['Push your knees outward in line with your toes to protect knee joints.', 'घुटनों को बाहर की ओर पंजों की सीध में रखें।'],
  ['Wrong Posture: Arms are uneven', 'गलत मुद्रा: दोनों हाथ बराबर ऊंचाई पर नहीं हैं'],
  ['Wrong Posture: Arms raised too high', 'गलत मुद्रा: हाथ कंधों से बहुत ऊपर जा रहे हैं'],
  ['Wrong Posture: Keep your chest upright', 'गलत मुद्रा: अपनी छाती सीधी रखें'],
  ['Wrong Posture: Keep torso upright', 'गलत मुद्रा: धड़ को सीधा रखें'],
  ['Correct Form: Full overhead jack!', 'सही मुद्रा: हाथ पूरे ऊपर गए!'],
  ['Correct Form: Full glute bridge lockout!', 'सही मुद्रा: कूल्हे पूरे ऊपर उठे!'],
  ['Wrong Posture: Feet are too far away', 'गलत मुद्रा: पैर कूल्हों से बहुत दूर हैं'],
];

export function getLocalizedText(
  englishText: string,
  lang: 'en' | 'hi',
  status?: 'correct' | 'wrong' | 'warning' | 'idle'
): string {
  if (lang === 'en') return englishText;

  for (const [en, hi] of PHRASE_MAP) {
    if (englishText === en || englishText.includes(en)) {
      return hi;
    }
  }

  // Friendly fallback by status so Hindi mode is always understandable
  if (status === 'correct') {
    return 'सही मुद्रा! इसी तरह नियंत्रण के साथ अभ्यास जारी रखें।';
  }
  if (status === 'wrong') {
    return 'गलत मुद्रा: कृपया अपनी पीठ और जोड़ों को सही सीध में लाएं।';
  }
  if (status === 'warning') {
    return 'थोड़ा सुधारें: गति और मुद्रा को लक्ष्य सीमा में लाएं।';
  }
  return 'कैमरे के सामने सही दूरी पर खड़े हों।';
}
