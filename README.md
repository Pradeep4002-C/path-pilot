<p align="center">
  <img src="Frontend/public/pathpilot.svg" width="64" height="64" alt="PathPilot waypoint mark">
</p>
<h1 align="center">PathPilot</h1>
<p align="center"><strong>Navigate your career. Build your future.</strong></p>
<p align="center">A placement-preparation workspace for students, graduates and job seekers to plan goals, build a resume, track applications and practice interviews with peers.</p>
<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-149ECA?style=flat-square">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6452D2?style=flat-square">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-327B49?style=flat-square">
  <img alt="MongoDB Atlas" src="https://img.shields.io/badge/MongoDB_Atlas-116149?style=flat-square">
  <img alt="GroqCloud" src="https://img.shields.io/badge/GroqCloud-A93817?style=flat-square">
  <a href="LICENSE"><img alt="MIT license for original contributions" src="https://img.shields.io/badge/License-MIT%20%28scoped%29-5966B3?style=flat-square"></a>
</p>
<p align="center"><a href="https://pathpilot-git-deploy-default-domains-galaxy-da7e.vercel.app"><strong>Open the protected PathPilot demonstration</strong></a> · Vercel access required</p>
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

PathPilot brings career exploration, résumé writing, job applications and interview practice into one workspace. A useful starting point is to review a sample placement, compare its requirements with a fictional résumé and turn a missing skill into a practice goal.

### Private demonstration

Vercel protects the frontend preview. The API and real-time service enforce their own authorization. Visitors without a Vercel session are redirected to sign in. A visitor must have access to the preview. PathPilot separately checks its own sessions and eligibility for private workspaces.

Once admitted to the preview, visitors of all ages can browse these resources without creating a PathPilot account.

| Route | Purpose |
| --- | --- |
| `/` | Explore the platform |
| `/placements` | Browse example opportunities |
| `/interviews` | Review interview preparation resources |
| `/goalsdemo` | Explore a fictional goal plan |
| `/resume-demo` | Preview a sample résumé |
| `/privacy` and `/terms` | Review data use, eligibility and policies |

Pradeep Chavan operates PathPilot as a personal, non-commercial academic project. For account deletion, privacy questions or abuse reports, contact [PathPilot support](mailto:pathpilot.contact@gmail.com). Never email a password, access token or identity document.

## Key features

| Workspace | Purpose |
| --- | --- |
| Dashboard and goals | Priorities, deadlines, progress, in-app reminders and completed goals |
| Resume Studio | Browser-local drafts, template previews, PDF export and keyword comparison with a job description |
| Applications | Opportunity stages, search, filters, deadlines and interviews |
| Interview preparation | Question bank, reference answers, revision flags and private notes |
| Readiness | Progress based on recorded activities, without predictions of hiring outcomes |
| Community and calls | Discussions, bookmarks, peer video and live chat subject to account eligibility |
| Profile and settings | Profile details, theme preferences and optional photo support |

PathPilot checks eligibility on the server. Supervised enrollment is closed. The last profile check showed uploads unavailable. The storage test below does not establish that the app can accept profile pictures.

## AI Writing Assistant

Rules-based wording uses the application server. Optional hosted suggestions for eligible adults require consent for the selected excerpt. The assistant checks proposed wording against the supplied facts. Users review changes before applying them.

The configured application ceilings are 90 attempts across the service and 10 per account in a rolling 24 hours, with four shared attempts per minute. MongoDB stores quota metadata. Failed provider calls can consume an attempt. Provider limits and availability can reduce capacity further.

## Visual showcase

**Plan and track.** The landing page introduces the workspace. The Goals screen shows priorities, reminders and progress from fictional records. Select a gallery image to open the full-size capture.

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
flowchart LR
    Visitor[Browser] -->|HTTPS| Web[Vercel frontend]
    Web -->|Private API proxy| API[Render backend]
    API --> DB[(MongoDB Atlas)]
    API -->|Consented excerpts| AI[GroqCloud]
    API -.->|Optional avatars| Images[Cloudinary]
    Visitor <-->|Socket.IO| API
    Visitor <-->|WebRTC media| Peer[Peer browser]
