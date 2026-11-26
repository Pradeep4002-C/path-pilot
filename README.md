# 🚀 PathPilot

PathPilot is a full-stack career-oriented platform designed to help users **plan goals, build printable resumes, collaborate with peers, and connect through real-time video calls** — all in one place.

---

## 🛠️ Tech Stack

### 🌐 Frontend
- React.js
- HTML5
- CSS3
- JavaScript
- Tailwind CSS / Material UI *(optional)*

### 🖥️ Backend
- Node.js
- Express.js
- REST APIs

### 🗄️ Database
- MongoDB
- Mongoose

### 🤖 AI / ML Tools
- AI Resume Generation Models
- NLP for summary generation
- Prompt-based AI utilities
- Resume formatting & theme generation libraries

### 📞 Real-Time Communication
- WebRTC (Peer-to-Peer video calling)
- Socket.io (signaling & real-time communication)

### 🔐 Authentication
- JWT (JSON Web Tokens)
- Secure API middleware

---

## ✨ Key Features

### 🎯 Goals Page
- Create personal or career goals
- Set deadlines for each goal
- Track progress over time
- Improves productivity and focus

<img width="1877" height="764" alt="Screenshot 2025-11-06 181516" src="https://github.com/user-attachments/assets/4c93397b-ecee-4d65-9deb-34ad31330007" />


---

### Resume Builder
- Editable resume wizard
- Local summary templates based on user-provided facts
- Multiple resume themes & layouts
- Account-scoped browser drafts and print-ready output
 
<img width="1888" height="918" alt="Screenshot 2025-12-02 104204" src="https://github.com/user-attachments/assets/37a1ffe4-7b5d-4fa4-b95a-72c75c88095d" />


---

### 🌍 Community Page
- Knowledge-sharing platform inspired by Quora
- Users can:
  - Ask questions
  - Share insights
  - Comment and engage in discussions
- Encourages peer learning and collaboration

 
<img width="1901" height="919" alt="Screenshot 2025-11-06 181618" src="https://github.com/user-attachments/assets/8b1024ac-dae7-4843-96ff-dc79f0d817c9" />


---

### 📹 P2P Video Calling
- Peer-to-peer video calls
- Real-time communication
- Ideal for:
  - Mock interviews
  - Peer discussions
  - Mentorship sessions


<img width="1900" height="918" alt="Screenshot 2025-11-06 181426" src="https://github.com/user-attachments/assets/40a2dfc1-ae77-4ea0-96b0-834f5c5915f6" />


---

## 🧠 Project Use Cases
- Career planning & placement preparation
- Resume building with AI assistance
- Peer-to-peer mentorship
- Collaborative learning environment

---

## 🚧 Future Enhancements
- Job recommendations using AI
- Interview scheduling & reminders
- Resume ATS score analysis
- Multi-language support
- Mobile application version

---

## Installation and local development

Use Node.js 22 and npm 10 or later, with MongoDB available on the development machine. From this repository:

```powershell
npm --prefix Backend ci
npm --prefix Frontend ci
```

