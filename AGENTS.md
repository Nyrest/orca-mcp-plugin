# Orca MCP

Build and ship **Orca MCP** in `orca-mcp-plugin`. One native Orca plugin exposes a Streamable HTTP MCP server at `/mcp` so external clients can manage agents across local, SSH and paired Orca hosts. The primary workflow is to select a machine and model, dispatch work, leave the conversation, then receive a completion or approval event in ChatGPT Dots.

## 1. Installation and lifecycle

- Ship a native `trusted-worker` plugin with a validated manifest, bundled dependencies and native Orca Settings contributions. After installation and permission approval, start automatically. No separate daemon, global npm packages, shell setup or cloud account for LAN use.
- Contribute a functional status bar item showing connection health, active jobs and pending approvals. Use Orca's persistent worker lifecycle. On restart, restore subscriptions and reconcile active jobs before accepting conflicting work. On disable, close listeners, cancel watchers and flush state without terminating user agents.
### Native settings only

- Use Orca’s built-in Settings → Plugins → Orca MCP as the sole settings surface. Declare controls in [`contributes.settings`](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-manifest.md#settingcontribution) with `settings:own`. Use Orca-rendered toggles for VPN and Internet access, a validated integer port, native selectors for policies and text fields for non-secret addresses. Provide defaults and concise help text. No custom HTML settings page, embedded webview, standalone dashboard or duplicate configuration panel.
- Use Orca’s status bar, command palette and notifications for endpoint display, copy URL, connection tests, diagnostics, retry and key management. Use native secure input when available. If the installed API lacks a masked setting, use a dedicated Orca command for secure key entry or generation and keep the secret out of ordinary string settings. Never display a plaintext key in notifications. The OAuth login form is for client authorization only.
- Apply validated changes safely, show effective network scope, report port conflicts and preserve the last working configuration on failure. Verify native settings persist across restarts.

## 2. Integration rules

Use strict TypeScript, the official MCP TypeScript SDK and typed schemas. Keep transport, tools, authorization, Orca adapters, job state and delivery separate. Prefer small, testable modules and injected dependencies.

**Plugin API first, CLI fallback.** Detect supported methods with `orca.host.has`, check permissions and inspect host-specific capabilities. Use the following routing rules.

| Operation | Preferred implementation | Boundary |
|---|---|---|
| Projects and workspaces | `project.list`, `workspace.list` with status, `workspace.create` | Use CLI for missing host or worktree options |
| Agent discovery and launch | `agents.list`, `agent.launch` | Use CLI when model, effort or native chat selection requires it |
| History and resume | `agent.listSessions`, `agent.resume` | History is local metadata. Use host-scoped CLI for transcripts and search |
| Messaging | `agent send` for native chat, `orchestration send` for tracked workers | Keep terminal input an explicit operation |
| Tracked work | `orca orchestration` with JSON output | Persist run, task and dispatch receipts |
| Monitoring | Native events plus authoritative runtime reads | Reconcile gaps, remote hosts and chat sessions lacking events |

Run the installed CLI via argument arrays with a timeout, cancellation, bounded output and JSON validation. Preserve the Orca profile. Never expose arbitrary CLI or shell execution. Fall back only for missing functionality. Permission denial, lost responses and ambiguous writes require explicit handling. Avoid private RPC dependencies.

## 3. MCP tool contract

Expose focused, discoverable tools with concise descriptions, strict input schemas, accurate read-only, destructive and idempotency annotations, structured results and short text summaries. Group related operations only when their permissions and effects match.

| Area | Required behaviour |
|---|---|
| Discovery | List hosts, health, OS, projects, providers, available models, reasoning levels and supported operations. Report unknown availability honestly. |
| Workspaces | List, inspect, create, open and rename worktrees. Support repository, base branch, setup policy and existing workspace selection. Make deletion explicit and separate. |
| Sessions | Search history, read transcripts incrementally, start, reuse, resume and fork where supported. Accept an explicit session ID. Report the actual strategy and resulting IDs. |
| Agents | Run multiple agents concurrently. Select host, workspace, provider, model, effort and prompt. Support queued follow-ups, steering, interruption and cancellation where available. |
| Orchestration | Create runs and dependent tasks, dispatch workers, inspect progress, read results, retry failed attempts and release workers. Preserve history and worktrees on release. |
| Approvals | List pending requests with context and permitted choices. Approve or reject by request ID after explicit authorization. Reject expired, mismatched or already settled requests. |
| Terminals | List and read bounded output. Gate writes separately. Support cursors or screen snapshots where available. |

- Route by stable `hostId`. Bind handles to the authenticated principal, execution host and workspace. Reject ambiguous names, unavailable hosts and unsupported explicit model choices. Never silently switch to local execution or another model.
- For automatic session reuse, check project, branch, workspace, provider, current activity and context relevance. Respect explicit choices. A fresh session must never masquerade as a resumed or forked one.
- Start long work asynchronously. Return a durable `jobId` immediately and expose status, results and cancellation by that ID. Support idempotency keys. Record intent before dispatch, reconcile uncertain outcomes before retrying and prevent duplicate workers.
- Bound parallelism per host. Queue conflicting writes to a shared worktree or use isolated worktrees. Keep independent jobs concurrent.
- Default to concise summaries with pagination, cursors and explicit truncation. Include machine-readable error codes, retryability and a useful recovery action. Distinguish offline, denied, unsupported, timed out and outcome unknown.

## 4. MCP Events and ChatGPT Dots

Implement [OpenAI MCP Events](https://developers.openai.com/plugins/build/mcp-events) on the authenticated MCP endpoint. Advertise `events` and support `events/list`, `events/subscribe` and `events/unsubscribe`. Extend the SDK narrowly if needed. Clients must be able to finish their turn immediately after dispatch.

- Publish `agent.completed`, `agent.failed`, `agent.cancelled`, `agent.approval_required`, `agent.question`, `agent.interrupted`, `host.offline` and `host.online`. Support filters by host, project, session, job and dispatch. Include manually launched agents where observable.
- Listen for `agent.status.changed` and workspace changes. Use worker mail and runtime outcomes to confirm completion. A quiet terminal does not prove success. Distinguish questions from permission prompts. If only a generic waiting state is known, emit `agent.attention_required` and direct the user to Orca.
- Never infer approval from a notification. Bind each decision to the exact pending action and authorized actor. If there is no supported response API, provide a manual handoff and observe the outcome.
- Persist subscriptions, expiration, cursors and a delivery outbox. Verify callbacks with a signed, short-lived challenge. Sign HTTPS deliveries using Standard Webhooks. Validate destinations at connection time, block private and metadata addresses and reject redirects.
- Deliver at least once with stable event IDs. Deduplicate repeated signals, retry transient failures with backoff and preserve failed deliveries for inspection. Renew subscriptions without duplicates. Stop delivery on unsubscribe, expiry or revoked access.
- Keep payloads small. Include IDs, timestamp, state, outcome, summary and any pending request ID. Fetch transcripts and diffs on demand. Never push secrets or full terminal logs by default.

## 5. Network access and authentication

- Default to loopback and directly connected LAN only. Provide independent **Allow VPN** and **Allow Internet** switches, both off. Classify interfaces and source networks for IPv4 and IPv6. Private IP space alone cannot identify a LAN. Deny unknown routes by default.
- Validate Host and Origin. Honor forwarded headers only from explicitly trusted proxies. Require HTTPS for public access. Explain how to configure a reachable public URL for Dots. Enabling Internet access alone does not establish a tunnel or configure DNS.
- Generate a random 256-bit API key on first use. Store it using Orca secrets. Follow the native key management rules above. Offer copy, replace, regenerate and revoke actions. Authenticate every tool and subscription, including LAN clients. Never put keys in URLs or logs.
- Accept Bearer API keys. Also implement OAuth authorization code flow with PKCE S256, discovery and ChatGPT-compatible client registration. Users enter the API key on the plugin's own authorization page. Issue separate scoped, expiring, revocable tokens. Validate redirect URIs exactly, rate-limit authentication and invalidate dependent grants on key rotation.
- Separate read, dispatch, terminal write, approval and destructive permissions. Restrict access by host and project. Audit sensitive operations with redacted arguments.

## 6. Delivery and acceptance

Ship an installable release, source, automated tests and a short README covering LAN setup, OAuth, Dots subscriptions, compatibility and troubleshooting. Verify these scenarios before claiming support.

1. Install cleanly, confirm native settings and secret handling, remain available after idle, restart without duplicate listeners and stop cleanly on disable.
2. Run different agents and models on two hosts. Disconnect one and confirm no request moves to the other.
3. Lose a dispatch response, reconnect and retry with the same key. Exactly one worker should exist.
4. Subscribe, dispatch, end the client turn, receive an approval request, decide once and receive the final outcome. Test duplicate delivery, restart, renewal and unsubscribe.
5. Verify LAN, VPN, public access, key rotation, OAuth and cross-client isolation. Test Windows and Linux. Report mocked tests separately from live Orca and Dots checks.

## References

Read the [Host API](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-host-api.md), [plugin guide](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md), [CLI reference](https://orca.dev/docs/cli/reference) and [orchestration guide](https://orca.dev/docs/cli/orchestration). Borrow [Kobra](https://www.npmjs.com/package/@krzysztofkobra/orca-mcp)'s typed handlers and event sequencing, and [BuildContext](https://github.com/BuildContext/orca-mcp)'s ownership checks, recovery and audit patterns. Preserve applicable license notices for reused code.
