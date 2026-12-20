<p align="center">
  <img src="./public/readme-banner.svg" alt="Room Mila? — NSUT Dwarka free-room finder banner" width="100%" />
</p>

# Room Mila?

Room Mila? is a client-side web app and installable Progressive Web App (PWA) for checking free classrooms, batch timetables, and faculty schedules at NSUT Dwarka. It also supports live, date-scoped classroom cancellations and temporary bookings backed by verified `@nsut.ac.in` Google Sign-In and Firestore.

---

## Problems It Solves

1. **Finding an empty room between lectures:** Official timetables are distributed per batch as static spreadsheets or PDFs. Determining which rooms are actually unoccupied during a specific period requires manually cross-checking every batch schedule.
2. **Locating a professor:** Students do not have a unified faculty timetable. Room Mila? derives each professor's weekly schedule by scanning `master_timetable.json` across all batches and highlighting their current period.
3. **Out-of-date static schedules:** Classes get cancelled early, professors take leave, and CRs arrange makeup lectures in free classrooms. Static JSON files cannot reflect those same-day changes. Room Mila? overlays temporary, 1-hour live updates on top of the base timetable for the current day only.
4. **Preventing prank edits without needing faculty adoption:** Instead of requiring every professor to actively manage the app, updates can be submitted by any student with a verified `@nsut.ac.in` Google account. Each action is tied to a verified email, roll number, and server timestamp in an immutable audit log.
5. **Keeping timetable data decoupled from app code:** The timetable dataset lives in a separate public repository and is fetched and schema-validated during build time (`prebuild`), so community timetable updates do not require editing application code.

---

## What It Does

| Section | Functionality |
| :--- | :--- |
| **Dashboard** | Shows whether the selected batch has a class right now, counts of free vs. occupied classrooms and labs, an interactive 10-period activity chart (day view and weekday average), and a filterable list of rooms by status (`Free Rooms`, `Occupied`, `Labs`, `All`) and block. |
| **Directory** | Lists all rooms with a 10-period daily strip and expandable Monday–Friday timetable for each room. |
| **Timetable** | Displays the weekly schedule for the selected year, semester, and batch. Clicking any cell jumps the dashboard to that day and period. |
| **Faculty (Find My Teacher)** | Derives every instructor's weekly timetable from `master_timetable.json`, displays current status (`Scheduled`, `Cancelled today`, `Booked extra class`, or `No class scheduled`), shows next class / next free slot, and links to the room. |
| **Blocks** | Groups rooms by academic block (`Block 4`, `Block 5`, `Block 8A`, etc. from `rooms.json`) with per-block free counts and room status. |
| **Profile** | Stores default roll number, year of study, semester, and batch locally in the browser so the app opens directly to the student's context. |
| **Search Bar** | Jumps directly to a room number/label, batch/branch, professor name (or course code), or campus block. |
| **Clock & Calendar Sync** | Reads the device clock every 30 seconds (and on tab focus) to select the active weekday (`MON`–`FRI`) and period automatically. Manual day/period selection overrides sync until reset. |
| **Live Classroom Updates** | Allows cancelling a scheduled non-lab classroom (`Mark Cancelled`) or booking a free non-lab classroom (`Book Room`) for the current date and 1-hour slot. Labs (`type === 'LAB'`) are strictly exempt. Original reporters and admins can undo active overrides. |
| **PWA & Offline Support** | Installs to Android, iOS (Add to Home Screen), and desktop browsers. Static assets, icons, and the bundled timetable dataset are cached via Workbox so core lookup works offline. |

---

## Privacy, Storage & Security

### 1. Local Browser Storage (No Backend Account Required to Browse)

Browsing timetables, searching rooms, finding teachers, and setting defaults require no sign-in. Student preferences never leave the device during normal browsing.

| Storage Key (`localStorage`) | Stored Data | Sent to Server? |
| :--- | :--- | :--- |
| `room-mila-student-profile-v1` | `rollNumber`, `year`, `semester`, `batch`, `onboardingCompleted`, `updatedAt` | No (only `rollNumber` is included in `override_audit_logs` if you explicitly submit or revert a live classroom action). |
| `room-mila-theme` | `'light'` or `'dark'` | No |

You can clear the local profile by clearing site storage or calling the profile reset flow.

### 2. Google Authentication (`@nsut.ac.in` Only)

- Authentication is handled strictly by **Firebase Authentication (Google provider)** via popup flow (`signInWithPopup`). No passwords are stored or handled by this app.
- The provider passes `hd: 'nsut.ac.in'` as an account-picker hint, and both the client and `firestore.rules` enforce `request.auth.token.email_verified == true` and `email.matches('.*@nsut\\.ac\\.in$')` before allowing any classroom cancellation or booking.
- Personal Gmail accounts and unverified accounts are rejected server-side by Firestore security rules.

### 3. PII Isolation in Firestore

Firestore data is split into public schedule state and private accountability records:

| Collection | Access | Contains PII? | Purpose |
| :--- | :--- | :--- | :--- |
| `/slot_overrides/{overrideId}` | Public read (`ACTIVE` status, `limit <= 100`). Create/revert requires verified `@nsut.ac.in` user (revert limited to original creator or admin). | No (stores only first name in `reportedByName`, no email or roll number). | Broadcasts live non-lab cancellations and temporary bookings for the current date and slot. |
| `/override_audit_logs/{logId}` | Read restricted to the actor who created the entry (`actorUid`), registered faculty matching `instructor`, or admins. Append-only (`update` and `delete` denied). | Yes (`actorEmail`, `actorName`, `actorRollNumber`). | Immutable accountability record linking each live edit or revert to a verified college identity and server timestamp. |
| `/admins/{uid}` | Read by self or admin; writes denied via client SDK. | Yes (`email`). | Trusted admin UID markers. |
| `/faculty/{uid}` | Read by self or admin; writes restricted to admins. | Yes (`email`). | Allowlist mapping verified faculty UIDs to canonical instructor names for audit review. |

