# FormMate — AI Fitness & Pose Corrector

Real-time posture correction, joint-angle tracking, wrong-pose alarm, Guided & Auto-Correction modes, Custom Workout Builder, and Light / Dark / Emerald themes built with React, TypeScript, Vite, Tailwind CSS, and MediaPipe Pose.

## Run Locally (Outside VS Code)

1. Make sure **Node.js 18+** (or 20+) is installed.
2. Open a terminal inside this folder and install dependencies (this also copies the local MediaPipe WASM files into `public/wasm` automatically):
   ```bash
   npm install
   ```
3. Start the local dev server:
   ```bash
   npm run dev
   ```
4. Open **(https://ml-mini-project-2nd-sem.vercel.app/)** in Chrome, Edge, or Firefox and allow webcam permission (or use **Test Video** to upload a workout clip).

## Build for Production

```bash
npm run build
```
