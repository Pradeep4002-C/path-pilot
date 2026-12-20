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
<p align="center"><a href="https://pathpilot-careers.vercel.app/"><strong>Open PathPilot · pathpilot-careers.vercel.app</strong></a></p>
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

### Access and eligibility

Visitors of all ages can explore these resources without a Vercel or PathPilot account. Private workspaces require a PathPilot sign-in. The server checks account eligibility before granting access.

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
| Accounts | Registration, sign-in, session restoration and sign-out with server-side revocation |
| Dashboard and goals | Priorities, deadlines, progress, in-app reminders and completed goals |
| Resume Studio | Account-specific browser drafts, five templates, PDF export and keyword comparison with a job description |
| Applications | Placement examples, eight application stages, search, filters, deadlines and interviews |
| Interview preparation | Question bank, reference answers, revision flags and private notes |
| Readiness | Progress based on recorded activities, without predictions of hiring outcomes |
| Community and calls | Discussions, bookmarks, peer video and live chat subject to account eligibility |
| Profile and settings | Profile details, theme preferences and optional photo support |

Supervised enrollment is closed. Community interaction, peer calls and optional external processing are subject to feature availability and eligibility. Profile photo support is implemented. Its hosted availability is pending verification.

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

Vercel serves the frontend and proxies API calls to Render under the same website origin. The API checks the session and issues single-use tickets for the separate Socket.IO connection. Browsers exchange audio and video over WebRTC.

### Deployment

| Service | Configuration | Verification |
| --- | --- | --- |
| Vercel Hobby | `Frontend` · `npm ci` · `npm run build` · output `dist` | GitHub pushes to `main` deploy to the public site. The `deploy/default-domains` preview requires Vercel authentication and uses a separately scoped proxy secret. |
| Render Free, Singapore | `Backend` · `npm ci` · `npm start` · health check `/ready` | On Commit deploys backend changes from `main`. Changes outside the service root can skip the build. |
| MongoDB Atlas Free | Database access uses restricted network rules | Backend readiness checks database connectivity. |

### Verification scope

- **Public site.** Signed-out desktop and mobile browsers loaded all seven public routes. Private pages redirected to sign-in. The API rejected anonymous profile updates and socket ticket requests. The backend readiness check reached MongoDB.
- **Resume Studio.** The protected deployment produced a consented hosted suggestion and recorded a quota attempt using fictional content. The browser exported a one-page PDF.
- **Storage.** The operator verified a synthetic Cloudinary upload, retrieval and cleanup. An out-of-folder upload returned HTTP 403. That result alone cannot establish isolation across every API. Replaced photos can remain until operator review.
- **Communication.** The operator reported phone-based testing. Local tests covered signaling, ticket replay rejection and session revocation. The application prompts participants to rejoin after a lost signaling connection. Independent cross-network recovery has not been confirmed.
- **Rollback.** Restore deployment protection, select compatible known-good frontend and backend revisions, then verify database readiness, account authorization and public routes before reopening access. Preserve existing Atlas data.

## Technology stack

| Layer | Technologies and responsibilities |
| --- | --- |
| Browser | **JavaScript**, **React**, **React Router** and **Vite** for views, routing and builds. **Tailwind CSS** and **Lucide** for styling and icons. **Zustand** and **Axios** for state and HTTP. |
| API and data | **Node.js**, **Express** and **Mongoose** for REST routes and data access. **MongoDB Atlas** stores account and workspace data, including durable JWT session records. |
| Integrations | **GroqCloud** generates hosted wording. **Cloudinary** stores profile images. **Socket.IO** handles authenticated room events and chat. **WebRTC** transports media. |
| Verification | **Node.js test runner** for unit and integration tests, **Chromium** automation for browser workflows, **ESLint** for static checks and **Vite** for production builds. |

## Getting started

Use Node.js 24, npm and a local MongoDB instance. Start in the repository root.

```sh
npm --prefix Backend ci
npm --prefix Frontend ci
```

