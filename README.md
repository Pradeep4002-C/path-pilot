# 🚀 PathPilot

PathPilot is a placement preparation workspace for tracking goals and applications, creating printable resumes, practicing interviews, and collaborating with peers. It combines manually recorded activity with transparent preparation analytics.

---

## 🛠️ Tech Stack

### 🌐 Frontend
- React, Vite, React Router and JavaScript
- Tailwind CSS, shared PathPilot tokens and Lucide icons
- Zustand and Axios

### 🖥️ Backend
- Node.js
- Express.js
- REST APIs

### 🗄️ Database
- MongoDB
- Mongoose

### Resume tools
- Optional server-side Hugging Face summarization for selected resume facts
- Local summary templates, local keyword comparison and browser PDF output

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

`VITE_TERMS_URL` and `VITE_PRIVACY_URL` can point to approved policy pages. Signup displays legal acceptance when both are available. The browser resume wizard uses local templates and per-account local drafts. The optional Hugging Face adapter is server-side. In Resume Studio, users review which text will be sent and explicitly apply or reject the returned suggestion. Drafts remain in the current browser until its site data is cleared. Legacy drafts saved under the old shared key are excluded from automatic restoration because their original account cannot be determined.

STUN is configured by default. Deployments that need relay coverage can set `VITE_ICE_SERVERS` to a JSON array of WebRTC ICE server descriptors. Vite variables are visible to clients. Keep long-lived TURN secrets out of frontend configuration. Use short-lived credentials issued by the deployment. Calls require HTTPS or localhost for browser media permissions. A dropped signaling session ends the meeting locally and participants can start or join again. The current JWT session expires after seven days. Browser logout clears the local cookie and closes the active client socket. Server-wide token revocation and live migration of rooms would require additional session infrastructure.

## Public design system

The public landing page, account screens and public navigation share the `pp-site` shell in `Frontend/src/public-site`. Scope new public styles to that shell. Workspace pages and public demos reuse the same tokens and shared controls.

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
- The public shell reads `data-pp-theme` and defaults to dark. The existing `pathpilot-theme` key accepts the legacy `lemonade` and `dracula` values as well as `light` and `dark`. A saved choice applies to both shells. Both default to dark.

### Workspace UI

The authenticated shell uses a desktop sidebar and a mobile navigation drawer. Interviews and placement examples use the same page components for guests and signed-in users. Workspace controls and status feedback extend the public design tokens.

Resume drafts are stored locally for the signed-in account. Choose Final preview and then Print / Save as PDF to export the document. Practice rooms use the existing one-to-one Socket.IO and WebRTC flow. Placement listings and interview feedback examples are illustrative.
- Public interaction respects reduced motion. Use semantic focus indicators and provide text with meaningful status colors. Check dark and light surfaces at 320 px before adding more complex content.

## Preparation modules

| Module | What it does | Storage |
| --- | --- | --- |
| Resume writing assistant | Uses the existing Hugging Face summarization route to help prioritize supplied facts for a draft summary. When polishing, it keeps the selected claims and normalizes capitalization, punctuation and line breaks, with a small set of wording substitutions that preserve the original action. The comparison offers Apply, Reject and Restore original. | Resume remains account-scoped in browser storage. Only the selected text is sent externally after an explicit request. |
| Resume and job match | Finds supported skills and phrases using case-insensitive normalized tokens and aliases. Coverage is unique detected terms present in the resume divided by all unique recognized terms in the job title and description, rounded to a percentage. Unsupported descriptions show no percentage. | Runs locally. The pasted description lasts for the editor visit. |
| Application tracker | Manually records opportunity details, eight stages, deadlines and follow-ups. Includes board and list, search, filtering, and editing. | Account-scoped MongoDB records. |
| Goal reminders | Compares the browser's local calendar date with each target date. Active deadlines through seven days and high-priority deadlines through two weeks appear with due-today and overdue indicators. Completed and archived records are excluded. In-progress goals with zero recorded progress and an imminent or overdue deadline receive a progress prompt. | Derived from existing goals while PathPilot is open. |
| Interview question bank | 64 original questions across nine categories, searchable by question or tag, with answer reveal, practice and revision flags, and notes. | Versioned server catalog. Per-user notes and markers persist in MongoDB. |
| Community bookmarks | Saves discussions to the signed-in account. Deleted posts are excluded from the saved view. | Account-scoped MongoDB relationship. |
| Placement readiness | Shows goal completion, saved-resume basics, self-reported interview practice, application stages, and deadlines. | Computed from existing data. Draft metrics remain browser-local. |

Goal completion is completed non-archived goals divided by all non-archived goals. The status chart includes archived goals as a separate group. Resume basics checks name, email or phone, and any populated content section. Interview coverage uses the number of marked questions divided by the active catalog count per category. Pipeline shares use stage count divided by all tracked applications. Deadline metrics count saved application deadlines and scheduled interview or assessment dates on open applications. Analytics describe preparation activity and do not predict hiring outcomes.

### Optional AI provider setup

Set `HF_API_TOKEN` on the backend with inference access. The default uses Hugging Face HF Inference and `facebook/bart-large-cnn`. Set `HF_SUMMARIZE_URL` to a trusted HTTPS summarization endpoint with the compatible request and response shape if the default is unavailable. Use an endpoint that accepts `inputs` and returns `summary_text`. Provider responses are time- and length-bounded. For the contextual assistant, PathPilot uses only sentences from the selected input in the displayed suggestion. It removes common email, phone and URL formats before sending. Review the text for addresses or identifying details embedded in descriptions. When provider credentials or capacity are unavailable, the editor and local templates remain available. Local automated verification uses a controlled provider stub.

### Data and ownership

The existing User, Goal, CommunityPost and Resume models retain their schemas. No existing records need a migration.

| Collection | Owner and relationships | Index and lifecycle |
| --- | --- | --- |
| Application | Required User reference | Owner/update and owner/stage/date indexes. Users create, edit and delete their own records. Dates use UTC midnight to represent calendar days. |
| InterviewProgress | Required User reference and catalog question ID | Unique owner/question pair. The catalog is shared and does not get duplicated in user records. |
| Bookmark | Required User and CommunityPost references | Unique owner/post pair, indexed by owner and creation date. Removing a bookmark is idempotent. Bookmarks pointing to deleted posts are hidden on reads. |

The private routes use cookie authentication and database-level ownership filters. Each application list page returns up to 100 records and account-wide stage totals. Deadline previews return up to 12 records per type plus exact upcoming/overdue counts. Bookmark listings page results and omit deleted posts. Provider requests use the existing authenticated per-account rate limit.

Source attribution for the inherited project and the WebRTC tutorial remains in the repository history, the frontend [source credits](Frontend/src/README.md), and the applicable package notices.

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
