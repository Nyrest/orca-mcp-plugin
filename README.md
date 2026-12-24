# 🔌 MCP Server for Orca

Run an MCP server inside Orca so ChatGPT or another compatible MCP client can start Codex, Claude and other coding agents on your computers and SSH hosts. Create Git worktrees, follow progress and read available results from chat.

## ✨ Features

- 🖥️ **Pick your machine and workspace.** Choose your local computer, a paired machine or an SSH host (terminal agents only), then select an existing project workspace or create a new Git worktree (for example, a branch for a bug fix).
- 🤖 **Choose agent, model and reasoning effort.** Check which providers (such as Codex or Claude) and models are available on that machine, then start a task with a supported model and reasoning level.
- ⚡ **Run tasks in parallel.** Dispatch agents across different projects at the same time up to your per-host limit, while tasks in the same workspace wait their turn one after another.
- 💬 **Resume and search past sessions.** Search workspace history on local or paired machines, read excerpts from linked conversations and resume supported terminal sessions or reuse idle chats.
- 📊 **Follow progress and stop work.** Check job status, read available results, send follow-ups, cancel queued jobs, stop tracked workers or interrupt terminal agents with **All operations**.
- 🔔 **Get notified when agents need you.** Subscribe to MCP events for completions, failures, questions and approval prompts, then review approval requests in Orca.
- 🔐 **Control access by permission level.** Switch between **Read only**, **Read and dispatch** and **All operations** to decide whether clients can inspect workspaces, run agents that edit files, or send terminal input and delete worktrees.
- 🌐 **Connect locally, over VPN or through ChatGPT Tunnel.** Use your Orca API key for local or LAN access, enable **Allow VPN** or **Allow Internet** (for your own HTTPS reverse proxy), or set up **ChatGPT Tunnel** with an OpenAI API key and choose shared access or OAuth.

![MCP Server for Orca](images/cover.jpg)

## 📦 Install

### From the Orca plugin directory (recommended)

1. In Orca 1.4.309 or later, open **Settings → Plugins** (if plugins are off, select **Turn on plugins**), or visit the [Orca plugin directory](https://orca.dev/plugins/nyrest/orca-mcp-plugin) and click **Open in Orca**.
2. Search for **MCP Server for Orca** (or `mcp-bridge`) and select **Review & install**.
3. Review the permissions and click **Install & enable**.

### From a Git URL

1. In Orca 1.4.309 or later, open **Settings → Plugins** and choose **Add plugin → From a Git URL…**.
2. Paste `https://github.com/Nyrest/orca-mcp-plugin.git` and click **Continue**.
3. Check the resolved version and commit, click **Install**, review the permissions and enable the plugin.

After installing, open a workspace and click **MCP** in the status bar. Keep Orca open while you use it.

## 🔗 Connect ChatGPT

For a personal tunnel, leave **Allow VPN** and **Allow Internet** off. Everyone who can use the tunnel shares the permissions you choose in Orca.

1. In the MCP panel, turn on **ChatGPT Tunnel**.
2. Click **Get ID** to choose or create an [OpenAI tunnel](https://platform.openai.com/settings/organization/tunnels). Paste its ID into Orca.
3. Click **Get key** to create an [OpenAI API key](https://platform.openai.com/settings/organization/api-keys). Choose **Restricted** and allow **Read** and **Use** for **Tunnels**. Paste the key into **OpenAI API key** in Orca.
4. Click **Connect tunnel**. Once it says **Connected**, click **Copy ID**.
5. In [ChatGPT Plugins](https://chatgpt.com/plugins), choose **Add → Add custom MCP server**. Name it **Orca**, select **Tunnel**, paste the ID and choose **No authentication**. Create the plugin, then click **Connect Orca**.

Orca reconnects automatically when it starts. You only need the **OpenAI API key** for this setup. Never paste a key into chat.

## 💡 Try it

> Which Orca workspaces have agents running right now?

> In my website project, ask Codex to investigate the failing tests. Don’t change any files.

> How did that task go? Summarize the failures and tell me what needs my attention.

If an agent needs approval, review the request in Orca. For automatic updates in ChatGPT Dots, ask to be notified before starting the task. Delivery depends on your client’s support for notifications.

### Message an existing chat

1. Use `session_list` in the intended workspace, even if `job_list` is empty. Only MCP jobs have a `jobId`. An external mention such as `@dev-…` cannot be converted into a job or session ID.
2. Confirm the exact `orcaSessionId` with `session_read`. If you only know a title or several chats match, ask for confirmation. A provider history ID is for terminal resume.
3. For a chat with `capabilities.reuse=true`, call `agent_start` with the same workspace, provider, `mode=chat`, `strategy=reuse`, `orcaSessionId`, prompt and a unique `idempotencyKey`. Omit model and effort. Older clients may use `sessionId` instead of `orcaSessionId`.
4. Track the returned job with `job_status`. For a running MCP job, use `agent_message` with a new key for each message. Retry with identical arguments and the original key. If delivery is uncertain, check Orca before sending again.

## 💻 Connect another MCP client

Choose **This computer** or a trusted local network address in the MCP panel. Use **Copy URL** for the server address and **Copy API key** for the client’s Bearer token. This is your **Orca API key**. Local network connections are unencrypted.

## 🛡️ Manage access

- **Read only** lets clients see conversations and terminal output. **Read and dispatch**, the default, also lets agents edit files. **All operations** allows terminal commands and workspace deletion.
- **Concurrent jobs per host** limits how many tasks run at once on each computer. Extra tasks wait in line.

### When a terminal outcome is unknown

If Orca reports a terminal agent as done without an outcome, or both agent and terminal inventories confirm a previously tracked session is gone, the plugin checks again after at least five seconds. An inactive terminal frees host capacity for other workspaces. Its job stays `unknown` and its workspace remains reserved. A missing status alone, an offline host or a partial listing cannot free capacity.

Check `job_status` for `inactiveTerminal` and `workspaceReserved`. Once you have verified in Orca that work has stopped, the original caller can use `job_release` with the returned `jobId`, exact `terminalId` and `confirmedStopped=true`. This can start queued jobs. It leaves the terminal open and the outcome unknown. A confirmed final outcome releases the reservation automatically.
- **Enable MCP server** turns all connections on or off. Turning it off pauses queued tasks and notifications. Orca remembers your settings.
