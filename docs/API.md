# PathPilot API and storage reference

The API uses the `jwt` cookie or a bearer token when there is no cookie. Write requests check configured origins. API responses use `Cache-Control: no-store`. Most bodies are limited to 128 KiB. Avatar upload has a separate 3 MiB JSON-body allowance and a 2 MiB decoded image limit.

## Authentication sessions

Registration and login persist an `AuthSession` in MongoDB before issuing an HS256 JWT. The JWT contains the account ID, a random UUIDv4 session ID (`sid`), and a seven-day expiration. The session stores that identifier, its owner, its expiry, a nullable revocation timestamp and any recently consumed hosted socket ticket identifiers with their expirations. The cookie is HttpOnly, SameSite=Strict and scoped to `/`, with Secure enabled in production.

Protected requests check the signature and claims, the owner and current expiry of the unrevoked session, and the account. Invalid sessions return 401. Unavailable session storage denies access. Logout writes the revocation before clearing the cookie and leaves other sessions active. Repeated logout is safe. A storage failure returns 503 and leaves the cookie available for retry. An expected-account mismatch returns 409 without revoking the current account's session.

MongoDB's unique `_id` index serves session lookups. A TTL index on `expiresAt` removes expired records, including revoked ones. The API enforces expiry even while an expired document remains in MongoDB. Tokens issued before session identifiers were added require one fresh sign-in. Existing accounts and content need no data migration. Accounts created before eligibility support retain their records and can sign in to complete eligibility; private features remain blocked until accepted.

| Method | Route | Access and purpose |
| --- | --- | --- |
| GET | `/health` | Public database readiness, 200 ready or 503 unavailable. |
| POST | `/api/auth/signup` | Public and rate-limited. Requires the adult or guardian-consented teen age band, true policy acceptance and the current policy version in addition to name, email and password. Teen enrollment is closed for the initial launch. |
| POST | `/api/auth/login` | Public and rate-limited. Validates credentials and establishes a new session before issuing the cookie. |
| POST | `/api/auth/logout` | Revokes the current session in MongoDB and clears the cookie. |
| GET | `/api/auth/check` | Current authenticated account profile and server-calculated eligibility. |
| GET | `/api/auth/eligibility` | Current policy version and youth-registration availability. |
| POST | `/api/auth/eligibility` | Signs an existing account's eligibility declaration; requires an authenticated session. |
| POST | `/api/auth/guardian-invitation/check` | Validates an operator-issued invitation when youth enrollment is enabled. |
| PUT | `/api/auth/update-profile` | Eligible adult avatar, rate-limited. Receives a validated PNG, JPEG, or WebP data URL and an optional expected `accountId`. Returns the current account. Concurrent replacements or stale account identifiers return 409. |
| GET | `/api/goal/fetchgoals` | Own goals. |
| POST | `/api/goal/goals` | Creates a goal owned by the active account. |
| PUT | `/api/goal/updategoals/:id` | Updates own goal fields and authorized state changes. |
| PATCH | `/api/goal/goals/:id/progress` | Updates own recorded progress and derives completion state. |
| DELETE | `/api/goal/deletegoals/:id` | Deletes an owned goal. |
| GET | `/api/community/fetch` | Shared discussion feed for eligible adult accounts when enabled. Post and comment authors contain only `_id`, `fullName`, and a Cloudinary image URL or empty `profilePic`. Posts and comments from deleted or unconfirmed accounts are hidden, as are moderated discussions. Discussion writes use the same projection. |
| POST | `/api/community/create` | Publishes a discussion under the active account. |
| PUT | `/api/community/update/:id` | Owner-only discussion editing. |
| DELETE | `/api/community/delete/:id` | Owner-only discussion deletion. |
| POST | `/api/community/posts/:id/like` | Atomically toggles the current account's like. |
| POST | `/api/community/add/:id/comments` | Adds a bounded comment as the active account. |
| GET | `/api/resume/assistant` | Authenticated. Returns `{ provider: "hosted", maxInput: 1800 }` for an eligible adult session in an approved deployment or `{ provider: "local", tasks: [] }`. |
| POST | `/api/resume/summarize` | Authenticated. Returns `{ summary }`. Local accepts `text`, optional `task` and `role` up to 12,000 text characters. Hosted accepts `provider: "hosted"`, `text`, `task`, and Booleans `consent: true` and `adultConfirmed: true`. Hosted accepts up to 1,800 characters and 16 short statements. Tasks are `summary`, `summary-refine`, `experience`, and `project`. |
| POST | `/api/resume/save` | Creates a legacy adult-only owned server record. The active Resume Studio draft remains browser-local. |
| GET | `/api/applications` | Owned paginated rows. Supports `page`, `stage`, `search`, and `sort`. |
| GET | `/api/applications/summary` | Owned stage and total counts. |
| GET | `/api/applications/deadlines` | Owned upcoming and overdue date projections and counts. Requires `today=YYYY-MM-DD`. |
| POST | `/api/applications` | Creates an owned application with validated fields and calendar dates. |
| GET | `/api/applications/:id` | Reads an owned application. |
| PATCH | `/api/applications/:id` | Updates the supplied fields of an owned application. |
| DELETE | `/api/applications/:id` | Deletes an owned application. |
| GET | `/api/interviews/catalog` | Authenticated access to the shared versioned question catalog. |
| GET | `/api/interviews/progress` | Own practice flags, notes, and timestamps. |
| PUT | `/api/interviews/progress/:id` | Updates own practice, revision, and notes against a valid catalog ID. |
| GET | `/api/bookmarks` | Own bookmarks, paginated. Omits removed discussion posts. |
| PUT | `/api/bookmarks/:id` | Idempotently saves an existing discussion for the current account. |
| DELETE | `/api/bookmarks/:id` | Idempotently removes the current account's bookmark. |

