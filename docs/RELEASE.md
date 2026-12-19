# PathPilot release review

## Readiness and Git plan

| Target | Decision |
| --- | --- |
| Local demonstration | Use the canonical preview and disposable accounts. Deterministic resume wording is available in ordinary sessions. Eligible adults can opt into GroqCloud writing during a private loopback demo. Use synthetic excerpts during demonstrations. |
| Major project presentation | Present the verified local workflows. Describe the private hosted workflow, provider terms and real-network limits accurately. |
| GitHub publication | Published on `main`. The [scoped MIT license](../LICENSE) covers the owner's licensable original contributions. Inherited code and assets remain subject to their applicable terms. Confirm rights before redistributing material with unresolved provenance. |
| Production deployment | Local deployment preparation completed. Hosted commissioning requires Git authorization, provider access, the DNS or routing decision, and the release checks below. |

The completed application checkpoint is published on GitHub. Evidence, ignored environment files, generated output and disposable databases stay outside the repository. Preserve existing attribution and applicable third-party notices when redistributing material.

Repository organization and source cleanup are submission preparation. The seven-phase roadmap remains at 50/50 within the verified private demonstration scope.

## Demonstration flow

1. Open the landing page and create a synthetic account.
2. Create a goal due today, show its live reminder and update progress.
3. Build and print a resume. Compare and undo a local wording refinement, then run the job-description matcher.
4. Add an application, update its stage, and create an interview practice entry.
5. Publish a sample discussion, bookmark it, and open readiness.
6. Run a local peer call with the appropriate permission. Sign out and back in to demonstrate persistence.

## Security and deployment boundaries

Production startup requires an explicit list of HTTPS frontend origins in `CLIENT_ORIGINS`. Local development supports HTTP loopback. Terminate TLS and configure WebSocket forwarding at the deployment proxy. Verify both credentialed API traffic and media in the target environment.

