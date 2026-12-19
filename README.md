<p align="center">
  <img src="Frontend/public/pathpilot.svg" width="64" height="64" alt="PathPilot waypoint mark">
</p>
<h1 align="center">PathPilot</h1>
<p align="center"><strong>Navigate your career. Build your future.</strong></p>
<p align="center">A placement-preparation workspace for students to plan goals, build a resume, track applications and practice interviews with peers.</p>
<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-149ECA?style=flat-square">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6452D2?style=flat-square">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-327B49?style=flat-square">
  <img alt="MongoDB Atlas" src="https://img.shields.io/badge/MongoDB_Atlas-116149?style=flat-square">
  <img alt="GroqCloud" src="https://img.shields.io/badge/GroqCloud-A93817?style=flat-square">
  <a href="LICENSE"><img alt="MIT license for original contributions" src="https://img.shields.io/badge/License-MIT%20%28scoped%29-5966B3?style=flat-square"></a>
</p>
<p align="center"><strong>Private academic demonstration verified</strong> · Public deployment deferred</p>
<p align="center">
  <a href="#key-features">Features</a> ·
  <a href="#ai-writing-assistant">Writing Assistant</a> ·
  <a href="#visual-showcase">Gallery</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#getting-started">Setup</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="#license">License</a>
</p>

![PathPilot dashboard with an upcoming system design goal, completion metrics and preparation shortcuts](docs/images/dashboard.webp)

*The dashboard surfaces the next priority, upcoming reminders and recorded progress. All screenshots use fictional demonstration data.*

## Overview

Placement preparation often spans a resume editor, spreadsheets, calendars and practice notes. PathPilot gives students one place to manage those activities and check how their preparation is progressing. Resume Studio combines structured editing and printable templates with an optional writing assistant that lets eligible users review cloud-generated suggestions before applying them.

## Key features

| Workspace | What students can do |
| --- | --- |
| **Career planning** | Set goals with categories, priorities and deadlines. Record measurable progress, review in-app reminders and archive completed work. |
| **Resume preparation** | Edit an account-scoped browser draft, preview five templates and export through the browser’s Save as PDF option. Compare a draft with a job description using recognized keywords and qualifications. |
| **Placement pipeline** | Track opportunities across eight stages, filter and search records, and record deadlines and upcoming interviews. Browse illustrative placement listings and interview preparation resources. |
| **Interview practice** | Browse 64 questions, reveal reference answers, mark questions for practice or revision, and keep private notes. |
| **Student collaboration** | Publish discussions, edit or delete your own posts, like and comment, and bookmark threads. Join a one-to-one video practice room by meeting ID and use live call chat. |
| **Personal workspace** | Review dashboard and readiness metrics drawn from recorded activity, update your Cloudinary profile image, and switch between light and dark themes on desktop or mobile. |

## AI Writing Assistant

PathPilot uses **GroqCloud** with **`openai/gpt-oss-120b`** for genuine hosted generation on the private demonstration preview. The four actions draft a professional summary from supplied facts, improve a summary’s grammar and clarity, refine experience bullets, and improve project descriptions.

Hosted access requires a private direct IPv4 loopback connection, an operator-approved adult account, an age confirmation and consent for the selected excerpt. The backend screens the excerpt for sensitive content, sends only the selected statements, and checks the returned wording against the source facts. These checks aim to preserve claims, numbers and scope. Review each suggestion for accuracy before applying it.

Compare the original and suggested wording, then apply or reject it. Restore the previous wording for the same field, cancel a pending request, or retry. Deterministic wording can also be requested from the PathPilot backend. Resume summary templates work in the browser.

```mermaid
flowchart TD
    Draft["Select text and request assistance"]
    Draft -->|Hosted| Validate["Backend checks eligibility, consent and excerpt"]
    Draft -->|Local| Local["Backend wording rules"]
    Validate -->|Eligible| Groq["GroqCloud generation"]
    Validate -.->|If unavailable, user can choose local| Local
    Groq --> Compare["Review original and suggestion after fact checks"]
    Local --> Compare
    Compare -->|Apply| Update["Update field with undo"]
    Compare -->|Reject| Keep["Keep current wording"]
```

