# MCP Bridge for Orca

Ask your agent to start a coding task in Orca, then come back later to check the results.

## Features

- **Choose where to work.** Pick a computer, project and workspace from Orca.
- **Choose your agent.** See which agents and models are available before starting a task.
- **Run tasks in parallel.** Work on different projects at once. Tasks in the same workspace wait their turn.
- **Pick up where you left off.** Search past conversations, read available transcripts and resume supported sessions.
- **Check progress from chat.** See what’s running, review results or stop a task.
- **Control access.** Start with read-only access or let agents make changes. Turn off new connections without stopping agents already at work.

![MCP Bridge for Orca](images/cover.jpg)

## Install

1. In Orca 1.4.309 or later, open **Plugins → Add plugin → From a Git URL**.
2. Paste `https://github.com/Nyrest/orca-mcp-plugin.git`. Review the permissions and enable the plugin.
3. Open a workspace and click **MCP** in the status bar. Keep Orca open while you use it.

## Connect ChatGPT

For a personal tunnel, leave **Allow VPN** and **Allow Internet** off. Everyone who can use the tunnel shares the permissions you choose in Orca.

1. In the MCP panel, turn on **ChatGPT Tunnel**.
2. Click **Get ID** to choose or create an [OpenAI tunnel](https://platform.openai.com/settings/organization/tunnels). Paste its ID into Orca.
3. Click **Get key** to create an [OpenAI API key](https://platform.openai.com/settings/organization/api-keys). Choose **Restricted** and allow **Read** and **Use** for **Tunnels**. Paste the key into **OpenAI API key** in Orca.
4. Click **Connect tunnel**. Once it says **Connected**, click **Copy ID**.
5. In [ChatGPT Plugins](https://chatgpt.com/plugins), choose **Add → Add custom MCP server**. Name it **Orca**, select **Tunnel**, paste the ID and choose **No authentication**. Create the plugin, then click **Connect Orca**.

Orca reconnects automatically when it starts. You only need the **OpenAI API key** for this setup. Never paste a key into chat.

## Try it

> Which Orca workspaces have agents running right now?

> In my website project, ask Codex to investigate the failing tests. Don’t change any files.

> How did that task go? Summarize the failures and tell me what needs my attention.

If an agent needs approval, review the request in Orca. For automatic updates in ChatGPT Dots, ask to be notified before starting the task. Delivery depends on your client’s support for notifications.

## Connect another MCP client

Choose **This computer** or a trusted local network address in the MCP panel. Use **Copy URL** for the server address and **Copy API key** for the client’s Bearer token. This is your **Orca API key**. Local network connections are unencrypted.

## Manage access

- **Read only** lets clients see conversations and terminal output. **Read and dispatch**, the default, also lets agents edit files. **All operations** allows terminal commands and workspace deletion.
- **Concurrent jobs per host** limits how many tasks run at once on each computer. Extra tasks wait in line.
- **Enable MCP server** turns all connections on or off. Turning it off pauses queued tasks and notifications. Orca remembers your settings.

If you can’t connect, check that Orca shows **Running** and the tunnel shows **Connected**. For a local check, open **Diagnostics → Run local self-test**.