Automated regression uses disposable local databases. The Atlas smoke used dedicated synthetic accounts and removed only their fixture records. Never seed or remove production records to run these checks. Durable JWT session revocation is verified both locally and on the private Atlas-backed preview, including rejection after a backend restart, independent concurrent sessions, and Socket.IO checks. Deploy all API and signaling instances together so they enforce the same session rules. Allow the backend to initialize the `authsessions` collection and TTL index, or provision them through deployment tooling and verify the index before serving traffic. Existing JWTs without a session ID require a one-time sign-in. See the [API reference](API.md#authentication-sessions) for the session lifecycle and signaling scope. Review app logs, HTTPS and cookie behavior, and provider limits in the intended deployment before exposing the service publicly.

Production supports the deterministic Writing Assistant and separately gated Groq generation. Follow [Production Groq activation](#production-groq-activation) after verifying the provider configuration. The private-loopback workflow remains available.

## Vercel and Render deployment

Use the default `vercel.app` and `onrender.com` domains. The browser calls relative `/api` URLs on Vercel. The HTTP rewrite forwards them to Render, retains only the PathPilot session cookie on the outgoing request, and sets a server-only proxy header. Render requires that header and checks the exact browser Origin on mutations. The browser stores the host-only, HttpOnly, Secure, SameSite=Strict cookie on the Vercel origin. API responses are private and uncached.

The frontend opens Socket.IO directly on Render. It requests a short-lived socket ticket through the authenticated HTTP API for each handshake. The ticket expires within 60 seconds and can be used for one handshake. The backend records the ticket's identifier in the existing MongoDB session with an atomic update, and the established connection remains bound to that session. Logout revokes the session and disconnects its sockets. Socket.IO checks the exact frontend Origin. WebRTC signaling and media behavior stay separate. Verify the actual Vercel rewrite headers, Set-Cookie forwarding, Origin preservation, WebSocket and polling through Render, ticket replay rejection, and reconnect before public release. [Vercel routes and transforms](https://vercel.com/docs/project-configuration/vercel-json) · [Render WebSockets](https://render.com/docs/websocket)

| Setting | Render | Vercel |
| --- | --- | --- |
| Repository | Existing PathPilot GitHub repository | Existing PathPilot GitHub repository |
| Project or service | `pathpilot-backend` | `pathpilot` |
| Plan | Hobby workspace, Free web instance | Hobby, personal non-commercial use |
| Root directory | `Backend` | `Frontend` |
| Runtime | Node.js 24, set `NODE_VERSION=24.24.0` for the tested patch | Vite and Node.js 24.x |
| Install or build | `npm ci` | `npm ci`, then `npm run build` |
| Start or output | `npm start` | `dist` |
| Health check | `/ready` | Verify a public route and a nested workspace route after connection |
| Releases | Start with auto-deploy disabled | Enable Vercel Authentication on All Deployments before importing or deploying and verify access in a signed-out browser |

Singapore is the first Render region to evaluate for the Mumbai Atlas cluster. Confirm the actual cluster region and check the selected service's **Connect → Outbound** CIDRs. In Atlas under **Security → Network Access**, allow only those regional ranges and approved operator addresses. Render Free shares the regional egress addresses with other services. Require database credentials scoped to `readWrite@pathpilot` and verify deployed access before removing any operator rule. Use only the existing database and current schema. Verify the unique indexes and the `authsessions.expiresAt` TTL. Avoid adding broad network access.

Set backend variables in **Render → Service → Environment**. Set `NODE_ENV=production`, `CLIENT_ORIGINS` to the exact canonical Vercel HTTPS origin, and `MONGODB_URI` to the authorized `/pathpilot` database. Set a fresh, random `JWT_SECRET` of at least 32 characters and a separate `API_PROXY_KEY` generated from 32 random bytes in base64url. Render starts only with the proxy key configured. The server defaults to `0.0.0.0` in production and accepts Render's `PORT`. Keep `TRUST_PROXY_HOPS=0`. For private checks, leave `TRUST_VERCEL_CLIENT_IP=false`. Verify that the rewrite sends Vercel's trusted client IP header and that client input cannot replace it before enabling it for per-IP sign-in and signup throttling. Use a single backend instance while Socket.IO call rooms are held in memory. Enter the scoped Cloudinary credentials and folder as described below.

Under **Vercel → Settings → Environment Variables**, set `RENDER_API_ORIGIN` and `VITE_SOCKET_URL` to the same verified HTTPS Render origin with no trailing slash. Set `VITE_API_URL=/api` and add the matching `API_PROXY_KEY` as a Vercel Secret. Keep the proxy key out of `VITE_` variables. The frontend serves the versioned policies at `/terms` and `/privacy`. Signup checks acceptance of that version. Keep `YOUTH_ACCOUNTS_ENABLED=false` during the first public release. Enable adult collaboration and adult avatar uploads only when the corresponding production safeguards are accepted. The routing file forwards only `/api/` to Render, serves built assets directly, and falls back to the React Router entry for page URLs.

Free Render services can sleep after 15 idle minutes and take roughly a minute to wake. The hosted frontend retries the read-only account check during startup. User-initiated writes still return errors for the user to review. Render documents 750 free hours shared per workspace, usage limits and possible charges when a payment method is present. Verify billing settings and available build and bandwidth allowances before provisioning. Atlas Free documents 0.5 GB of storage and 500 connections. Cloudinary Free includes 25 monthly credits. Keep paid plans, overages and domain purchases outside the release unless separately approved. [Render Free](https://render.com/docs/free) · [Render egress](https://render.com/docs/outbound-ip-addresses) · [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Vercel Deployment Protection update](https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan) · [Atlas Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) · [Cloudinary plans](https://cloudinary.com/pricing)

### Hosted acceptance and rollback

1. Confirm redistribution rights for inherited source and assets, including the WebRTC implementation. Confirm privacy and signup policy pages, operational ownership of each credential, and whether historical credentials still need revocation. Recheck the dependency advisories against the release candidate.
2. Get explicit Git approval before staging, committing or pushing. Enable Vercel Authentication for All Deployments and verify the signed-out gate before making the backend usable. Render Free has a public ingress URL. During commissioning its public health endpoints disclose status only, its API requires the shared proxy header, and its Socket.IO namespace requires a valid ticket. Verify these restrictions before running tests against Atlas. [Render Web Services](https://render.com/docs/web-services) · [Vercel Deployment Protection](https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan)
3. Confirm the exact deployed commit and HTTPS hostnames. Check `/live` for process liveness and `/ready` for MongoDB readiness. `/health` is the legacy readiness alias for the Windows launcher. Review sanitized startup logs and test a service restart and natural cold start. An unsuccessful MongoDB startup exits after bounded retries of recognized transient failures. Index initialization must succeed before the server listens.
4. Verify sign-in, logout and revocation in two browser contexts with third-party cookies blocked. Check nested route refreshes, profile image replacement and cleanup with synthetic fixtures, account isolation and the deterministic Writing Assistant. Confirm WSS, stale or revoked session rejection, room isolation, reconnect and call cleanup. Test with physical devices on separate networks and record failures. The current default is STUN. Arrange approved relay infrastructure with narrowly scoped, short-lived TURN credentials if the target needs relay coverage.
5. Remove only fixtures created for acceptance and record verification before unprotecting Vercel or sharing the URL. For an incident, re-enable Vercel protection and suspend the Render service if public API access must stop. Roll both services back to a known compatible verified pair, or keep them restricted when no safe pair exists. Keep Atlas data and existing user records during a rollback. Use the repository diff to reverse local preparation before any commit, or an explicitly approved revert afterward.

### Atlas-backed private preview

The canonical loopback preview now uses the operator's dedicated PathPilot Free cluster on AWS Mumbai and the database `pathpilot`. The Windows launcher reads the ignored backend URI and keeps the frontend on port 5176 and the API on port 5031. Certificate-validated connectivity and the authenticated `readWrite@pathpilot` role were verified. The user account and session collections, goals, resumes, community posts, applications, interview progress, and bookmarks initialized with their declared indexes, including unique emails, ownership lookups, and the session TTL index.

The local `pathpilot_ai_preview` database on port 27249 remains available for an explicit rollback. Its eight application collections were empty when inventoried. No accounts, approvals, records or sessions were migrated. Groq approval and revocation were verified on an Atlas-backed account without an inference call. A disposable Cloudinary profile image and its replacement persisted in Atlas, and the test assets were removed. Atlas access should remain limited to the intended backend's egress IP. Validate connection limits, storage headroom, backups, and operational recovery for a future deployment. [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/) · [Atlas Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)

The Groq Services Agreement sets 18+ access to the cloud service and assigns the customer compliance responsibilities if their application may be used by minors. It does not prescribe PathPilot's manual allowlist. The private preview uses operator approval for a known adult audience and separate consent to send each excerpt. Free-plan model limits are organization-wide and the operator should confirm the actual limits in Console. Global Zero Data Retention is operator-reported. A public hosted release needs a validated audience and eligibility policy, legal and privacy review, disclosure and transfer review, centralized quota and abuse controls, monitoring, and authorized deployment validation. The private approval command cannot enable production hosted generation. [Groq terms](https://console.groq.com/docs/legal/services-agreement) · [Data Processing Addendum](https://console.groq.com/docs/legal/customer-data-processing-addendum) · [Data controls](https://console.groq.com/docs/your-data) · [Model listing](https://console.groq.com/docs/model/openai/gpt-oss-120b) · [Free quotas](https://console.groq.com/docs/rate-limits)

### Credential rotation before release

1. The ignored local backend configuration contains the previously rotated JWT signing secret. Replace any separately deployed copies of the exposed secret. Session revocation is handled independently by MongoDB, so deploying this change does not require another rotation.
2. PathPilot's permanent Cloudinary product environment is the operator-owned `pfi0w3w1`. The ignored `Backend/.env` contains the operator's existing application key and sets `CLOUDINARY_AVATAR_ASSET_FOLDER=pathpilot-avatars` for this dynamic-folder environment. The operator reports that the application key currently has the product environment's Master Admin role. Live verification uploaded and retrieved two disposable images, confirmed the replacement persisted after signing back in, and confirmed both images were deleted. For public deployment, replace the broadly privileged runtime key with a Media Library User key and use an authorized administrator from the same environment to grant Folder Manager only on `pathpilot-avatars`. Retest the full lifecycle before retiring the broadly privileged runtime key. [Cloudinary key management](https://cloudinary.com/documentation/developer_onboarding_faq_find_credentials) · [Folder role assignment](https://cloudinary.com/documentation/permissions_assign_roles_api#assign_folder_roles_via_the_admin_api)
3. If MongoDB Atlas still lists the historical database user, confirm its other consumers and replace or remove that user under **Security → Database & Network Access**. In Hugging Face, revoke the retired token in **Settings → Access Tokens** if it still exists. Neither credential is used by the current backend. Keep the recovery archive restricted. [MongoDB database user management](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/?auth-method=password&interface-default-atlas-cli=atlas-ui) · [Hugging Face access tokens](https://huggingface.co/docs/hub/security-tokens)

Privately notify the owner of the senior-owned Cloudinary environment `dlk9qs8rd` that its credential pair appeared in historical Git data. The owner should assess exposure and rotate their own credentials. Keep credential values and the recovery archive private. PathPilot commissioning uses only the operator's environment. The ownership correction supersedes the environment recommendation in the earlier repository handoff report.

The dedicated `pathpilot-render-avatars` key has the Media Library User role and a verified Folder Manager grant on `pathpilot-avatars`. Enter its credentials in Render's secret settings during authorized provisioning and verify the avatar lifecycle with synthetic records. Replacing an avatar changes the active reference and retains previously published assets. The application deletes only a new upload that it can prove was never published. For acceptance, record the exact asset IDs created by the synthetic accounts and use the scoped credential to remove those fixtures.

### Signup privacy disclosure

For operator review, describe the account details and workspace records stored in Atlas, the browser-local drafts, the community information visible to other users, and the profile images served through Cloudinary. Explain that calls exchange peer connection information and media with the other participant and when selected resume statements are sent to Groq after explicit consent. Supply the operator's contact, retention and deletion terms, and policies for intended age groups before approving the final signup notice and linking it in Vercel.

## Phase 1 review

Use a single development preview with an isolated database. Check the frontend API URL and cookie hostname when moving between previews. The delegated Chromium results record the photo, Writing Assistant, and navigation evidence.

The original UI reference is commit `213fccad2d8562d8cde6f6517bd499ee4f896409`. Check the registered worktrees with `git worktree list` if a source comparison is needed. Archived screenshots and reports document the prior comparisons. The original browser client hardcodes `localhost:5000`. Use an isolated environment and disposable database for an original runtime comparison.

## Interface motion and assets

PathPilot’s motion uses CSS transforms and opacity for meaningful feedback. Completing a saved goal briefly opens a pointer-transparent viewport celebration. Reduced-motion users receive the corresponding status message without the effect. The refreshed graphics use existing application illustrations, icons and CSS. No new third-party media was added.

## Inclusive access operation

- The landing page, placement and interview information, public goal and resume demos, privacy notice and terms are open without an account. Initial anonymous navigation does not request the account service. The operator is Pradeep Chavan and the official contact is pathpilot.contact@gmail.com.
- Adult self-registration requires the declared adult age group and current policy acceptance. Existing accounts retain their data and require eligibility review before private access. A declaration is not independent proof of age. On suspected ineligible access or abuse, the operator reviews the case and can restrict the exact account.
- Keep youth enrollment disabled until the provider arrangements and operator guardian-verification, consent, renewal and withdrawal procedure are separately validated. Under-13 registration remains deferred. The invitation workflow reserves a single account ID, binds the invitation to the guardian-approved email digest, hashes the invitation and checks consent expiry and withdrawal on private requests. Youth accounts cannot use discussions, member bookmarks, video signaling, hosted AI, server-stored resume records or avatar upload.
- Production adult collaboration and adult avatar uploads default off. Enable `ADULT_COLLABORATION_ENABLED=true` or `ADULT_AVATARS_ENABLED=true` only after their respective verification and release clearance. Follow the production Groq activation requirements before enabling AI.
- The operator can receive privacy, verified deletion, guardian withdrawal and abuse requests through the published contact. Verify identity and authority proportionately; never request passwords or raw identity documents through email. Record the minimum necessary case reference and follow applicable response/retention rules. Account deletion is a manual process covering exact associated workspace, session and media records, including replaced images. Clear browser-local data on the user's own devices. Do not promise automatic deletion or provider-cache purge timelines.

The local authenticated operator command supports exact verified cases. Only use against the intended database and authorized records. Confirm correct target and guardian verification before issuing an invitation, and securely deliver the single-use code privately to the verified guardian. Codes expire after 72 hours and consent expires after one year unless renewed or withdrawn. Do not run enrollment commands for real children while youth enrollment is disabled.

```sh
npm --prefix Backend run account-access -- invite STUDENT_EMAIL PRIVATE_CASE_REFERENCE authorised-token --verified-guardian
npm --prefix Backend run account-access -- revoke-consent ACCOUNT_ID --confirmed
npm --prefix Backend run account-access -- adult-transition ACCOUNT_ID PRIVATE_CASE_REFERENCE --verified-adult
npm --prefix Backend run account-access -- suspend ACCOUNT_ID --confirmed
npm --prefix Backend run account-access -- restore ACCOUNT_ID --confirmed
npm --prefix Backend run account-access -- hide-discussion POST_ID --confirmed
npm --prefix Backend run account-access -- restore-discussion POST_ID --confirmed
```

The invitation command assumes the operator has already verified the guardian through an appropriate reliable method, not that the command itself performs identity verification. Keep documentary proof confidential outside the repository and preserve only necessary consent evidence in the app. Do not activate youth accounts on the existing free tiers until the applicable child-data and provider obligations are confirmed.

## Production Groq activation

1. Verify the existing Groq project is Free, paid usage is disabled, the configured model is permitted, and the organization's actual request and token limits leave room for PathPilot and any other clients. Confirm applicable data terms, the project's retention setting and the privacy notice before routing a real excerpt.
2. In the existing Render service's secure settings, use `GROQ_MODEL=openai/gpt-oss-120b`, the existing project key in `GROQ_API_KEY`, and approved explicit limits in `GROQ_DAILY_LIMIT` and `GROQ_ACCOUNT_DAILY_LIMIT`. Application ceilings are 90 and 10 per rolling 24 hours. Reduce both as needed for the actual organization allowance. Use `GROQ_PRODUCTION_APPROVED=true` and `GROQ_HOSTED_ENABLED=true` only on the approved, protected candidate first. Never put the key in Vercel client variables or Git.
3. Confirm Atlas created the WritingQuota TTL index and the runtime account can atomically reserve requests. MongoDB keeps a rolling history of account IDs and timestamps for up to 25 hours after the latest reservation, subject to TTL cleanup. Each protected generation request requires an eligible adult account, the authenticated API proxy, an approved HTTPS Origin and explicit consent. Failed or canceled dispatch attempts remain charged against the local budget. Storage or provider errors leave deterministic editing available.
4. Generate from a fictional excerpt on the protected deployment. Confirm explicit consent, rules-based fallback, and privacy and terms wording. Remove only synthetic fixtures. If production AI needs to be withdrawn, set `GROQ_HOSTED_ENABLED=false` and deploy the settings. Preserve the quota record and existing accounts.

[Groq agreement](https://console.groq.com/docs/legal/services-agreement) · [Groq data controls](https://console.groq.com/docs/your-data) · [Groq rate limits](https://console.groq.com/docs/rate-limits)