The **job-description matcher** runs in the browser. It reports the share of unique recognized required or unclassified terms supported by the draft, with preferred criteria shown separately. **Readiness analytics** summarize recorded goals, saved resume basics, practice coverage and application data. Both use deterministic rules.

## Visual showcase

**Plan and track.** The public landing page introduces the workspace. The Goals screen shows priorities, reminders and progress from fictional records. Select a gallery image to open the full-size capture.

<p align="center">
  <a href="docs/images/landing-page.webp"><img src="docs/images/landing-page.webp" width="48%" alt="Dark PathPilot landing page with placement preparation actions and an illustrative workspace"></a>
  <a href="docs/images/goal-management.webp"><img src="docs/images/goal-management.webp" width="48%" alt="Goal management showing active and completed counts, reminders and progress charts"></a>
</p>

**Build a resume and review wording.** Resume Studio keeps a live preview beside the editor at desktop widths. The Writing Assistant screenshot shows **deterministic local wording** in the comparison dialog.

<p align="center">
  <a href="docs/images/resume-studio.webp"><img src="docs/images/resume-studio.webp" width="48%" alt="Resume Studio contact and summary fields beside a live two-column resume preview"></a>
  <a href="docs/images/writing-assistant.webp"><img src="docs/images/writing-assistant.webp" width="48%" alt="Writing Assistant comparing fictional original text with a deterministic local suggestion before Apply"></a>
</p>

**Prepare for the next stage.** The tracker groups records by status. The light-theme Question Bank shows a reference answer and private notes.

<p align="center">
  <a href="docs/images/application-tracker.webp"><img src="docs/images/application-tracker.webp" width="48%" alt="Application Tracker with fictional opportunities grouped into stage columns"></a>
  <a href="docs/images/question-bank.webp"><img src="docs/images/question-bank.webp" width="48%" alt="Light-theme Question Bank showing filters, a reference answer and a private note"></a>
</p>

<details>
<summary>See the mobile readiness dashboard</summary>

<p align="center">
  <img src="docs/images/mobile-readiness.webp" width="280" alt="Mobile placement readiness dashboard with goal, resume, interview and application metrics">
</p>

</details>

## System architecture

```mermaid
flowchart TD
    A["Browser A · React workspace"]
    B["Browser B · React workspace"]
    API["Express REST API"]
    Signal["Socket.IO signaling and chat"]
    DB[("MongoDB Atlas · accounts, sessions and workspace records")]
    Drafts[("Browser storage · account-scoped resume drafts")]
    AI["GroqCloud · hosted wording"]
    Images["Cloudinary · profile images"]

    A <-->|"REST and session cookie"| API
    API <-->|"Mongoose"| DB
    A <-->|"Read and save drafts"| Drafts
    API -->|"Selected statements after consent"| AI
    API -->|"Validated image uploads"| Images
    A <-->|"Socket events"| Signal
    B <-->|"Socket events"| Signal
    Signal -->|"Validate durable sessions"| DB
    A <-->|"WebRTC audio and video"| B
```

The backend can use MongoDB Atlas or an explicitly configured local MongoDB instance. Socket.IO carries room events, chat and connection negotiation. WebRTC carries audio and video between browsers.

## Technology stack

| Layer | Technologies and responsibilities |
| --- | --- |
| Browser | **JavaScript**, **React**, **React Router** and **Vite** for views, routing and builds. **Tailwind CSS** and **Lucide** for styling and icons. **Zustand** and **Axios** for state and HTTP. |
| API and data | **Node.js**, **Express** and **Mongoose** for REST routes and data access. **MongoDB Atlas** stores account and workspace data, including durable JWT session records. |
| Integrations | **GroqCloud** generates hosted wording. **Cloudinary** stores profile images. **Socket.IO** handles authenticated room events and chat. **WebRTC** transports media. |
| Verification | **Node.js test runner** for unit and integration tests, **Chromium** automation for browser workflows, **ESLint** for static checks and **Vite** for production builds. |

## Repository structure

