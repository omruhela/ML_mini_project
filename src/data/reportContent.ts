import type { TeamInfo } from '../types/fitness';

export const DEFAULT_TEAM_INFO: TeamInfo = {
  projectTitle: 'AI Fitness and Pose Corrector System',
  subtitle: 'Real-Time Exercise Form Guidance, Auto-Detection & Repetition Tracking',
  collegeName: 'Department of Computer Engineering · Second Year Mini Project',
  department: 'B.E. / B.Tech Computer Science & Engineering (Semester IV)',
  semester: 'Second Year (SE / 2nd Year)',
  academicYear: '2026–2027',
  guideName: 'Prof. Project Guide',
  members: [
    {
      name: 'Team Member 1',
      rollNo: 'SE-01',
      role: 'Pose Landmark Pipeline & Webcam Integration',
    },
    {
      name: 'Team Member 2',
      rollNo: 'SE-02',
      role: 'Joint Angle Math & Posture Rule Engine',
    },
    {
      name: 'Team Member 3',
      rollNo: 'SE-03',
      role: 'Auto-Correction Classifier & Rep State Machine',
    },
    {
      name: 'Team Member 4',
      rollNo: 'SE-04',
      role: 'UI/UX Design, Exercise Library & Documentation',
    },
  ],
};

export interface ReportSectionPage {
  pageNumber: number;
  chapterTitle: string;
  heading: string;
  paragraphs: string[];
  bullets?: Array<{ title: string; detail: string }>;
  table?: {
    headers: string[];
    rows: string[][];
  };
  formulaBox?: {
    title: string;
    lines: string[];
  };
}