For a new checkout, copy [Backend/.env.example](Backend/.env.example) to `Backend/.env`. Preserve any existing environment file. Choose a separate development database and a fresh random signing secret. Never commit environment files containing credentials.

### Configuration

| Variables | Purpose |
| --- | --- |
| `MONGODB_URI`, `JWT_SECRET` | Private development database connection and signing secret |
| `HOST`, `PORT`, `CLIENT_ORIGINS` | Local defaults are `127.0.0.1`, `5031` and `http://127.0.0.1:5176` |
| `NODE_ENV`, `TRUST_PROXY_HOPS`, `TRUST_VERCEL_CLIENT_IP` | Server environment and trusted reverse proxy configuration |
| `RENDER_API_ORIGIN`, `API_PROXY_KEY` | Hosted API origin and server-only proxy authentication. Scope production and preview separately. |
| `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_ICE_SERVERS` | Public client settings documented in [Frontend/.env.example](Frontend/.env.example). Vite bundles these values into browser code. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_AVATAR_ASSET_FOLDER` | Optional server-side avatar storage configuration |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_DAILY_LIMIT`, `GROQ_ACCOUNT_DAILY_LIMIT` | Server-side writing provider and quota controls |
| `GROQ_HOSTED_ENABLED`, `GROQ_PRODUCTION_APPROVED`, `GROQ_APPROVED_ACCOUNT_IDS` | Provider authorization and legacy preview approval settings |
| `YOUTH_ACCOUNTS_ENABLED`, `ADULT_COLLABORATION_ENABLED`, `ADULT_AVATARS_ENABLED` | Server-side eligibility and feature controls |

Start MongoDB, then run each command in a separate terminal from the project root.

```sh
npm --prefix Backend run dev
```

```sh
npm --prefix Frontend run dev
```

Open [PathPilot locally](http://127.0.0.1:5176). The informational pages and fictional examples also work with the frontend alone.

### Testing

```sh
npm --prefix Backend test
npm --prefix Frontend test
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

Backend integration tests start a temporary database and use simulated provider responses. They require `mongod` on the system path or its executable path in `MONGOD_BINARY`.

### Security and privacy

PathPilot uses HttpOnly session cookies, production HTTPS, origin checks for state-changing requests, rate limits and server-side record ownership checks. Signing out revokes the current session. Browser drafts can remain on the device. Use fictional data for shared demonstrations and keep personal details out of writing excerpts. Profile images can be accessible to anyone with a delivery URL.

### Hosting limits

The recurring cost target is ₹0 within free allowances. The Render service can sleep when idle. Its first request may take longer than subsequent requests. Database storage, image credits and AI usage have separate limits. Export important browser drafts before clearing site data.

## Documentation

- [API reference](docs/API.md) — REST contracts, data relationships, session handling and signaling.
- [Development roadmap](docs/ROADMAP.md) — Completed milestones, verified scope and acceptance criteria.
- [Release notes](docs/RELEASE.md) — Operational requirements, verification history and rollback guidance.
- [Attribution](docs/ATTRIBUTION.md) — Inherited WebRTC tutorial credit and source references.

## Attribution

PathPilot builds on an inherited application. The current work extends its placement preparation workflows and updates the interface, session handling and validation. Repository history and the canonical attribution document preserve the inherited implementation credits, including the Fireship WebRTC tutorial. [Inherited PathPilot snapshot](https://github.com/Pradeep4002-C/path-pilot/tree/213fccad2d8562d8cde6f6517bd499ee4f896409) · [Canonical attribution](docs/ATTRIBUTION.md)

## License

The MIT License covers original contributions that Pradeep Chavan has the right to license. It excludes inherited code and assets and other third-party material, including those portions of mixed files. Existing notices and applicable third-party terms continue to apply. Verify the applicable terms or obtain permission before redistributing material with unresolved rights. [MIT License and scope](LICENSE) · [Attribution](docs/ATTRIBUTION.md)