```text
PathPilot/
├── Backend/
│   ├── scripts/             # Operator controls for hosted writing
│   ├── src/
│   │   ├── controllers/
│   │   ├── data/            # Interview question catalog
│   │   ├── lib/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   └── utils/
│   └── test/
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── features/resume/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── public-site/
│   │   ├── store/
│   │   └── workspace/
│   └── test/
├── docs/
│   └── images/              # README screenshots
├── README.md
└── start.bat
```

## Getting started

Use **Node.js 24 and npm** for the verified deployment build. Obtain the private checkout or source bundle from the project owner. From the repository root, install both packages from their lockfiles.

```sh
npm --prefix Backend ci
npm --prefix Frontend ci
```

Copy [the backend example](Backend/.env.example) to `Backend/.env` and set the database URI and a fresh random JWT secret. For Atlas, use an authorized cluster and a database user with `readWrite` scoped to `pathpilot`. Allow the backend host’s access in Atlas, retain certificate verification and use `/pathpilot` in the connection string. For local development, start MongoDB separately and use the local URI below. Atlas-backed startup does not need a local MongoDB process.

### Environment configuration

**Backend only** · Keep the file private. Copy only the example into version control.

| Variable | Status | Purpose and safe example |
| --- | --- | --- |
| `MONGODB_URI` | Required | Database connection, for example `mongodb://127.0.0.1:27017/pathpilot_dev`. |
| `JWT_SECRET` | Required | Set a random signing secret kept on the server. Production enforces at least 32 characters. |
| `HOST`, `PORT`, `CLIENT_ORIGINS` | Development defaults | Use `127.0.0.1`, `5031` and `http://127.0.0.1:5176`. Set the host explicitly for hosted writing. The origin must match the browser URL exactly. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional | Supply all three from an authorized Cloudinary environment to enable avatars. Leave all blank to run without uploads. |
| `CLOUDINARY_AVATAR_ASSET_FOLDER` | Optional | Configure the authorized asset folder for dynamic-folder uploads, for example `pathpilot-avatars`. |
| `GROQ_HOSTED_ENABLED`, `GROQ_API_KEY`, `GROQ_MODEL` | Optional | Hosted writing defaults to `false`. For an eligible private preview, use `true`, a backend-only key and `openai/gpt-oss-120b`. |
| `GROQ_APPROVED_ACCOUNT_IDS` | Optional legacy setting | Leave blank for new setups and use persisted operator approvals. A stored approval or revocation takes precedence. |

**Frontend** · [The frontend example](Frontend/.env.example) lists optional configuration. All `VITE_` values are visible in the browser.

| Variable | Status | Purpose and safe example |
| --- | --- | --- |
| `VITE_API_URL`, `VITE_SOCKET_URL` | Hosted configuration | Set the HTTPS API URL ending in `/api` and the Socket.IO origin. The canonical loopback preview defaults to `http://127.0.0.1:5031/api` and its origin. |
| `VITE_TERMS_URL`, `VITE_PRIVACY_URL` | Optional | Approved policy page URLs. Signup displays legal acceptance when both are configured. Leave blank for a local demo without those pages. |
| `VITE_ICE_SERVERS` | Optional | JSON array of ICE server descriptors. Default STUN is available. Keep long-lived TURN secrets out of Vite configuration. |

For a private hosted-writing demo, verify audience eligibility and the GroqCloud organization’s Global Zero Data Retention setting. Configure the backend variables and restart the backend. An authorized operator can grant or revoke access for an eligible adult account by replacing `ACCOUNT_ID` with that account’s identifier. Approval still requires the participant’s confirmation and consent in the app.

```sh
npm --prefix Backend run writing-access -- approve ACCOUNT_ID
npm --prefix Backend run writing-access -- revoke ACCOUNT_ID
```

### Run with either startup method

**Manual.** Open separate terminals at the repository root.

```sh
# Terminal 1
cd Backend
npm run dev
```

```sh
# Terminal 2
cd Frontend
npm run dev
```

**Windows launcher.** Run the optional launcher from the repository root. It starts those same npm development commands.

```powershell
.\start.bat
```

