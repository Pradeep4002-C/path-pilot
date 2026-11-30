# PathPilot release review

## Readiness and Git plan

| Target | Decision |
| --- | --- |
| Local demonstration | Use the canonical preview and disposable accounts. Deterministic resume wording is available in ordinary sessions. Eligible adults can opt into GroqCloud writing during a private loopback demo. Use synthetic excerpts during demonstrations. |
| Major project presentation | Present the verified local workflows. Describe the private hosted workflow, provider terms and real-network limits accurately. |
| GitHub publication | Published on `main`. The [scoped MIT license](../LICENSE) covers the owner's licensable original contributions. Inherited code and assets remain subject to their applicable terms. Confirm rights before redistributing material with unresolved provenance. |
| Production deployment | Postponed until after project submission. Verify HTTPS, cookies and origins, WebSocket forwarding, MongoDB indexes and operations, monitoring, real-network WebRTC and TURN, and physical devices before release. |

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

Production startup supports the deterministic Writing Assistant. Keep `GROQ_HOSTED_ENABLED=false` and do not provision a hosted key to the production process for this release. Set `NODE_ENV=production`, an authorized `MONGODB_URI`, a newly generated `JWT_SECRET` of at least 32 characters, `HOST` and `PORT` for the deployment listener, and an explicit HTTPS `CLIENT_ORIGINS` list. Configure frontend `VITE_API_URL` or use a same-site proxy, terminate TLS, and verify secure cookies and WebSocket forwarding in staging.

### Atlas-backed private preview

The canonical loopback preview now uses the operator's dedicated PathPilot Free cluster on AWS Mumbai and the database `pathpilot`. The Windows launcher reads the ignored backend URI and keeps the frontend on port 5176 and the API on port 5031. Certificate-validated connectivity and the authenticated `readWrite@pathpilot` role were verified. The user account and session collections, goals, resumes, community posts, applications, interview progress, and bookmarks initialized with their declared indexes, including unique emails, ownership lookups, and the session TTL index.

The local `pathpilot_ai_preview` database on port 27249 remains available for an explicit rollback. Its eight application collections were empty when inventoried. No accounts, approvals, records or sessions were migrated. Groq approval and revocation were verified on an Atlas-backed account without an inference call. A disposable Cloudinary profile image and its replacement persisted in Atlas, and the test assets were removed. Atlas access should remain limited to the intended backend's egress IP. Validate connection limits, storage headroom, backups, and operational recovery for a future deployment. [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/) · [Atlas Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)

The Groq Services Agreement sets 18+ access to the cloud service and assigns the customer compliance responsibilities if their application may be used by minors. It does not prescribe PathPilot's manual allowlist. The private preview uses operator approval for a known adult audience and separate consent to send each excerpt. Free-plan model limits are organization-wide and the operator should confirm the actual limits in Console. Global Zero Data Retention is operator-reported. A public hosted release needs a validated audience and eligibility policy, legal and privacy review, disclosure and transfer review, centralized quota and abuse controls, monitoring, and authorized deployment validation. The private approval command cannot enable production hosted generation. [Groq terms](https://console.groq.com/docs/legal/services-agreement) · [Data Processing Addendum](https://console.groq.com/docs/legal/customer-data-processing-addendum) · [Data controls](https://console.groq.com/docs/your-data) · [Model listing](https://console.groq.com/docs/model/openai/gpt-oss-120b) · [Free quotas](https://console.groq.com/docs/rate-limits)

### Credential rotation before release

1. The ignored local backend configuration contains the previously rotated JWT signing secret. Replace any separately deployed copies of the exposed secret. Session revocation is handled independently by MongoDB, so deploying this change does not require another rotation.
2. PathPilot's permanent Cloudinary product environment is the operator-owned `pfi0w3w1`. The ignored `Backend/.env` contains the operator's existing application key and sets `CLOUDINARY_AVATAR_ASSET_FOLDER=pathpilot-avatars` for this dynamic-folder environment. The operator reports that the application key currently has the product environment's Master Admin role. Live verification uploaded and retrieved two disposable images, confirmed the replacement persisted after signing back in, and confirmed both images were deleted. For public deployment, replace the broadly privileged runtime key with a Media Library User key and use an authorized administrator from the same environment to grant Folder Manager only on `pathpilot-avatars`. Retest the full lifecycle before retiring the broadly privileged runtime key. [Cloudinary key management](https://cloudinary.com/documentation/developer_onboarding_faq_find_credentials) · [Folder role assignment](https://cloudinary.com/documentation/permissions_assign_roles_api#assign_folder_roles_via_the_admin_api)
3. If MongoDB Atlas still lists the historical database user, confirm its other consumers and replace or remove that user under **Security → Database & Network Access**. In Hugging Face, revoke the retired token in **Settings → Access Tokens** if it still exists. Neither credential is used by the current backend. Keep the recovery archive restricted. [MongoDB database user management](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/?auth-method=password&interface-default-atlas-cli=atlas-ui) · [Hugging Face access tokens](https://huggingface.co/docs/hub/security-tokens)

Privately notify the owner of the senior-owned Cloudinary environment `dlk9qs8rd` that its credential pair appeared in historical Git data. The owner should assess exposure and rotate their own credentials. Keep credential values and the recovery archive private. PathPilot commissioning uses only the operator's environment. The ownership correction supersedes the environment recommendation in the earlier repository handoff report.

## Phase 1 review

Use a single development preview with an isolated database. Check the frontend API URL and cookie hostname when moving between previews. The delegated Chromium results record the photo, Writing Assistant, and navigation evidence.

The original UI reference is commit `213fccad2d8562d8cde6f6517bd499ee4f896409`. Check the registered worktrees with `git worktree list` if a source comparison is needed. Archived screenshots and reports document the prior comparisons. The original browser client hardcodes `localhost:5000`. Use an isolated environment and disposable database for an original runtime comparison.

## Interface motion and assets

PathPilot’s motion uses CSS transforms and opacity for meaningful feedback. Completing a saved goal briefly opens a pointer-transparent viewport celebration. Reduced-motion users receive the corresponding status message without the effect. The refreshed graphics use existing application illustrations, icons and CSS. No new third-party media was added.