### 4. Atomicity & Terminal-State Enforcement

- Every create on `/slot_overrides/{overrideId}` executes inside a Firestore `writeBatch` alongside its corresponding `/override_audit_logs/{logId}` record. Security rules enforce `existsAfter(...)`, preventing an override from being created without an audit entry.
- Reverting an active override sets `status` from `'ACTIVE'` to `'REVERTED'`. `'REVERTED'` is terminal for non-admin updates, and each revert writes a `REVERT_OVERRIDE` audit entry.
- Every document write validates required keys, allowed keys (`hasOnly`), string length limits, and regex patterns matching `firebase-blueprint.json`.

### 5. Security Notes & Known Limitations

- **Audit log visibility:** Students can browse and modify live overrides only through verified Google Auth, and `override_audit_logs` are never exposed publicly. Because the app currently uses standard client-side Firebase Authentication, `karm81131@gmail.com` is listed as an admin marker inside `firestore.rules` for moderation and audit review (not for bypassing `@nsut.ac.in` when creating cancellations or bookings).
- **No app-level TOTP MFA prompt:** Ownership of the `@nsut.ac.in` address is verified by Google Sign-In itself. Enforcing a separate 6-digit authenticator OTP inside Firebase requires upgrading to Identity Platform (Blaze plan) and enabling TOTP MFA in the Firebase Console.
- **No automatic cron cleanup:** Live overrides are filtered client-side by `date === YYYY-MM-DD` (local device date) and `day === today`, so stale overrides stop affecting the displayed schedule the next day without requiring a server job.
- **Roll number is self-reported:** Google Auth cryptographically verifies `actorEmail` and `actorUid`, whereas `actorRollNumber` is entered by the user (prefilled from `localStorage`).

---

## Data Pipeline (Two-Repo Setup)

Timetable data can be maintained in a separate public repository containing:

- `rooms.json` — room IDs, labels, block names, and types (`CLASSROOM` or `LAB`)
- `timeslot.json` — period IDs, `start_time`, `end_time`, and display labels
- `master_timetable.json` — nested year, semester, batch, and schedule arrays

During `npm run build` (`prebuild`), `scripts/sync-data.mjs` runs automatically:

1. If `DATA_REPO_BASE_URL` is set (for example in Vercel Project Settings), it normalizes standard GitHub repo URLs (including `.git` or `/tree/...` links) to `raw.githubusercontent.com` and fetches all three JSON files.
2. `scripts/validate-data.mjs` validates JSON structure, unique room/slot/batch IDs, valid days (`MON`–`FRI`), valid room types (`CLASSROOM` or `LAB`), and foreign-key references (`room_id` and `slot_id`).
3. If validation fails, the build exits with a non-zero code instead of overwriting local `./data/` files.
4. If `DATA_REPO_BASE_URL` is unset, it validates and uses the bundled `./data/` files.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide icons
- **Offline / PWA:** `vite-plugin-pwa` (Workbox service worker, web app manifest, adaptive and maskable icons)
- **Auth & Live State:** Firebase Authentication (Google Sign-In) and Cloud Firestore
- **Tooling:** ESLint with `@firebase/eslint-plugin-security-rules`, custom Node.js dataset validation scripts

---

## Project Structure

```text
.
├── data/                         # Bundled fallback rooms, timeslots, and timetable JSON
├── public/
│   ├── room-mila-logo.svg        # App logo mark (108x108 adaptive safe-zone)
│   ├── readme-banner.svg         # README banner combining logo and campus illustration
│   ├── apple-touch-icon.png
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── pwa-maskable-512x512.png
├── scripts/
│   ├── sync-data.mjs             # Build-time dataset fetcher from DATA_REPO_BASE_URL
│   └── validate-data.mjs         # Schema and referential-integrity validator
├── src/
│   ├── components/
│   │   ├── ClassroomActionModal.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── HeroBanner.tsx
│   │   ├── NsutCampusIllustration.tsx
│   │   ├── OfflineIndicator.tsx
│   │   ├── OnboardingModal.tsx
│   │   ├── PWAInstallButton.tsx
│   │   ├── RoomListSection.tsx
│   │   ├── ScheduleRightRail.tsx
│   │   ├── SearchBar.tsx
│   │   ├── SecondaryViews.tsx
│   │   ├── SidebarNav.tsx        # Desktop rail + mobile slide-over drawer
│   │   ├── SlotActivityChart.tsx
│   │   ├── StudentProfileView.tsx
│   │   └── TeacherView.tsx
│   ├── lib/
│   │   ├── dataLoader.ts
│   │   ├── engine.ts             # Free-room calculation, teacher derivation, override merging
│   │   ├── firebase.ts           # Firebase SDK init, Google Auth helper, error wrapper
│   │   ├── liveSchedule.ts       # Device clock/calendar -> active campus period
│   │   ├── overrides.ts          # Firestore listeners and atomic batch writes
│   │   └── studentProfile.ts     # localStorage profile helpers
│   ├── App.tsx
│   └── main.tsx
├── .env.example
├── eslint.config.mjs
├── firebase-blueprint.json
├── firestore.rules
├── security_spec.md
└── vite.config.ts
```
