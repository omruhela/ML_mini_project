import type { EquipmentOption, FitnessLevel } from '../types/fitness';

/**
 * 5. Predefined Beginner Alternatives for tougher exercises.
 * Easy lookup dictionary so 2nd-year students can explain and extend it in 1 line.
 */
export interface BeginnerAlternative {
  easierName: string;
  easierNameHi: string;
  howToDo: string;
  howToDoHi: string;
}

export const BEGINNER_ALTERNATIVES: Record<string, BeginnerAlternative> = {
  'push-up': {
    easierName: 'Wall Push-Ups',
    easierNameHi: 'वॉल पुश-अप्स (दीवार के सहारे)',
    howToDo: 'Stand an arm-length from a wall, place palms on the wall at chest height, and push smoothly.',
    howToDoHi: 'दीवार से एक हाथ की दूरी पर खड़े हों, हथेलियाँ दीवार पर रखें और आसानी से पुश-अप करें।',
  },
  squat: {
    easierName: 'Chair Squats',
    easierNameHi: 'चेयर स्क्वैट्स (कुर्सी के साथ)',
    howToDo: 'Place a sturdy chair behind you, lightly tap the seat with your hips, and stand back up.',
    howToDoHi: 'अपने पीछे एक मजबूत कुर्सी रखें, हल्के से सीट को छूकर वापस खड़े हो जाएं।',
  },
  plank: {
    easierName: 'Knee Plank',
    easierNameHi: 'नी प्लैंक (घुटनों के बल प्लैंक)',
    howToDo: 'Rest your knees softly on a mat while keeping a straight line from shoulders to knees.',
    howToDoHi: 'घुटनों को मैट पर टिकाएं और कंधों से घुटनों तक शरीर को सीधा रखें।',
  },
  'forward-lunge': {
    easierName: 'Supported Lunges',
    easierNameHi: 'सपोर्टेड लंजेस (सहारे के साथ)',
    howToDo: 'Hold the back of a chair or wall for balance while stepping forward into a shallow lunge.',
    howToDoHi: 'संतुलन के लिए कुर्सी या दीवार का सहारा लेकर हल्का लंज करें।',
  },
  'sumo-squat': {
    easierName: 'Half Sumo Squat',
    easierNameHi: 'हाफ सूमो स्क्वैट',
    howToDo: 'Take a comfortable wide stance and lower halfway down while keeping knees aligned with toes.',
    howToDoHi: 'पैरों को चौड़ा रखकर केवल आधा नीचे बैठें और घुटनों को पंजों की सीध में रखें।',
  },
  'mountain-climbers': {
    easierName: 'Elevated / Slow March Climbers',
    easierNameHi: 'धीमे माउंटेन क्लाइम्बर्स',
    howToDo: 'Place hands on a sturdy bench or table and bring one knee up slowly at a time.',
    howToDoHi: 'हाथों को बेंच या टेबल पर रखकर बारी-बारी से एक-एक घुटना धीरे ऊपर लाएं।',
  },
  'side-plank': {
    easierName: 'Knee Side Plank',
    easierNameHi: 'नी साइड प्लैंक',
    howToDo: 'Bend your bottom knee on the floor at 90° to support your hips while holding the side line.',
    howToDoHi: 'नीचे वाले घुटने को मोड़कर ज़मीन पर टिकाएं और कूल्हों को ऊपर उठाकर सीधा रखें।',
  },
  'single-leg-rdl': {
    easierName: 'Kickstand (Two-Foot) Hinge',
    easierNameHi: 'किकस्टैंड हिप हिंज',
    howToDo: 'Keep your back toes resting lightly on the floor behind you for balance as you hinge.',
    howToDoHi: 'संतुलन के लिए पीछे वाले पैर के पंजे को हल्के से ज़मीन पर टिकाए रखें।',
  },
};

/**
 * 7. Fitness Level Settings (adjusts reps, hold duration, and sets).
 */
export const FITNESS_LEVEL_CONFIG: Record<
  FitnessLevel,
  {
    label: string;
    labelHi: string;
    repMultiplier: number;
    defaultSets: number;
    description: string;
  }
> = {
  beginner: {
    label: 'Beginner',
    labelHi: 'शुरुआती (Beginner)',
    repMultiplier: 0.7,
    defaultSets: 2,
    description: 'Lower reps (2 sets) with gentle range targets.',
  },
  intermediate: {
    label: 'Intermediate',
    labelHi: 'मध्यम (Intermediate)',
    repMultiplier: 1.0,
    defaultSets: 3,
    description: 'Standard reps (3 sets) for regular practice.',
  },
  advanced: {
    label: 'Advanced',
    labelHi: 'उन्नत (Advanced)',
    repMultiplier: 1.4,
    defaultSets: 4,
    description: 'Higher reps (4 sets) for strength endurance.',
  },
};

export function getLevelAdjustedTarget(
  baseTarget: number,
  level: FitnessLevel
): number {
  const mult = FITNESS_LEVEL_CONFIG[level].repMultiplier;
  return Math.max(5, Math.round(baseTarget * mult));
}

/**
 * 8. Equipment Compatibility List (simple predefined conditions).
 */
export const EQUIPMENT_OPTIONS: Array<{
  id: EquipmentOption;
  label: string;
  labelHi: string;
}> = [
  { id: 'none', label: 'No Equipment', labelHi: 'बिना उपकरण' },
  { id: 'dumbbells', label: 'Dumbbells', labelHi: 'डम्बल (Dumbbells)' },
  { id: 'bands', label: 'Resistance Bands', labelHi: 'रेजिस्टेंस बैंड' },
  { id: 'gym', label: 'Gym Equipment', labelHi: 'जिम उपकरण' },
];

export const EXERCISE_EQUIPMENT: Record<string, EquipmentOption[]> = {
  'jumping-jacks': ['none'],
  'arm-circles': ['none', 'bands'],
  'high-knees': ['none'],
  'torso-twist': ['none', 'bands'],
  'butt-kicks': ['none'],
  'bicep-curl': ['none', 'dumbbells', 'bands', 'gym'],
  'shoulder-press': ['none', 'dumbbells', 'bands', 'gym'],
  'push-up': ['none', 'bands', 'gym'],
  'lateral-raise': ['none', 'dumbbells', 'bands', 'gym'],
  'tricep-extension': ['none', 'dumbbells', 'bands', 'gym'],
  squat: ['none', 'dumbbells', 'bands', 'gym'],
  'forward-lunge': ['none', 'dumbbells', 'gym'],
  'sumo-squat': ['none', 'dumbbells', 'gym'],
  'calf-raise': ['none', 'dumbbells', 'gym'],
  'wall-sit': ['none', 'dumbbells'],
  plank: ['none'],
  'mountain-climbers': ['none'],
  'bicycle-crunch': ['none'],
  'side-plank': ['none'],
  'side-bend': ['none', 'dumbbells', 'bands'],
  'glute-bridge': ['none', 'dumbbells', 'bands', 'gym'],
  'donkey-kick': ['none', 'bands'],
  'step-back-lunge': ['none', 'dumbbells', 'gym'],
  'fire-hydrant': ['none', 'bands'],
  'single-leg-rdl': ['none', 'dumbbells', 'bands', 'gym'],
};

export function isExerciseSuitableForEquipment(
  exerciseId: string,
  selectedEquipment: EquipmentOption
): boolean {
  const tags = EXERCISE_EQUIPMENT[exerciseId] ?? ['none'];
  if (selectedEquipment === 'none') {
    return tags.includes('none');
  }
  return tags.includes(selectedEquipment);
}