export function buildTenPageReport(team: TeamInfo): ReportSectionPage[] {
  return [
    // PAGE 1: Title & Abstract
    {
      pageNumber: 1,
      chapterTitle: 'Cover & Project Overview',
      heading: team.projectTitle,
      paragraphs: [
        team.subtitle,
        `Submitted by a 4-member Second Year Engineering team (${team.department}, Academic Year ${team.academicYear}) under the guidance of ${team.guideName}.`,
        'Abstract: Many students and home workout enthusiasts perform bodyweight and dumbbell exercises with incorrect posture due to the lack of real-time coaching. Personal trainers are expensive, and pre-recorded video tutorials cannot detect or correct mistakes mid-set. This mini project implements a lightweight, privacy-first web application powered by pre-trained MediaPipe Pose (33 body landmarks) and rule-based vector trigonometry.',
        'The application runs completely locally on standard laptop or mobile CPU without uploading video frames to any cloud server. It supports 25 complete exercises across five fitness categories—Warmup Routines, Upper Body, Lower Body, Core, and Glutes (5 exercises per category)—and offers both Guided Mode (manual exercise selection and target rep counter) and Auto-Correction Mode (automatic exercise recognition and real-time posture validation).',
      ],
      table: {
        headers: ['Roll No.', 'Student Name', 'Assigned Module & Responsibility'],
        rows: team.members.map((m) => [m.rollNo, m.name, m.role]),
      },
    },

    // PAGE 2: Problem Statement & Objectives
    {
      pageNumber: 2,
      chapterTitle: 'Chapter 1 · Problem Statement & Objectives',
      heading: '1. Problem Statement & Core Project Objectives',
      paragraphs: [
        '1.1 Problem Statement: Home workouts and self-guided student fitness routines have grown rapidly, yet beginners often struggle with improper joint alignment, shallow range of motion, or dangerous back rounding. Without immediate feedback, incorrect repetition reinforces poor muscle memory, lowers workout effectiveness, and increases the risk of knee, shoulder, and lower-back strain.',
        '1.2 Why Existing Solutions Fall Short: One-on-one personal trainers are costly and inaccessible for most college students. Static fitness apps and video tutorials are passive—they demonstrate an ideal movement, but cannot tell a user when their hips are sagging in a plank or when their elbow is drifting forward during a bicep curl.',
      ],
      bullets: [
        {
          title: 'Objective 1 — Hardware-Free Pose Tracking',
          detail:
            'Use a standard built-in laptop or smartphone webcam to extract 33 skeletal landmarks in real time without wearables or depth sensors.',
        },
        {
          title: 'Objective 2 — Explicit Correct vs. Wrong Posture Feedback',
          detail:
            'Highlight flagged joints in red/amber with clear corrective cues when posture breaks, and confirm in green when alignment is safe.',
        },
        {
          title: 'Objective 3 — Form-Validated Repetition Counting',
          detail:
            'Count repetitions only when the user completes a full range of motion while maintaining acceptable posture; skip invalid reps automatically.',
        },
        {
          title: 'Objective 4 — Dual Operating Modes & Simplicity',
          detail:
            'Provide both Guided Mode (manual selection + rep target) and Auto-Correction Mode, while keeping code modular and easy for 2nd-year students to explain.',
        },
      ],
    },

    // PAGE 3: Real-World Impact, Scope & Feasibility
    {
      pageNumber: 3,
      chapterTitle: 'Chapter 2 · Real-World Impact & Feasibility',
      heading: '2. Benefits, Privacy & Student Mini-Project Scope',
      paragraphs: [
        '2.1 Real-World Impact: Providing an always-on, zero-cost virtual posture coach helps beginners and college students build safe movement habits at home or in hostel rooms. Over time, instant mid-set cues build accurate muscle memory and reduce preventable joint injuries.',
        '2.2 Privacy-First Local Processing: Unlike cloud video analysis services, MediaPipe Pose executes inside the local browser session (via WebAssembly / CPU). Raw camera frames never leave the user’s device, making the application fast, private, and free of server hosting costs.',
      ],
      bullets: [
        {
          title: 'Injury Prevention',
          detail:
            'Warns users immediately when joint angles enter risky zones—such as excessive forward torso lean in squats, sagging hips in planks, or valgus knee collapse in sumo squats.',
        },
        {
          title: 'Better Muscle Engagement',
          detail:
            'Ensures full range of motion (for example, curling all the way below 50° and extending past 150°) rather than counting rushed half-reps.',
        },
        {
          title: 'Accessibility & Practice Simulator',
          detail:
            'Works on any webcam device, and also includes a built-in Practice Simulator so team members can demonstrate Good Form vs. Wrong Form on a projector even without a live camera.',
        },
        {
          title: 'Mini-Project Feasibility',
          detail:
            'By leveraging pre-trained MediaPipe Pose instead of training a deep neural network from scratch, a 4-student 2nd-year team can build, test, and document the complete system in 2–3 weeks.',
        },
      ],
    },

    // PAGE 4: System Architecture & Technology Stack
    {
      pageNumber: 4,
      chapterTitle: 'Chapter 3 · System Architecture & Tech Stack',
      heading: '3. Architecture Pipeline & Technology Choices',
      paragraphs: [
        '3.1 System Pipeline: The application follows a four-stage real-time pipeline running at ~30 frames per second: (1) Video Frame Acquisition via WebRTC getUserMedia or the built-in Practice Simulator, (2) 33-Keypoint Pose Estimation using MediaPipe Pose Landmarker Lite, (3) Trigonometric Angle Computation in pure TypeScript, and (4) Rule-Based Form Evaluation & Rep State Machine.',
        '3.2 Alignment with Proposal Stack: The original mini-project proposal outlined Python, OpenCV, MediaPipe Pose, and NumPy with an optional Flask/Streamlit web interface. To make the app immediately interactive in a browser without desktop installation friction, our implementation adapts the exact same MediaPipe Pose + vector math logic to TypeScript, React, and HTML5 Canvas, while keeping the architecture identical and straightforward to explain.',
      ],
      table: {
        headers: ['Layer', 'Technology Used', 'Role in Application'],
        rows: [
          ['Pose AI Model', 'MediaPipe Pose Landmarker (Lite)', 'Pre-trained 33-point human skeleton detection (CPU)'],
          ['Angle Engine', 'TypeScript Vector Trigonometry', 'Computes 0°–180° joint angles via atan2(y, x)'],
          ['Auto Classifier', 'Sliding-Window Rule Classifier', 'Identifies active exercise across 20 recent frames'],
          ['Frontend UI', 'React 19, Tailwind CSS, Canvas', 'Draws color-coded skeleton, feedback cards & counters'],
          ['Voice & Export', 'Web Speech API & jsPDF', 'Optional spoken posture cues & 10-page PDF generator'],
        ],
      },
    },

    // PAGE 5: Mathematical Model & Angle Calculation
    {
      pageNumber: 5,
      chapterTitle: 'Chapter 4 · Mathematical Model',
      heading: '4. Landmark Coordinates & Vector Angle Trigonometry',
      paragraphs: [
        '4.1 Normalized Coordinate System: MediaPipe Pose returns 33 body landmarks indexed 0 through 32. Each landmark contains normalized (x, y) coordinates ranging from 0.0 to 1.0 relative to image width and height, along with a visibility score (0.0 to 1.0). Before computing any angle, our visibility guard verifies that all required joints exceed 0.45 confidence.',
        '4.2 Picking the Best Camera Side: For side-view exercises (Squat, Push-Up, Plank, Glute Bridge, Bicep Curl), the helper function pickVisibleSide() sums landmark visibility scores for left vs. right shoulder, hip, and knee, and automatically evaluates the side facing the camera most clearly.',
        '4.3 Torso & Spine Tilt Metric: In addition to 3-point joint angles, vertical posture checks use angleFromVertical(hip, shoulder) = atan2(|dx|, |dy|) × (180 / π) to measure how many degrees the user’s back leans forward from upright.',
      ],
      formulaBox: {
        title: 'Core 3-Point Joint Angle Formula (Points A -> Vertex B -> C)',
        lines: [
          'radians = atan2(C.y - B.y, C.x - B.x) - atan2(A.y - B.y, A.x - B.x)',
          'degrees = |radians * (180 / PI)|',
          'if (degrees > 180) degrees = 360 - degrees',
          'Example (Bicep Curl): A = Shoulder(11), B = Elbow(13), C = Wrist(15)',
        ],
      },
    },

    // PAGE 6: Exercise Plan Part 1 (Warmup & Upper Body)
    {
      pageNumber: 6,
      chapterTitle: 'Chapter 5 · Exercise Rules (Warmup & Upper Body)',
      heading: '5. Warmup Routines & Upper Body Thresholds',
      paragraphs: [
        'To provide a complete workout experience, the application organizes 25 exercises into five physiological groups (5 per category). Warmup routines prepare joints and elevate heart rate safely, while Upper Body exercises monitor elbow flexion, overhead symmetry, and plank alignment.',
      ],
      table: {
        headers: ['Category', 'Exercise', 'Key Angle Thresholds', 'Wrong Posture Trigger'],
        rows: [
          ['Warmup', 'Jumping Jacks', 'Shoulder > 135° top; < 38° reset', 'Half-raised arms or feet kept narrow'],
          ['Warmup', 'Overhead Arm Reach', 'Shoulder > 148°; Elbow > 150°', 'Sharp elbow bending during reach'],
          ['Warmup', 'High Knees March', 'Hip lift < 96°; Torso lean < 18°', 'Leaning torso backwards (> 20°)'],
          ['Warmup', 'Standing Torso Twist', 'Wrist crosses midline; Tilt < 12°', 'Dropping one shoulder sideways'],
          ['Warmup', 'Butt Kicks Warmup', 'Knee curl < 76°; Reset > 152°', 'Leaning chest forward (> 22°)'],
          ['Upper Body', 'Bicep Curl', 'Elbow < 52° top; > 148° bottom', 'Upper arm swinging forward (> 28°)'],
          ['Upper Body', 'Shoulder Press', 'Avg elbow > 158°; Wrists > nose', 'Asymmetric arms (> 25°) or back lean'],
          ['Upper Body', 'Push-Up', 'Elbow < 98° down; > 156° up', 'Body line < 155° (hips sagging/piking)'],
          ['Upper Body', 'Lateral Raise', 'Shoulder 78°–112° peak; < 30° down', 'Raising arms > 118° (shoulder shrug)'],
          ['Upper Body', 'Overhead Tricep Ext.', 'Elbow < 78° stretch; > 155° up', 'Dropping elbows below shoulder height'],
        ],
      },
    },

    // PAGE 7: Exercise Plan Part 2 (Lower Body, Core & Glutes)
    {
      pageNumber: 7,
      chapterTitle: 'Chapter 6 · Exercise Rules (Lower, Core & Glutes)',
      heading: '6. Lower Body, Core & Glute Thresholds',
      paragraphs: [
        'Lower Body, Core, and Glute movements require strict spinal alignment to prevent knee and lumbar strain. Isometric holds (Plank, Side Plank, Wall Sit) use a continuous timer that advances only while form thresholds stay green.',
      ],
      table: {
        headers: ['Category', 'Exercise', 'Key Angle Thresholds', 'Wrong Posture Trigger'],
        rows: [
          ['Lower Body', 'Bodyweight Squat', 'Knee 70°–105° bottom; > 158° up', 'Torso lean > 44° or shallow depth'],
          ['Lower Body', 'Forward Lunge', 'Front knee 80°–105°; > 156° up', 'Torso leaning forward (> 24°)'],
          ['Lower Body', 'Sumo Squat', 'Knee < 112° bottom; Wide stance', 'Knees caving inward (knee valgus)'],
          ['Lower Body', 'Standing Calf Raise', 'Knee > 160° straight; Heel lift', 'Bending knees to bounce upward'],
          ['Lower Body', 'Wall Sit Hold', 'Knee 78°–105° hold; Lean < 16°', 'Sitting too high (> 110° knees)'],
          ['Core', 'Forearm / High Plank', 'Shoulder–Hip–Ankle 162°–195°', 'Sagging lower back or piked hips'],
          ['Core', 'Mountain Climbers', 'Hip drive < 92°; Reset > 152°', 'Hips bouncing above shoulder line'],
          ['Core', 'Standing Bicycle Crunch', 'Hip < 96° & opposite elbow close', 'Shallow knee lift without twist'],
          ['Core', 'Side Plank Hold', 'Side line 160°–195°', 'Bottom hip sagging toward floor'],
          ['Core', 'Standing Side Bend', 'Lateral tilt 16°–34°; < 7° reset', 'Over-bending spine past 38°'],
          ['Glutes', 'Glute Bridge', 'Hip extension 162°–180° top', 'Feet too far away (knee > 125°)'],
          ['Glutes', 'Donkey Kick', 'Hip kickback > 138°; Reset < 98°', 'Incomplete kick height'],
          ['Glutes', 'Reverse Glute Lunge', 'Front knee < 105°; Reset > 156°', 'Chest collapsing forward (> 26°)'],
          ['Glutes', 'Fire Hydrant', 'Hip abduction > 126°; Tilt < 14°', 'Tilting torso sideways to cheat lift'],
          ['Glutes', 'Single-Leg RDL', 'Hip hinge < 115°; Line > 150°', 'Rounding upper back during hinge'],
        ],
      },
    },

    // PAGE 8: Guided Mode vs Auto-Correction Mode & Rep Counter
    {
      pageNumber: 8,
      chapterTitle: 'Chapter 7 · Dual Modes & Rep Counting Logic',
      heading: '7. Guided Mode vs. Auto-Correction Mode',
      paragraphs: [
        '7.1 Guided Mode (Manual Selection): Users select any of the 5 workout categories and pick an exercise along with a custom target (e.g., 5, 10, 12, 15, or 20 reps, or 20–30 seconds for Plank). The UI displays dedicated setup tips, live angle readouts, and tracks Valid Reps vs. Form Warnings separately.',
        '7.2 Auto-Correction Mode: When switched to Auto-Correction Mode, the system passes every frame through summarizeFrame() into a 22-frame sliding window. By comparing horizontal vs. vertical body span, knee flexion range, elbow flexion range, wrist height relative to nose/shoulders, and ankle spread, classifyExerciseFromHistory() automatically identifies which exercise is being performed and applies its posture rules.',
        '7.3 Rep Validation State Machine: Each non-hold exercise transitions between two states: "ready" and "peak_reached". Reaching the target peak/bottom angle in Correct Form sets state = "peak_reached". Returning to the reset angle increments Valid Reps by 1. If a "wrong" posture flag occurs during the repetition, the rep is rejected and logged under Form Warnings.',
      ],
      bullets: [
        {
          title: 'Visual Dual-Coding',
          detail:
            'Skeleton bones and joints turn green during valid posture and red/amber on the exact flagged joint during errors, paired with explicit text banners.',
        },
        {
          title: 'Optional Voice Coach',
          detail:
            'Uses browser Web Speech Synthesis (rate-limited every 2.2–3.2 seconds) to call out rep numbers and posture corrections hands-free.',
        },
      ],
    },

    // PAGE 9: Testing, Verification & Team Contributions
    {
      pageNumber: 9,
      chapterTitle: 'Chapter 8 · Testing & Team Work Distribution',
      heading: '8. Verification Test Cases & 4-Student Work Split',
      paragraphs: [
        '8.1 Functional Verification: Every exercise was tested under both Correct Form and Intentional Mistake scenarios using both Live Webcam tracking and the built-in Practice Simulator. The table below summarizes key validation test cases.',
      ],
      table: {
        headers: ['Test Case', 'Input Condition', 'Expected System Output', 'Status'],
        rows: [
          ['TC-01 Bicep Curl', 'Elbow 45° peak, upper arm still', 'Green skeleton, +1 Valid Rep on reset', 'Pass'],
          ['TC-02 Bicep Curl Error', 'Upper arm swings > 28° forward', 'Red flag on shoulder/elbow, rep skipped', 'Pass'],
          ['TC-03 Squat Depth & Back', 'Knee 88°, torso lean 22°', 'Green "Great squat depth!", rep counted', 'Pass'],
          ['TC-04 Squat Lean Error', 'Torso leans > 44° forward', 'Red warning "Chest collapsing forward"', 'Pass'],
          ['TC-05 Plank Hold', 'Body line 174° straight vs 145° sag', 'Timer runs only when >= 162°', 'Pass'],
          ['TC-06 Auto-Detect Mode', 'User performs Jumping Jacks / Push-Up', 'Auto-switches rule set & counts reps', 'Pass'],
        ],
      },
      bullets: team.members.map((m) => ({
        title: `${m.name} (${m.rollNo})`,
        detail: m.role,
      })),
    },

    // PAGE 10: Limitations, Future Scope & Conclusion
    {
      pageNumber: 10,
      chapterTitle: 'Chapter 9 · Limitations, Future Scope & Conclusion',
      heading: '9. Limitations, Future Enhancements & Conclusion',
      paragraphs: [
        '9.1 Known Limitations: Because a standard webcam captures a single 2D video stream, exercises performed completely sideways or in poor lighting may occasionally suffer from landmark occlusion (one limb hiding behind the other). Additionally, MediaPipe Pose tracks body posture well, but cannot measure external dumbbell weight.',
        '9.2 Future Scope: Future versions can add (1) multi-angle depth calibration using MediaPipe 3D world landmarks, (2) custom workout routine playlists that chain Warmup -> Upper/Lower -> Core -> Glutes automatically with rest timers, and (3) CSV / PDF weekly progress reports synced across devices.',
        '9.3 Conclusion: FormMate successfully achieves all objectives of our Second Year Engineering Mini Project proposal. It demonstrates how pre-trained computer vision models combined with clean engineering geometry can deliver practical, privacy-preserving real-time fitness coaching accessible to anyone with a webcam.',
      ],
      bullets: [
        {
          title: 'Reference 1',
          detail: 'Google MediaPipe Pose Landmarker Documentation — 33-Keypoint BlazePose Topology.',
        },
        {
          title: 'Reference 2',
          detail: 'Project Proposal: "AI Fitness and Pose Corrector System — Real-Time Exercise Form Guidance & Repetition Tracking".',
        },
      ],
    },
  ];
}
