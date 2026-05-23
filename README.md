# Pocket Planner

Pocket Planner is a lightweight Expo React Native app for managing tasks, subtasks, categories, priorities and streaks. It includes local reminders (configurable), overdue highlighting, task export, and productivity insights.

Features
- Add tasks with optional date/time, category, priority and subtasks
- Overdue detection and visual highlighting
- Local notifications (1 day, 3h, 1h, 30m before, plus due-now alert)
- Views: Home, Planner, Add Task, Completed, Settings

Quick start
1. Clone the repo:

```bash
git clone https://github.com/<your-username>/pocket-planner.git
cd pocket-planner
```

2. Install dependencies and native modules:

```bash
npm install
npx expo install
npx expo install expo-notifications @react-native-async-storage/async-storage @react-native-community/datetimepicker expo-font
```

3. Run locally:

```bash
npm start
# or
expo start
```

Notes for building a standalone APK
- Run `npx expo-doctor` and fix any issues (icon sizes, missing `expo-font`, duplicate native modules) before building.
- Use EAS to build a standalone app:

```bash
npx eas build --platform android --profile preview
```

Notifications
- Grant notification permission on device and ensure `expo-notifications` is configured in `app.json` and the native build. Local reminders require a standalone build to function fully (Expo Go does not support them for SDK ≥53).

Contributing
- Open issues or PRs. Please keep native dependency versions in sync with the Expo SDK used in `app.json`.

---
Created from the local project files.