Malformed identifiers return 400. Missing and foreign owned records use the same 404 behavior. Library and provider errors are returned as bounded messages.

## Data relationships

```mermaid
erDiagram
    USER ||--o{ AUTH_SESSION : owns
    USER ||--o{ GOAL : owns
    USER ||--o{ RESUME : owns_legacy_record
    USER ||--o{ COMMUNITY_POST : authors
    USER ||--o{ APPLICATION : owns
    USER ||--o{ INTERVIEW_PROGRESS : owns
    USER ||--o{ BOOKMARK : owns
    COMMUNITY_POST ||--o{ BOOKMARK : references
    CATALOG_QUESTION ||--o{ INTERVIEW_PROGRESS : identifies
```

`InterviewProgress` has a unique owner/question pair. `Bookmark` has a unique owner/post pair. Applications are indexed by owner, stage, and dates. Existing Goal updates use owner filters and an optimistic version. Community discussion text is shared with signed-in users, while email addresses and private account fields stay outside the public author projections.

Authenticated Socket.IO handles room creation and joining, signaling, media state, hand raise, bounded chat, and leave. Each connection verifies the JWT, active session and account. Hosted socket handshakes require a ticket with a unique identifier and a lifetime of at most 60 seconds, obtained from the authenticated HTTP API. MongoDB atomically records its first use in the existing session, so a second handshake with the same ticket is rejected even after a backend restart. Expired identifiers are pruned when another ticket is consumed. Reconnects request a fresh ticket. Each incoming event rechecks the session in MongoDB. Local logout disconnects sockets for that session on the handling instance after revocation is saved. An operation already authorized when logout began may finish. Another instance rejects the next protected event or handshake through the shared store. Immediate cross-instance disconnection and room migration are outside the local verification. WebRTC carries media directly between peers when the network permits it. Session checks govern the signaling server. Use an authorized relay configuration where TURN is needed.

Hosted demo calls send selected, eligible statements from the excerpt the user enters and approves. The server checks the suggested wording against the source facts before returning it for review. Deterministic wording runs on the PathPilot server. Browser drafts, keyword matching, and the draft part of analytics stay in the browser. Goal reminders and readiness do not create independent collections.
Authenticated browser requests carry an expected account identifier in `X-PathPilot-Account`. The cookie still authenticates and authorizes the request. A mismatched identifier returns 409 with `code: "ACCOUNT_CHANGED"`, so stale tabs can refresh without making a request against a different account's data.

Call participant events include the same safe name and photo data with `id` as the socket identity key. A successful photo save publishes `peer-profile` to the account's active room. Chat messages retain the sender ID and display name.

## Hosted writing

Hosted access requires an authenticated, eligible adult. Private loopback additionally requires operator approval. Production requires verified API proxy authentication, an approved HTTPS origin for generation requests, and explicit production configuration. A stored revocation also blocks hosted access. Public endpoints never expose or accept the operator decision field. Age confirmation and excerpt consent are required for each request.

The backend sends an indexed set of selected statements to GroqCloud chat completions. The backend owns the model and key. The request has no browsing, external tools, account identifiers or target role. The response returned to the browser contains a grounded suggestion only. Local wording runs inside PathPilot’s backend.

The API allows 16 Writing Assistant requests per account per minute, including invalid requests and local wording. Hosted dispatch is separately limited to four starts per minute and 120 starts in a rolling day per backend process. A single account can have one active hosted call, with at most two total. Hosted calls have a 16-second timeout. A disconnected client aborts the request locally. Upstream processing may already have begun. A provider 429 starts a bounded cooldown using `Retry-After`. Retries are user initiated.

| Status | Meaning |
| --- | --- |
| `400` | Invalid action, payload or missing consent. |
| `401` | No valid authenticated session. |
| `403` | Adult confirmation or private preview eligibility is missing. |
| `422` | Ineligible excerpt, no usable facts, or a suggestion that failed grounding. |
| `429` | Account or application request limit, concurrency guard or provider quota. |
| `502` / `503` / `504` | Invalid or failed provider response, unavailable hosted processing, or timeout. |

Production reservations enforce a rolling 24-hour global and per-account limit and a rolling one-minute global limit in MongoDB before provider dispatch. The expiring quota record contains account IDs and timestamps. It contains no resume text. Provider errors or a full quota leave rules-based editing available. See the [release and activation instructions](RELEASE.md#production-groq-activation).