Open [the frontend on port 5176](http://127.0.0.1:5176). The API listens on port **5031** and exposes [database readiness at `/health`](http://127.0.0.1:5031/health).

<details>
<summary>Troubleshooting startup</summary>

- **Port in use.** Stop the previous PathPilot processes or choose an intentional custom pairing. Vite uses a strict port. Changing addresses requires a matching `CLIENT_ORIGINS`, API URL and Socket.IO origin.
- **API unreachable.** Check `/health`, load the frontend at the exact loopback URL shown above, and remove stale shell overrides. Shell variables take precedence over `Backend/.env`. Replace any older port setting with `5031` for the canonical preview.
- **Database unavailable.** Check that `Backend/.env` exists. For Atlas, verify the database user, URL-encoded password, database path and network access. For local MongoDB, check that the instance is listening at the configured address.
- **Hosted writing unavailable.** Check the model, enabled flag, backend key, explicit loopback host, exact origin and persisted account approval. Hosted mode is disabled in production and forwarded requests are ineligible. Local wording remains available.

</details>

## Security and verification

Passwords are hashed with **bcrypt**. Sign-in issues a seven-day **HS256 JWT** in an HttpOnly, SameSite=Strict cookie, with Secure enabled in production. Protected requests validate the signed token and its MongoDB session. Logout revokes the current session in MongoDB before clearing its cookie, so revocation survives an API restart. Socket.IO validates sessions at connection and before protected events. The API checks record ownership, validates input and rate-limits routes including sign-in, photo upload and resume assistance. External-service credentials stay on the backend. [API and authentication details](docs/API.md#authentication-sessions)

```sh
npm --prefix Backend test
npm --prefix Frontend test
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

Install both packages before testing. Backend integration tests need `mongod` on PATH or set via `MONGOD_BINARY`. They launch a temporary local MongoDB instance and stub GroqCloud and Cloudinary.

- **Final startup follow-up:** 27 backend tests and 11 frontend tests passed, plus ESLint and the production build. Both startup methods passed independent cold starts with Atlas, authentication, Cloudinary, Socket.IO and genuine Groq summary polishing.
- **Preceding comprehensive audit:** 32 Chromium scenarios passed, 72 route/theme/viewport combinations were checked and all five resume templates were exported and inspected. Five confirmed defects were fixed across that audit and the startup follow-up. The full browser suite was last run before the startup correction.

## Project status and limits

- Resume drafts stay in the current browser, scoped to the signed-in account. Export a PDF to keep a portable copy.
- The local keyword checker covers recognized terms and qualifications. It provides no certified ATS assessment. Readiness figures describe preparation activity rather than hiring outcomes.
- Hosted writing is limited to the eligible private preview. Peer video calling was verified on loopback with synthetic devices. Cross-network WebRTC and TURN, provider load, production controls and full accessibility conformance remain unverified.
- Public deployment is deferred until after academic submission. Potential follow-up includes deployment privacy and security review, real-network calling checks and broader accessibility testing. [Release considerations](docs/RELEASE.md)

## Documentation

- [API reference](docs/API.md) — REST contracts, data relationships, session handling and signaling.
- [Development roadmap](docs/ROADMAP.md) — Completed milestones, verified scope and acceptance criteria.
- [Release notes](docs/RELEASE.md) — Private demonstration checks, operational requirements and publication considerations.
- [Attribution](docs/ATTRIBUTION.md) — Inherited WebRTC tutorial credit and source references.

## Attribution

PathPilot builds on an inherited application. The current work extends its placement preparation workflows and updates the interface, session handling and validation. Repository history and the canonical attribution document preserve the inherited implementation credits, including the Fireship WebRTC tutorial. [Inherited PathPilot snapshot](https://github.com/Pradeep4002-C/path-pilot/tree/213fccad2d8562d8cde6f6517bd499ee4f896409) · [Canonical attribution](docs/ATTRIBUTION.md)

## License

The MIT License covers original contributions that Pradeep Chavan has the right to license. It excludes inherited code and assets and other third-party material, including those portions of mixed files. Existing notices and applicable third-party terms continue to apply. Verify the applicable terms or obtain permission before redistributing material with unresolved rights. [MIT License and scope](LICENSE) · [Attribution](docs/ATTRIBUTION.md)