```

Vercel serves the React application and forwards API traffic. Render runs Express and Socket.IO. The protected deployment follows `deploy/default-domains`. The default branch is separate.

| Service | Root and commands | Last verified behavior |
| --- | --- | --- |
| Vercel Hobby | `Frontend` · `npm ci` · `npm run build` · output `dist` | A push of `8556ab6` triggered a successful protected preview. |
| Render Free, Singapore | `Backend` · `npm ci` · `npm start` | The operator verified **On Commit** for `deploy/default-domains`. The last backend revision independently observed was `59ff898`. |
| MongoDB Atlas Free | Restricted network access | Backend readiness includes database connectivity. |

The only difference between the two recorded application revisions is a frontend navigation fix. The backend sources match. Signed-out visits to the homepage and privacy page redirected to Vercel. The last backend readiness check returned HTTP 200.

### What the private demonstration covers

| Area | Evidence and limitations |
| --- | --- |
| Résumé and AI | A fictional excerpt produced a hosted suggestion and a recorded quota attempt after consent. The browser exported a one-page PDF. Rules-based assistance did not consume an AI attempt. |
| Storage | The operator verified the runtime credential binding and folder role, uploaded a synthetic PNG, fetched its delivery URL and deleted the test asset. Cross-folder denial and an end-to-end profile change on the current deployment remain unverified. |
| Profile privacy | Anyone with an image delivery URL may be able to view it. A replacement updates the profile reference. Superseded images require operator review. |
| Community and calls | The hosted community page and call setup screen loaded. Local tests covered signaling, ticket replay rejection and session revocation. Calls that lose the signaling connection require a new join. Independent-device media and hosted reconnection remain unverified. |
| Test data | The disposable account and its session were removed. The four original account identifiers matched the pre-test baseline. |

The local integration suite passed 25 tests with a temporary database and simulated image uploads. These tests do not exercise live Cloudinary permissions.

For a failed rollout, keep preview protection enabled. Restore the last compatible frontend and backend deployments, preserve Atlas data and verify readiness and the protected resource pages again.

## Technology stack

| Layer | Technologies and responsibilities |
| --- | --- |
| Browser | **JavaScript**, **React**, **React Router** and **Vite** for views, routing and builds. **Tailwind CSS** and **Lucide** for styling and icons. **Zustand** and **Axios** for state and HTTP. |
| API and data | **Node.js**, **Express** and **Mongoose** for REST routes and data access. **MongoDB Atlas** stores account and workspace data, including durable JWT session records. |
| Integrations | **GroqCloud** generates hosted wording. **Cloudinary** stores profile images. **Socket.IO** handles authenticated room events and chat. **WebRTC** transports media. |
| Verification | **Node.js test runner** for unit and integration tests, **Chromium** automation for browser workflows, **ESLint** for static checks and **Vite** for production builds. |

## Getting started

For a local preview of the informational pages, use Node.js 24 and npm from the repository root.

```sh
npm --prefix Frontend ci
npm --prefix Frontend run dev
```

Open the local address printed by Vite (normally `http://127.0.0.1:5176`). The fictional examples do not require external provider credentials. Keep secrets out of browser configuration. See the [frontend example](Frontend/.env.example) and [backend example](Backend/.env.example) for configuration names.

### Development configuration

Use a separate local database for development. Do not copy production data or provider secrets into a development checkout. The examples below describe local defaults. Keep real secrets in ignored configuration or the service provider’s secret store.

| Setting | Local example or purpose |
| --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/pathpilot_dev` |
| `HOST`, `PORT` | `127.0.0.1`, `5031` |
| `CLIENT_ORIGINS` | `http://127.0.0.1:5176` |
| `JWT_SECRET` | A unique random server-side value for the development environment |

Keep private keys out of all `VITE_` variables. Vite embeds those values in client bundles.

### Frontend checks

```sh
npm --prefix Frontend test
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

### Security and privacy

The API checks session validity and ownership of private records. Signing out revokes the current session. Browser-local drafts may remain on the device. Use fictional data on a shared demonstration computer. Close the browser profile when you finish.

### Hosting limits

The recurring cost target is ₹0 within free allowances. The Render service can sleep when idle. Its first request may take longer than subsequent requests. Database storage, image credits and AI usage have separate limits. Export important browser drafts before clearing site data.

## Documentation

- [API reference](docs/API.md) — REST contracts, data relationships, session handling and signaling.
- [Development roadmap](docs/ROADMAP.md) — Completed milestones, verified scope and acceptance criteria.
- [Release notes](docs/RELEASE.md) — Private demonstration checks, operational requirements and publication considerations.
- [Attribution](docs/ATTRIBUTION.md) — Inherited WebRTC tutorial credit and source references.

## Attribution

PathPilot builds on an inherited application. The current work extends its placement preparation workflows and updates the interface, session handling and validation. Repository history and the canonical attribution document preserve the inherited implementation credits, including the Fireship WebRTC tutorial. [Inherited PathPilot snapshot](https://github.com/Pradeep4002-C/path-pilot/tree/213fccad2d8562d8cde6f6517bd499ee4f896409) · [Canonical attribution](docs/ATTRIBUTION.md)

## License

The MIT License covers original contributions that Pradeep Chavan has the right to license. It excludes inherited code and assets and other third-party material, including those portions of mixed files. Existing notices and applicable third-party terms continue to apply. Verify the applicable terms or obtain permission before redistributing material with unresolved rights. [MIT License and scope](LICENSE) · [Attribution](docs/ATTRIBUTION.md)