Create an ignored `Backend/.env` with local values. The values below are placeholders for a local installation.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/pathpilot_dev
JWT_SECRET=replace-with-a-random-secret
PORT=5000
HOST=127.0.0.1
CLIENT_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174
# Optional avatar uploads. Set all three variables together.
# CLOUDINARY_CLOUD_NAME=
# CLOUDINARY_API_KEY=
# CLOUDINARY_API_SECRET=
# Optional server-side resume summarization.
# HF_API_TOKEN=
# HF_SUMMARIZE_URL=
```

Run `start.bat` on Windows, or start both commands in separate terminals:

```powershell
npm --prefix Backend run dev
npm --prefix Frontend run dev
```

Open the URL printed by Vite. The backend waits for MongoDB and required configuration before listening. Its `GET /health` reports database readiness. Production requires a random JWT secret of at least 32 characters, HTTPS for the cookie, and an explicit deployment origin allowlist. Keep browser and API on the same site. If an HTTPS reverse proxy serves both the app and API, set `VITE_API_URL=/api` and forward `/socket.io/` with WebSocket support. For separate same-site hosts, set `VITE_API_URL` and optionally `VITE_SOCKET_URL` in the ignored `Frontend/.env` before building. The default uses the browser hostname, backend port 5000 and `/api`. Forward a client IP to the app only through a deliberately configured trusted proxy. The built-in limits use the immediate peer IP for anonymous HTTP requests.

`VITE_TERMS_URL` and `VITE_PRIVACY_URL` can point to approved policy pages. Signup displays legal acceptance when both are available. The browser resume wizard uses local templates and per-account local drafts. The separate Hugging Face route is optional and server-only. Drafts remain in the current browser until its site data is cleared. Legacy drafts saved under the old shared key are excluded from automatic restoration because their original account cannot be determined.

STUN is configured by default. Deployments that need relay coverage can set `VITE_ICE_SERVERS` to a JSON array of WebRTC ICE server descriptors. Vite variables are visible to clients. Keep long-lived TURN secrets out of frontend configuration. Use short-lived credentials issued by the deployment. Calls require HTTPS or localhost for browser media permissions. A dropped signaling session ends the meeting locally and participants can start or join again. The current JWT session expires after seven days. Browser logout clears the local cookie and closes the active client socket. Server-wide token revocation and live migration of rooms would require additional session infrastructure.

## Public design system

The public landing page, account screens and public navigation share the `pp-site` shell in `Frontend/src/public-site`. Scope new public styles to that shell. Workspace pages and public demo bodies keep their existing daisyUI/Tailwind treatment during this phase.

### Tokens

Use the semantic CSS variables from `public.css` in new components. Use the role of a color, rather than a specific swatch, to select a token.

| Role | Variable | Dark | Light |
| --- | --- | --- | --- |
| Canvas | `--pp-bg` | `#090B10` | `#F8F9FE` |
| Surface | `--pp-surface` | `#11151D` | `#FFFFFF` |
| Elevated surface | `--pp-elevated` | `#1D2532` | `#EDF0FA` |
| Primary text | `--pp-text` | `#F1F5F9` | `#151D30` |
| Secondary text | `--pp-secondary` | `#AAB6C9` | `#46536B` |
| Muted text | `--pp-muted` | `#929DB1` | `#59657C` |
| Borders and field borders | `--pp-border`, `--pp-field-border` | `#30394A`, `#637188` | `#CCD3E3`, `#74839E` |
| Accent | `--pp-accent` | `#A5ADFF` | `#4145B4` |
| Primary action | `--pp-action` | `#B6BCFF` | `#454AC9` |
| Hover and active | `--pp-action-hover`, `--pp-active` | `#CBD0FF`, `#24294A` | `#3539AF`, `#E1E5FF` |
| Action text and focus | `--pp-action-text`, `--pp-focus` | `#161936`, `#B7BEFF` | `#FFFFFF`, `#434AC4` |
| Success, warning and error | `--pp-success`, `--pp-warning`, `--pp-error` | `#82D7AC`, `#F1C174`, `#FFADBA` | `#116848`, `#7C4A0D`, `#9B2540` |
| Disabled surface and text | `--pp-disabled`, `--pp-disabled-text` | `#323950`, `#BDC6DA` | `#E0E4F2`, `#505C75` |

Typography uses Segoe UI Variable Text, Segoe UI, and system sans-serif fallbacks. Body type starts at 1 rem, form labels and navigation use .9 rem, and metadata uses smaller text. Display and section headings scale with `clamp()`. Use the 4 px spacing base, the 74 rem content width, responsive gutters, and the 10 px and 16 px radii. Borders separate normal surfaces. Elevation marks the hero illustration and the mobile disclosure. Public styles adapt at 30, 48, 56 and 64 rem.

### Components and theme

- Use `Container` and `SectionHeading` for page and section structure. Use `pp-card` for a surfaced feature group and a border separator for section transitions.
- Use `ButtonLink` for navigation, `Button` for an action, and `IconButton` with a descriptive accessible name. Keep resulting controls at least 44 px high.
- Use `TextField` and `PasswordField` for labels, hints and validation. Use `Feedback` for request errors and `LoadingLabel` for pending actions.
- Use `Brand`, `PublicNavbar` and the shared footer for the public shell. The original waypoint mark also serves as the favicon. Product illustrations are explicitly labeled and use no external media.
- The public shell reads `data-pp-theme` and defaults to dark. The existing `pathpilot-theme` key accepts the legacy `lemonade` and `dracula` values as well as `light` and `dark`. Until the workspace redesign, pages retain their earlier daisyUI styling and default. A saved choice applies to both shells.
- Public interaction respects reduced motion. Use semantic focus indicators and provide text with meaningful status colors. Check dark and light surfaces at 320 px before adding more complex content.

## Verification

```powershell
npm --prefix Backend test
npm --prefix Frontend test
npm --prefix Frontend run lint
npm --prefix Frontend run build
npm --prefix Backend audit
npm --prefix Frontend audit
git diff --check
```

Backend integration tests launch a fresh MongoDB process on loopback using a temporary database directory and stub both cloud services. Put `mongod` on PATH or set `MONGOD_BINARY` to its executable. Install both packages before running the suite because the signaling tests use the frontend Socket.IO client. The tests do not read either app's local environment files. Source credits in the frontend tutorial README and package notices still apply.
