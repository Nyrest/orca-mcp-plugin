// src/panel.tsx
import {
  atom,
  read,
  set,
  env,
  plugin,
  Badge,
  Box,
  Button,
  Callout,
  Separator,
  Grid,
  Code,
  CodeView,
  Collapsible,
  Field,
  Select,
  Heading,
  IconButton,
  Input,
  Link,
  Row,
  Skeleton,
  Spinner,
  Stack,
  Switch,
  Text
} from "orca";

// src/i18n/locales/en.ts
var catalog = {
  panel: {
    title: "MCP Server for Orca",
    loading: "Loading MCP Server for Orca\u2026",
    loadFailed: "Could not reach the MCP Server for Orca worker",
    online: "Running",
    offline: "Stopped",
    unsaved: "Unsaved changes",
    keyActive: "Active",
    keyMissing: "Not set",
    refresh: "Refresh",
    refreshing: "Refreshing\u2026",
    test: "Run local self-test",
    testing: "Testing\u2026",
    retry: "Restart server",
    restarting: "Restarting\u2026",
    copied: "Copied",
    copying: "Copying\u2026",
    // Tunnel
    tunnelTitle: "ChatGPT Tunnel",
    tunnelDesc: "No public URL or VPN needed.",
    tunnelOff: "Off",
    tunnelDownloading: "Downloading runtime",
    tunnelStarting: "Starting",
    tunnelReady: "Connected",
    tunnelError: "Needs attention",
    openTunnels: "Get ID",
    tunnelId: "Tunnel ID",
    tunnelIdError: "Paste the complete ID from OpenAI Tunnels.",
    step2Body: "Choose Restricted with Tunnels Read and Use. Saved in Orca Secrets until forgotten.",
    openKeys: "Get key",
    runtimeKey: "OpenAI API key",
    runtimeKeyError: "Paste an OpenAI API key starting with sk-.",
    runtimeKeyAdmin: "Admin keys are not accepted. Use a standard project key.",
    runtimeKeyReuse: "Leave blank to retry with the key already in use.",
    step3Body: "Orca downloads and verifies the OpenAI runtime. All tunnel users share this access level.",
    connect: "Connect tunnel",
    connecting: "Connecting\u2026",
    retryTunnel: "Retry",
    downloadingBody: "Downloading and verifying the official OpenAI tunnel runtime\u2026",
    startingBody: "Starting the tunnel runtime\u2026",
    finishTitle: "Finish in ChatGPT",
    finish1: "Open Plugins and choose Add custom MCP server.",
    finish2: "Pick Tunnel as the connection and paste the same tunnel ID.",
    finish3: "Select No authentication. The tunnel authenticates to Orca.",
    finishNote: "Everyone who can use this tunnel shares access with the current Orca policy:",
    copyId: "Copy ID",
    disconnect: "Forget credentials",
    disconnecting: "Disconnecting\u2026",
    stopTitle: "Forget tunnel credentials?",
    stopBody: "ChatGPT loses access through this tunnel and Orca forgets the runtime key. You will need a key to connect again.",
    confirmStop: "Forget",
    // Other clients
    connectTitle: "MCP endpoint",
    noEndpoints: "No endpoint is reachable with the saved settings.",
    copyUrl: "Copy URL",
    kind: { local: "This computer", lan: "LAN", vpn: "VPN", internet: "Internet" },
    networkTitle: "Network",
    networkDesc: "Local and LAN access is always on.",
    port: "Port",
    portError: "Enter a whole number from 1024 to 65535.",
    vpn: "Allow VPN",
    internet: "Allow Internet",
    internetHelp: "For your own HTTPS reverse proxy. Not needed for the ChatGPT tunnel. This switch alone does not create a tunnel or DNS record.",
    origin: "Public HTTPS origin",
    originHelp: "For example https://orca.example.org, without /mcp.",
    originError: "Use https://host or https://host:port with no path, query or credentials.",
    originRequired: "Internet access needs a public HTTPS origin.",
    proxy: "Trusted proxy IP",
    proxyHelp: "Optional. Forwarded headers are honored only from this address. Leave blank for a proxy on this computer.",
    proxyError: "Enter a single IPv4 or IPv6 address.",
    accessTitle: "Permissions",
    policy: "Access policy",
    policyRead: "Read only",
    policyReadHelp: "List hosts, workspaces, sessions, jobs and events.",
    policyDispatch: "Read and dispatch",
    policyDispatchHelp: "Clients can change workspaces and run agents that edit files.",
    policyFull: "All operations",
    policyFullHelp: "Also terminal input, approval decisions and destructive actions.",
    parallelism: "Concurrent jobs per host",
    save: "Save changes",
    saving: "Saving\u2026",
    discard: "Discard",
    fixErrors: "Fix the highlighted fields to save.",
    staleTitle: "Settings changed elsewhere",
    staleBody: "The saved configuration changed after you started editing. Keep your edits to save them over it, or load the saved values.",
    keepMine: "Keep my edits",
    loadSaved: "Load saved values",
    cancel: "Cancel",
    keyTitle: "Orca API key",
    keyDesc: "Use this key as the Bearer token for the MCP endpoint above. Orca stores it in Secrets.",
    copyKey: "Copy API key",
    rotate: "Generate new key",
    revoke: "Revoke",
    replaceTitle: "Use your own key",
    replaceLabel: "Replacement key",
    replaceHelp: "Use 32 or more random bytes encoded as unpadded base64url.",
    replaceError: "Use 43\u2013128 letters, digits, hyphens or underscores.",
    replace: "Replace key",
    rotateTitle: "Generate a new API key?",
    rotateBody: "The current key stops working immediately and every OAuth grant made with it is revoked. Clients must be updated.",
    confirmRotate: "Generate new key",
    revokeTitle: "Revoke the API key?",
    revokeBody: "All clients lose access and every OAuth grant is revoked until you generate or set a new key.",
    confirmRevoke: "Revoke key",
    replaceConfirmTitle: "Replace the API key?",
    replaceConfirmBody: "The current key and every OAuth grant made with it stop working immediately.",
    confirmReplace: "Replace key",
    working: "Working\u2026",
    diagnostics: "Diagnostics",
    noDiagnostics: "No event deliveries yet.",
    ok: "Done",
    saved: "Settings saved",
    keyUpdated: "API key updated",
    err: {
      timeout: "The worker did not answer in time. Your edits are kept; try again.",
      unavailable: "The MCP Server for Orca worker is not running. Check that the plugin is enabled.",
      unknown_method: "This version of the worker does not support the control panel.",
      capability_denied: "Orca denied the request. Check the plugin permissions.",
      bad_reply: "The worker sent an unexpected reply.",
      generic: "The request failed."
    },
    authNone: "No authentication",
    keyRevoked: "Key revoked",
    enableServer: "Enable MCP server",
    pausedBody: "Connections, queued jobs and event delivery are paused. Running agents continue.",
    tunnelAutoConnect: "Auto-connects on startup and retries after a disconnect.",
    setUpTunnel: "Set up tunnel",
    tunnelSettings: "Tunnel settings",
    finish3OAuth: "Select OAuth and enter the Orca API key in a browser on this computer.",
    accessLimit: "Access limit",
    authMode: "ChatGPT authentication",
    authOAuth: "OAuth (experimental)",
    authOAuthHelp: "Authorize in a browser on this computer using the Orca API key.",
    authNoneHelp: "The tunnel authenticates to Orca. Users share the saved permissions.",
    oauthLocalOnly: "Browser authorization must happen on this computer.",
    needServerKey: "Start the server and generate an API key first.",
    setUpKey: "Set up key",
    queueHelp: "Extra jobs wait in line. Each workspace runs one job at a time.",
    openAiKeyElsewhere: "Enter OpenAI keys in ChatGPT Tunnel settings.",
    activeJobs: { one: "{n} active job", other: "{n} active jobs" },
    pendingApprovals: { one: "{n} pending approval", other: "{n} pending approvals" },
    selfTestOk: {
      one: "The local server is working. 1 tool is available with the current permissions.",
      other: "The local server is working. {n} tools are available with the current permissions."
    }
  },
  auth: {
    title: "Authorize MCP Server for Orca",
    heading: "Connect to MCP Server for Orca",
    returnTo: "Return to {client}",
    allowAccess: "Allow access for 30 days to {scopes} within Orca\u2019s configured hosts and projects.",
    keyLabel: "Orca API key",
    button: "Authorize connection"
  }
};
var en_default = catalog;

// src/i18n/locales/zh.ts
var catalog2 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "\u6B63\u5728\u52A0\u8F7D MCP Server for Orca\u2026",
    loadFailed: "\u65E0\u6CD5\u8FDE\u63A5 MCP Server for Orca \u540E\u53F0\u8FDB\u7A0B",
    online: "\u8FD0\u884C\u4E2D",
    offline: "\u5DF2\u505C\u6B62",
    unsaved: "\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539",
    keyActive: "\u5DF2\u542F\u7528",
    keyMissing: "\u672A\u8BBE\u7F6E",
    refresh: "\u5237\u65B0",
    refreshing: "\u6B63\u5728\u5237\u65B0\u2026",
    test: "\u672C\u673A\u670D\u52A1\u81EA\u68C0",
    testing: "\u6B63\u5728\u68C0\u6D4B\u2026",
    retry: "\u91CD\u542F\u670D\u52A1",
    restarting: "\u6B63\u5728\u91CD\u542F\u2026",
    copied: "\u5DF2\u590D\u5236",
    copying: "\u590D\u5236\u4E2D\u2026",
    tunnelTitle: "ChatGPT \u96A7\u9053",
    tunnelDesc: "\u65E0\u9700\u516C\u7F51\u5730\u5740\u6216 VPN\u3002",
    tunnelOff: "\u5DF2\u5173\u95ED",
    tunnelDownloading: "\u6B63\u5728\u4E0B\u8F7D\u8FD0\u884C\u65F6",
    tunnelStarting: "\u6B63\u5728\u542F\u52A8",
    tunnelReady: "\u5DF2\u8FDE\u63A5",
    tunnelError: "\u9700\u8981\u5904\u7406",
    openTunnels: "\u83B7\u53D6 ID",
    tunnelId: "\u96A7\u9053 ID",
    tunnelIdError: "\u8BF7\u7C98\u8D34 OpenAI \u63D0\u4F9B\u7684\u5B8C\u6574\u96A7\u9053 ID\u3002",
    step2Body: "\u9009\u62E9 Restricted\uFF0C\u6388\u4E88 Tunnels \u7684 Read \u548C Use \u6743\u9650\u3002\u5BC6\u94A5\u4FDD\u5B58\u5728 Orca \u5BC6\u94A5\u5E93\u4E2D\u3002",
    openKeys: "\u83B7\u53D6\u5BC6\u94A5",
    runtimeKey: "OpenAI API \u5BC6\u94A5",
    runtimeKeyError: "\u8BF7\u7C98\u8D34\u4EE5 sk- \u5F00\u5934\u7684 OpenAI API \u5BC6\u94A5\u3002",
    runtimeKeyAdmin: "\u4E0D\u63A5\u53D7\u7BA1\u7406\u5458\u5BC6\u94A5\uFF0C\u8BF7\u4F7F\u7528\u666E\u901A\u9879\u76EE\u5BC6\u94A5\u3002",
    runtimeKeyReuse: "\u7559\u7A7A\u5219\u4F7F\u7528\u5F53\u524D\u5BC6\u94A5\u91CD\u8BD5\u3002",
    step3Body: "\u81EA\u52A8\u4E0B\u8F7D\u5E76\u6821\u9A8C\u5B98\u65B9\u8FD0\u884C\u7A0B\u5E8F\u3002\u6240\u6709\u96A7\u9053\u7528\u6237\u5171\u4EAB\u5DF2\u4FDD\u5B58\u7684\u8BBF\u95EE\u6743\u9650\u3002",
    connect: "\u8FDE\u63A5\u96A7\u9053",
    connecting: "\u6B63\u5728\u8FDE\u63A5\u2026",
    retryTunnel: "\u91CD\u8BD5",
    downloadingBody: "\u6B63\u5728\u4E0B\u8F7D\u5E76\u6821\u9A8C\u5B98\u65B9 OpenAI \u96A7\u9053\u8FD0\u884C\u65F6\u2026",
    startingBody: "\u6B63\u5728\u542F\u52A8\u96A7\u9053\u8FD0\u884C\u65F6\u2026",
    finishTitle: "\u5728 ChatGPT \u4E2D\u5B8C\u6210\u8BBE\u7F6E",
    finish1: "\u6253\u5F00\u201C\u63D2\u4EF6\u201D\uFF0C\u9009\u62E9\u201C\u6DFB\u52A0\u81EA\u5B9A\u4E49 MCP \u670D\u52A1\u5668\u201D\u3002",
    finish2: "\u8FDE\u63A5\u65B9\u5F0F\u9009\u62E9\u201C\u96A7\u9053\u201D\uFF0C\u7C98\u8D34\u540C\u4E00\u4E2A\u96A7\u9053 ID\u3002",
    finish3: "\u8BA4\u8BC1\u65B9\u5F0F\u9009\u62E9\u201C\u65E0\u9700\u8BA4\u8BC1\u201D\u3002",
    finishNote: "\u6240\u6709\u80FD\u4F7F\u7528\u6B64\u96A7\u9053\u7684\u4EBA\u5171\u4EAB\u8BBF\u95EE\u6743\u9650\uFF0C\u6309\u5F53\u524D Orca \u7B56\u7565\uFF1A",
    copyId: "\u590D\u5236 ID",
    disconnect: "\u5FD8\u8BB0\u51ED\u636E",
    disconnecting: "\u6B63\u5728\u65AD\u5F00\u2026",
    stopTitle: "\u5FD8\u8BB0\u96A7\u9053\u51ED\u636E\uFF1F",
    stopBody: "ChatGPT \u5C06\u65E0\u6CD5\u518D\u901A\u8FC7\u6B64\u96A7\u9053\u8BBF\u95EE\uFF0COrca \u4E5F\u4F1A\u5FD8\u8BB0\u8FD0\u884C\u65F6\u5BC6\u94A5\u3002\u91CD\u65B0\u8FDE\u63A5\u65F6\u9700\u8981\u518D\u6B21\u63D0\u4F9B\u5BC6\u94A5\u3002",
    confirmStop: "\u786E\u8BA4\u5FD8\u8BB0",
    connectTitle: "MCP \u670D\u52A1\u5730\u5740",
    noEndpoints: "\u6309\u5DF2\u4FDD\u5B58\u7684\u8BBE\u7F6E\uFF0C\u6CA1\u6709\u53EF\u8BBF\u95EE\u7684\u5730\u5740\u3002",
    copyUrl: "\u590D\u5236\u5730\u5740",
    kind: { local: "\u672C\u673A", lan: "\u5C40\u57DF\u7F51", vpn: "VPN", internet: "\u4E92\u8054\u7F51" },
    networkTitle: "\u7F51\u7EDC",
    networkDesc: "\u59CB\u7EC8\u5141\u8BB8\u672C\u673A\u56DE\u73AF\u548C\u76F4\u8FDE\u5C40\u57DF\u7F51\u3002",
    port: "\u7AEF\u53E3",
    portError: "\u8BF7\u8F93\u5165 1024 \u5230 65535 \u4E4B\u95F4\u7684\u6574\u6570\u3002",
    vpn: "\u5141\u8BB8 VPN",
    internet: "\u5141\u8BB8\u4E92\u8054\u7F51",
    internetHelp: "\u7528\u4E8E\u4F60\u81EA\u5DF1\u7684 HTTPS \u53CD\u5411\u4EE3\u7406\uFF0CChatGPT \u96A7\u9053\u4E0D\u9700\u8981\u3002\u4EC5\u6253\u5F00\u6B64\u5F00\u5173\u4E0D\u4F1A\u521B\u5EFA\u96A7\u9053\u6216 DNS \u8BB0\u5F55\u3002",
    origin: "\u516C\u7F51 HTTPS \u5730\u5740",
    originHelp: "\u4F8B\u5982 https://orca.example.org\uFF0C\u4E0D\u542B /mcp\u3002",
    originError: "\u8BF7\u4F7F\u7528 https://\u4E3B\u673A \u6216 https://\u4E3B\u673A:\u7AEF\u53E3\uFF0C\u4E0D\u542B\u8DEF\u5F84\u3001\u67E5\u8BE2\u53C2\u6570\u6216\u51ED\u636E\u3002",
    originRequired: "\u4E92\u8054\u7F51\u8BBF\u95EE\u9700\u8981\u516C\u7F51 HTTPS \u5730\u5740\u3002",
    proxy: "\u53D7\u4FE1\u4EFB\u7684\u4EE3\u7406 IP",
    proxyHelp: "\u53EF\u9009\u3002\u4EC5\u4FE1\u4EFB\u6765\u81EA\u6B64\u5730\u5740\u7684\u8F6C\u53D1\u5934\u3002\u4EE3\u7406\u5728\u672C\u673A\u65F6\u8BF7\u7559\u7A7A\u3002",
    proxyError: "\u8BF7\u8F93\u5165\u4E00\u4E2A IPv4 \u6216 IPv6 \u5730\u5740\u3002",
    accessTitle: "\u8BBF\u95EE\u6743\u9650",
    policy: "\u8BBF\u95EE\u7B56\u7565",
    policyRead: "\u53EA\u8BFB",
    policyReadHelp: "\u67E5\u770B\u4E3B\u673A\u3001\u5DE5\u4F5C\u533A\u3001\u4F1A\u8BDD\u3001\u4EFB\u52A1\u548C\u4E8B\u4EF6\u3002",
    policyDispatch: "\u8BFB\u53D6\u4E0E\u6D3E\u53D1",
    policyDispatchHelp: "\u5141\u8BB8\u5BA2\u6237\u7AEF\u66F4\u6539\u5DE5\u4F5C\u533A\uFF0C\u8FD0\u884C\u53EF\u7F16\u8F91\u6587\u4EF6\u7684\u667A\u80FD\u4F53\u3002",
    policyFull: "\u5168\u90E8\u64CD\u4F5C",
    policyFullHelp: "\u8FD8\u53EF\u5199\u5165\u7EC8\u7AEF\u3001\u5904\u7406\u5BA1\u6279\u548C\u6267\u884C\u5220\u9664\u7B49\u7834\u574F\u6027\u64CD\u4F5C\u3002",
    parallelism: "\u6BCF\u53F0\u4E3B\u673A\u7684\u5E76\u53D1\u4EFB\u52A1\u4E0A\u9650",
    save: "\u4FDD\u5B58\u66F4\u6539",
    saving: "\u6B63\u5728\u4FDD\u5B58\u2026",
    discard: "\u653E\u5F03",
    fixErrors: "\u8BF7\u5148\u4FEE\u6B63\u6807\u51FA\u7684\u5B57\u6BB5\u3002",
    staleTitle: "\u8BBE\u7F6E\u5DF2\u5728\u522B\u5904\u66F4\u6539",
    staleBody: "\u4F60\u5F00\u59CB\u7F16\u8F91\u540E\uFF0C\u5DF2\u4FDD\u5B58\u7684\u914D\u7F6E\u53D1\u751F\u4E86\u53D8\u5316\u3002\u53EF\u4EE5\u4FDD\u7559\u4F60\u7684\u7F16\u8F91\u5E76\u8986\u76D6\u4FDD\u5B58\uFF0C\u6216\u8F7D\u5165\u5DF2\u4FDD\u5B58\u7684\u503C\u3002",
    keepMine: "\u4FDD\u7559\u6211\u7684\u7F16\u8F91",
    loadSaved: "\u8F7D\u5165\u5DF2\u4FDD\u5B58\u7684\u503C",
    cancel: "\u53D6\u6D88",
    keyTitle: "Orca API \u5BC6\u94A5",
    keyDesc: "\u76F4\u8FDE\u4E0A\u65B9 MCP \u5730\u5740\u65F6\uFF0C\u7528\u6B64\u5BC6\u94A5\u4F5C\u4E3A Bearer \u4EE4\u724C\u3002\u5BC6\u94A5\u4FDD\u5B58\u5728 Orca \u5BC6\u94A5\u5E93\u4E2D\u3002",
    copyKey: "\u590D\u5236\u5BC6\u94A5",
    rotate: "\u751F\u6210\u65B0\u5BC6\u94A5",
    revoke: "\u540A\u9500",
    replaceTitle: "\u4F7F\u7528\u81EA\u5DF1\u7684\u5BC6\u94A5",
    replaceLabel: "\u65B0\u5BC6\u94A5",
    replaceHelp: "\u4F7F\u7528\u81F3\u5C11 32 \u5B57\u8282\u7684\u968F\u673A\u503C\uFF0C\u7F16\u7801\u4E3A\u4E0D\u5E26\u586B\u5145\u7684 base64url\u3002",
    replaceError: "\u8BF7\u8F93\u5165 43\u2013128 \u4F4D\u82F1\u6587\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u8FDE\u5B57\u7B26\u6216\u4E0B\u5212\u7EBF\u3002",
    replace: "\u66FF\u6362\u5BC6\u94A5",
    rotateTitle: "\u751F\u6210\u65B0\u7684 API \u5BC6\u94A5\uFF1F",
    rotateBody: "\u5F53\u524D\u5BC6\u94A5\u4F1A\u7ACB\u5373\u5931\u6548\uFF0C\u57FA\u4E8E\u5B83\u7684\u6240\u6709 OAuth \u6388\u6743\u4E5F\u4F1A\u88AB\u540A\u9500\u3002\u5BA2\u6237\u7AEF\u9700\u8981\u66F4\u65B0\u3002",
    confirmRotate: "\u751F\u6210\u65B0\u5BC6\u94A5",
    revokeTitle: "\u540A\u9500 API \u5BC6\u94A5\uFF1F",
    revokeBody: "\u5728\u4F60\u751F\u6210\u6216\u8BBE\u7F6E\u65B0\u5BC6\u94A5\u4E4B\u524D\uFF0C\u6240\u6709\u5BA2\u6237\u7AEF\u90FD\u5C06\u5931\u53BB\u8BBF\u95EE\u6743\u9650\uFF0C\u6240\u6709 OAuth \u6388\u6743\u4E5F\u4F1A\u88AB\u540A\u9500\u3002",
    confirmRevoke: "\u540A\u9500\u5BC6\u94A5",
    replaceConfirmTitle: "\u66FF\u6362 API \u5BC6\u94A5\uFF1F",
    replaceConfirmBody: "\u5F53\u524D\u5BC6\u94A5\u53CA\u57FA\u4E8E\u5B83\u7684\u6240\u6709 OAuth \u6388\u6743\u4F1A\u7ACB\u5373\u5931\u6548\u3002",
    confirmReplace: "\u66FF\u6362\u5BC6\u94A5",
    working: "\u6B63\u5728\u5904\u7406\u2026",
    diagnostics: "\u8BCA\u65AD\u4FE1\u606F",
    noDiagnostics: "\u6682\u65E0\u4E8B\u4EF6\u6295\u9012\u8BB0\u5F55\u3002",
    ok: "\u5B8C\u6210",
    saved: "\u8BBE\u7F6E\u5DF2\u4FDD\u5B58",
    keyUpdated: "API \u5BC6\u94A5\u5DF2\u66F4\u65B0",
    err: {
      timeout: "\u540E\u53F0\u8FDB\u7A0B\u672A\u53CA\u65F6\u54CD\u5E94\u3002\u4F60\u7684\u7F16\u8F91\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u91CD\u8BD5\u3002",
      unavailable: "MCP Server for Orca \u540E\u53F0\u8FDB\u7A0B\u672A\u8FD0\u884C\u3002\u8BF7\u786E\u8BA4\u63D2\u4EF6\u5DF2\u542F\u7528\u3002",
      unknown_method: "\u5F53\u524D\u540E\u53F0\u8FDB\u7A0B\u7248\u672C\u4E0D\u652F\u6301\u6B64\u63A7\u5236\u9762\u677F\u3002",
      capability_denied: "Orca \u62D2\u7EDD\u4E86\u8BE5\u8BF7\u6C42\u3002\u8BF7\u68C0\u67E5\u63D2\u4EF6\u6743\u9650\u3002",
      bad_reply: "\u540E\u53F0\u8FDB\u7A0B\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u54CD\u5E94\u3002",
      generic: "\u8BF7\u6C42\u5931\u8D25\u3002"
    },
    authNone: "\u65E0\u9700\u8BA4\u8BC1",
    keyRevoked: "\u5BC6\u94A5\u5DF2\u540A\u9500",
    enableServer: "\u542F\u7528 MCP \u670D\u52A1",
    pausedBody: "\u5DF2\u6682\u505C\u8FDE\u63A5\u3001\u4EFB\u52A1\u6D3E\u53D1\u548C\u4E8B\u4EF6\u63A8\u9001\u3002\u6B63\u5728\u8FD0\u884C\u7684\u667A\u80FD\u4F53\u4E0D\u53D7\u5F71\u54CD\u3002",
    tunnelAutoConnect: "\u63D2\u4EF6\u52A0\u8F7D\u65F6\u81EA\u52A8\u8FDE\u63A5\uFF0C\u65AD\u7EBF\u540E\u81EA\u52A8\u91CD\u8BD5\u3002",
    setUpTunnel: "\u914D\u7F6E\u96A7\u9053",
    tunnelSettings: "\u96A7\u9053\u8BBE\u7F6E",
    finish3OAuth: "\u9009\u62E9 OAuth\uFF0C\u5728\u672C\u673A\u6D4F\u89C8\u5668\u8F93\u5165 Orca API \u5BC6\u94A5\u3002",
    accessLimit: "\u6743\u9650\u4E0A\u9650",
    authMode: "ChatGPT \u8BA4\u8BC1\u65B9\u5F0F",
    authOAuth: "OAuth\uFF08\u5B9E\u9A8C\u6027\uFF09",
    authOAuthHelp: "\u8BF7\u5728\u8FD0\u884C Orca \u7684\u7535\u8111\u4E0A\u6253\u5F00\u6388\u6743\u9875\uFF0C\u8F93\u5165 Orca API \u5BC6\u94A5\u3002",
    authNoneHelp: "\u96A7\u9053\u81EA\u52A8\u8BA4\u8BC1\u3002\u6240\u6709\u4F7F\u7528\u8005\u5171\u4EAB\u5F53\u524D\u6743\u9650\u3002",
    oauthLocalOnly: "\u9700\u8981\u5728\u672C\u673A\u6D4F\u89C8\u5668\u5B8C\u6210\u6388\u6743\u3002",
    needServerKey: "\u8BF7\u5148\u542F\u52A8\u670D\u52A1\u5E76\u751F\u6210 API \u5BC6\u94A5\u3002",
    setUpKey: "\u8BBE\u7F6E\u5BC6\u94A5",
    queueHelp: "\u8D85\u51FA\u4E0A\u9650\u7684\u4EFB\u52A1\u4F1A\u6392\u961F\u3002\u540C\u4E00\u5DE5\u4F5C\u533A\u4E00\u6B21\u53EA\u8FD0\u884C\u4E00\u4E2A\u4EFB\u52A1\u3002",
    openAiKeyElsewhere: "OpenAI \u5BC6\u94A5\u8BF7\u586B\u5728 ChatGPT \u96A7\u9053\u8BBE\u7F6E\u4E2D\u3002",
    activeJobs: { other: "{n} \u4E2A\u8FD0\u884C\u4E2D\u7684\u4EFB\u52A1" },
    pendingApprovals: { other: "{n} \u4E2A\u5F85\u5BA1\u6279" },
    selfTestOk: { other: "\u672C\u673A\u670D\u52A1\u6B63\u5E38\uFF0C\u5F53\u524D\u6743\u9650\u4E0B\u53EF\u7528 {n} \u4E2A\u5DE5\u5177\u3002" }
  },
  auth: {
    title: "\u6388\u6743 MCP Server for Orca",
    heading: "\u8FDE\u63A5\u5230 MCP Server for Orca",
    returnTo: "\u8FD4\u56DE {client}",
    allowAccess: "\u5141\u8BB8\u5728 30 \u5929\u5185\u5BF9 Orca \u4E2D\u914D\u7F6E\u7684\u4E3B\u673A\u548C\u9879\u76EE\u4F7F\u7528\u4EE5\u4E0B\u6743\u9650\uFF1A{scopes}\u3002",
    keyLabel: "Orca API \u5BC6\u94A5",
    button: "\u6388\u6743\u8FDE\u63A5"
  }
};
var zh_default = catalog2;

// src/i18n/locales/zh-Hant.ts
var catalog3 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "\u6B63\u5728\u8F09\u5165 MCP Server for Orca\u2026",
    loadFailed: "\u7121\u6CD5\u9023\u7DDA\u81F3 MCP Server for Orca \u80CC\u666F\u7A0B\u5E8F",
    online: "\u57F7\u884C\u4E2D",
    offline: "\u5DF2\u505C\u6B62",
    unsaved: "\u672A\u5132\u5B58\u7684\u8B8A\u66F4",
    keyActive: "\u5DF2\u555F\u7528",
    keyMissing: "\u672A\u8A2D\u5B9A",
    refresh: "\u91CD\u65B0\u6574\u7406",
    refreshing: "\u91CD\u65B0\u6574\u7406\u4E2D\u2026",
    test: "\u57F7\u884C\u672C\u6A5F\u81EA\u6211\u6E2C\u8A66",
    testing: "\u6E2C\u8A66\u4E2D\u2026",
    retry: "\u91CD\u65B0\u555F\u52D5\u4F3A\u670D\u5668",
    restarting: "\u91CD\u65B0\u555F\u52D5\u4E2D\u2026",
    copied: "\u5DF2\u8907\u88FD",
    copying: "\u8907\u88FD\u4E2D\u2026",
    // Tunnel
    tunnelTitle: "ChatGPT \u96A7\u9053",
    tunnelDesc: "\u4E0D\u9700\u8981\u516C\u958B URL \u6216 VPN\u3002",
    tunnelOff: "\u95DC\u9589",
    tunnelDownloading: "\u6B63\u5728\u4E0B\u8F09\u57F7\u884C\u968E\u6BB5",
    tunnelStarting: "\u6B63\u5728\u555F\u52D5",
    tunnelReady: "\u5DF2\u9023\u7DDA",
    tunnelError: "\u9700\u8981\u8655\u7406",
    openTunnels: "\u53D6\u5F97 ID",
    tunnelId: "\u96A7\u9053 ID",
    tunnelIdError: "\u8ACB\u8CBC\u4E0A OpenAI Tunnels \u63D0\u4F9B\u7684\u5B8C\u6574 ID\u3002",
    step2Body: "\u9078\u64C7\u300CRestricted\u300D\uFF0C\u4E26\u6388\u4E88\u300CTunnels\u300D\u7684\u300CRead\u300D\u548C\u300CUse\u300D\u6B0A\u9650\u3002\u91D1\u9470\u6703\u5132\u5B58\u5728 Orca \u6A5F\u5BC6\u4E2D\uFF0C\u76F4\u5230\u5FD8\u8A18\u6191\u8B49\u70BA\u6B62\u3002",
    openKeys: "\u53D6\u5F97\u91D1\u9470",
    runtimeKey: "OpenAI API \u91D1\u9470",
    runtimeKeyError: "\u8ACB\u8CBC\u4E0A\u4EE5 sk- \u958B\u982D\u7684 OpenAI API \u91D1\u9470\u3002",
    runtimeKeyAdmin: "\u4E0D\u63A5\u53D7\u7BA1\u7406\u54E1\u91D1\u9470\uFF0C\u8ACB\u4F7F\u7528\u6A19\u6E96\u5C08\u6848\u91D1\u9470\u3002",
    runtimeKeyReuse: "\u7559\u7A7A\u5373\u53EF\u4F7F\u7528\u73FE\u6709\u91D1\u9470\u91CD\u8A66\u3002",
    step3Body: "Orca \u6703\u4E0B\u8F09\u4E26\u9A57\u8B49 OpenAI \u57F7\u884C\u968E\u6BB5\u3002\u6240\u6709\u96A7\u9053\u4F7F\u7528\u8005\u5171\u7528\u6B64\u5B58\u53D6\u6B0A\u9650\u7B49\u7D1A\u3002",
    connect: "\u9023\u7DDA\u81F3\u96A7\u9053",
    connecting: "\u9023\u7DDA\u4E2D\u2026",
    retryTunnel: "\u91CD\u8A66",
    downloadingBody: "\u6B63\u5728\u4E0B\u8F09\u4E26\u9A57\u8B49\u5B98\u65B9 OpenAI \u96A7\u9053\u57F7\u884C\u968E\u6BB5\u2026",
    startingBody: "\u6B63\u5728\u555F\u52D5\u96A7\u9053\u57F7\u884C\u968E\u6BB5\u2026",
    finishTitle: "\u5728 ChatGPT \u4E2D\u5B8C\u6210\u8A2D\u5B9A",
    finish1: "\u958B\u555F\u300CPlugins\u300D\uFF0C\u9078\u64C7\u300CAdd custom MCP server\u300D\u3002",
    finish2: "\u9023\u7DDA\u65B9\u5F0F\u9078\u64C7\u300CTunnel\u300D\uFF0C\u4E26\u8CBC\u4E0A\u76F8\u540C\u7684\u96A7\u9053 ID\u3002",
    finish3: "\u9078\u64C7\u300CNo authentication\u300D\u3002\u96A7\u9053\u6703\u81EA\u52D5\u5411 Orca \u9032\u884C\u9A57\u8B49\u3002",
    finishNote: "\u6240\u6709\u80FD\u4F7F\u7528\u6B64\u96A7\u9053\u7684\u4EBA\u90FD\u6703\u4F9D\u76EE\u524D\u7684 Orca \u539F\u5247\u5171\u7528\u5B58\u53D6\u6B0A\u9650\uFF1A",
    copyId: "\u8907\u88FD ID",
    disconnect: "\u5FD8\u8A18\u6191\u8B49",
    disconnecting: "\u4E2D\u65B7\u9023\u7DDA\u4E2D\u2026",
    stopTitle: "\u5FD8\u8A18\u96A7\u9053\u6191\u8B49\uFF1F",
    stopBody: "ChatGPT \u5C07\u7121\u6CD5\u518D\u900F\u904E\u6B64\u96A7\u9053\u5B58\u53D6\uFF0COrca \u4E5F\u6703\u5FD8\u8A18\u57F7\u884C\u968E\u6BB5\u91D1\u9470\u3002\u91CD\u65B0\u9023\u7DDA\u6642\u9700\u8981\u518D\u6B21\u63D0\u4F9B\u91D1\u9470\u3002",
    confirmStop: "\u5FD8\u8A18",
    // Other clients
    connectTitle: "MCP \u7AEF\u9EDE",
    noEndpoints: "\u4F9D\u64DA\u5DF2\u5132\u5B58\u7684\u8A2D\u5B9A\uFF0C\u6C92\u6709\u53EF\u9023\u7DDA\u7684\u7AEF\u9EDE\u3002",
    copyUrl: "\u8907\u88FD URL",
    kind: { local: "\u9019\u90E8\u96FB\u8166", lan: "\u5340\u57DF\u7DB2\u8DEF", vpn: "VPN", internet: "\u7DB2\u969B\u7DB2\u8DEF" },
    networkTitle: "\u7DB2\u8DEF",
    networkDesc: "\u672C\u6A5F\u548C\u5340\u57DF\u7DB2\u8DEF\u5B58\u53D6\u4E00\u5F8B\u958B\u555F\u3002",
    port: "\u9023\u63A5\u57E0",
    portError: "\u8ACB\u8F38\u5165 1024 \u5230 65535 \u4E4B\u9593\u7684\u6574\u6578\u3002",
    vpn: "\u5141\u8A31 VPN",
    internet: "\u5141\u8A31\u7DB2\u969B\u7DB2\u8DEF",
    internetHelp: "\u4F9B\u60A8\u81EA\u5EFA\u7684 HTTPS \u53CD\u5411\u4EE3\u7406\u4F7F\u7528\uFF0CChatGPT \u96A7\u9053\u4E0D\u9700\u8981\u6B64\u9078\u9805\u3002\u50C5\u958B\u555F\u6B64\u958B\u95DC\u4E0D\u6703\u5EFA\u7ACB\u96A7\u9053\u6216 DNS \u8A18\u9304\u3002",
    origin: "\u516C\u958B HTTPS \u4F86\u6E90",
    originHelp: "\u4F8B\u5982 https://orca.example.org\uFF0C\u4E0D\u542B /mcp\u3002",
    originError: "\u8ACB\u4F7F\u7528 https://host \u6216 https://host:port\uFF0C\u4E0D\u53EF\u5305\u542B\u8DEF\u5F91\u3001\u67E5\u8A62\u53C3\u6578\u6216\u6191\u8B49\u3002",
    originRequired: "\u7DB2\u969B\u7DB2\u8DEF\u5B58\u53D6\u9700\u8981\u516C\u958B HTTPS \u4F86\u6E90\u3002",
    proxy: "\u53D7\u4FE1\u4EFB\u7684\u4EE3\u7406 IP",
    proxyHelp: "\u9078\u586B\u3002\u50C5\u63A5\u53D7\u4F86\u81EA\u6B64\u4F4D\u5740\u7684\u8F49\u9001\u6A19\u982D\u3002\u5982\u679C\u4EE3\u7406\u4F4D\u65BC\u9019\u90E8\u96FB\u8166\u4E0A\uFF0C\u8ACB\u7559\u7A7A\u3002",
    proxyError: "\u8ACB\u8F38\u5165\u55AE\u4E00 IPv4 \u6216 IPv6 \u4F4D\u5740\u3002",
    accessTitle: "\u6B0A\u9650",
    policy: "\u5B58\u53D6\u539F\u5247",
    policyRead: "\u552F\u8B80",
    policyReadHelp: "\u5217\u51FA\u4E3B\u6A5F\u3001\u5DE5\u4F5C\u5340\u3001\u5DE5\u4F5C\u968E\u6BB5\u3001\u4EFB\u52D9\u548C\u4E8B\u4EF6\u3002",
    policyDispatch: "\u8B80\u53D6\u8207\u6D3E\u767C",
    policyDispatchHelp: "\u7528\u6236\u7AEF\u53EF\u8B8A\u66F4\u5DE5\u4F5C\u5340\u4E26\u57F7\u884C\u53EF\u7DE8\u8F2F\u6A94\u6848\u7684\u4EE3\u7406\u7A0B\u5F0F\u3002",
    policyFull: "\u6240\u6709\u64CD\u4F5C",
    policyFullHelp: "\u4EA6\u5305\u542B\u7D42\u7AEF\u6A5F\u8F38\u5165\u3001\u6838\u51C6\u6C7A\u5B9A\u53CA\u7834\u58DE\u6027\u64CD\u4F5C\u3002",
    parallelism: "\u6BCF\u90E8\u4E3B\u6A5F\u7684\u4E26\u884C\u4EFB\u52D9\u6578",
    save: "\u5132\u5B58\u8B8A\u66F4",
    saving: "\u5132\u5B58\u4E2D\u2026",
    discard: "\u6368\u68C4",
    fixErrors: "\u8ACB\u5148\u4FEE\u6B63\u6A19\u793A\u7684\u6B04\u4F4D\u518D\u5132\u5B58\u3002",
    staleTitle: "\u8A2D\u5B9A\u5DF2\u5728\u5225\u8655\u8B8A\u66F4",
    staleBody: "\u5728\u60A8\u958B\u59CB\u7DE8\u8F2F\u5F8C\uFF0C\u5DF2\u5132\u5B58\u7684\u8A2D\u5B9A\u5DF2\u8B8A\u66F4\u3002\u60A8\u53EF\u4EE5\u4FDD\u7559\u76EE\u524D\u7684\u7DE8\u8F2F\u4E26\u8986\u5BEB\u5132\u5B58\uFF0C\u6216\u8F09\u5165\u5DF2\u5132\u5B58\u7684\u503C\u3002",
    keepMine: "\u4FDD\u7559\u6211\u7684\u7DE8\u8F2F",
    loadSaved: "\u8F09\u5165\u5DF2\u5132\u5B58\u7684\u503C",
    cancel: "\u53D6\u6D88",
    keyTitle: "Orca API \u91D1\u9470",
    keyDesc: "\u5C07\u6B64\u91D1\u9470\u4F5C\u70BA\u4E0A\u65B9 MCP \u7AEF\u9EDE\u7684 Bearer \u6B0A\u6756\u4F7F\u7528\u3002Orca \u6703\u5C07\u5176\u5132\u5B58\u5728\u6A5F\u5BC6\u4E2D\u3002",
    copyKey: "\u8907\u88FD API \u91D1\u9470",
    rotate: "\u7522\u751F\u65B0\u91D1\u9470",
    revoke: "\u64A4\u92B7",
    replaceTitle: "\u4F7F\u7528\u81EA\u5DF1\u7684\u91D1\u9470",
    replaceLabel: "\u66FF\u63DB\u7528\u91D1\u9470",
    replaceHelp: "\u8ACB\u4F7F\u7528\u81F3\u5C11 32 \u4F4D\u5143\u7D44\u7684\u96A8\u6A5F\u8CC7\u6599\uFF0C\u4E26\u4EE5\u7121\u586B\u5145\u7684 base64url \u7DE8\u78BC\u3002",
    replaceError: "\u8ACB\u4F7F\u7528 43\u2013128 \u500B\u82F1\u6587\u5B57\u6BCD\u3001\u6578\u5B57\u3001\u9023\u5B57\u865F\u6216\u5E95\u7DDA\u3002",
    replace: "\u66FF\u63DB\u91D1\u9470",
    rotateTitle: "\u7522\u751F\u65B0\u7684 API \u91D1\u9470\uFF1F",
    rotateBody: "\u76EE\u524D\u7684\u91D1\u9470\u6703\u7ACB\u5373\u5931\u6548\uFF0C\u4F7F\u7528\u8A72\u91D1\u9470\u5EFA\u7ACB\u7684\u6240\u6709 OAuth \u6388\u6B0A\u4E5F\u6703\u4E00\u4F75\u64A4\u92B7\u3002\u7528\u6236\u7AEF\u5FC5\u9808\u66F4\u65B0\u91D1\u9470\u3002",
    confirmRotate: "\u7522\u751F\u65B0\u91D1\u9470",
    revokeTitle: "\u64A4\u92B7 API \u91D1\u9470\uFF1F",
    revokeBody: "\u5728\u60A8\u7522\u751F\u6216\u8A2D\u5B9A\u65B0\u91D1\u9470\u524D\uFF0C\u6240\u6709\u7528\u6236\u7AEF\u90FD\u5C07\u5931\u53BB\u5B58\u53D6\u6B0A\u9650\uFF0C\u6240\u6709 OAuth \u6388\u6B0A\u4E5F\u6703\u88AB\u64A4\u92B7\u3002",
    confirmRevoke: "\u64A4\u92B7\u91D1\u9470",
    replaceConfirmTitle: "\u66FF\u63DB API \u91D1\u9470\uFF1F",
    replaceConfirmBody: "\u76EE\u524D\u7684\u91D1\u9470\u53CA\u4F7F\u7528\u8A72\u91D1\u9470\u5EFA\u7ACB\u7684\u6240\u6709 OAuth \u6388\u6B0A\u6703\u7ACB\u5373\u5931\u6548\u3002",
    confirmReplace: "\u66FF\u63DB\u91D1\u9470",
    working: "\u8655\u7406\u4E2D\u2026",
    diagnostics: "\u8A3A\u65B7",
    noDiagnostics: "\u5C1A\u7121\u4E8B\u4EF6\u50B3\u905E\u8A18\u9304\u3002",
    ok: "\u5B8C\u6210",
    saved: "\u8A2D\u5B9A\u5DF2\u5132\u5B58",
    keyUpdated: "API \u91D1\u9470\u5DF2\u66F4\u65B0",
    err: {
      timeout: "\u80CC\u666F\u7A0B\u5E8F\u672A\u53CA\u6642\u56DE\u61C9\u3002\u60A8\u7684\u7DE8\u8F2F\u5DF2\u4FDD\u7559\uFF0C\u8ACB\u518D\u8A66\u4E00\u6B21\u3002",
      unavailable: "MCP Server for Orca \u80CC\u666F\u7A0B\u5E8F\u672A\u57F7\u884C\u3002\u8ACB\u78BA\u8A8D\u5916\u639B\u5DF2\u555F\u7528\u3002",
      unknown_method: "\u6B64\u7248\u672C\u7684\u80CC\u666F\u7A0B\u5E8F\u4E0D\u652F\u63F4\u63A7\u5236\u9762\u677F\u3002",
      capability_denied: "Orca \u62D2\u7D55\u4E86\u6B64\u8981\u6C42\u3002\u8ACB\u6AA2\u67E5\u5916\u639B\u6B0A\u9650\u3002",
      bad_reply: "\u80CC\u666F\u7A0B\u5E8F\u50B3\u56DE\u4E86\u975E\u9810\u671F\u7684\u56DE\u61C9\u3002",
      generic: "\u8981\u6C42\u5931\u6557\u3002"
    },
    authNone: "\u7121\u9700\u9A57\u8B49",
    keyRevoked: "\u91D1\u9470\u5DF2\u64A4\u92B7",
    enableServer: "\u555F\u7528 MCP \u4F3A\u670D\u5668",
    pausedBody: "\u9023\u7DDA\u3001\u6392\u968A\u4EFB\u52D9\u548C\u4E8B\u4EF6\u50B3\u905E\u5DF2\u66AB\u505C\u3002\u57F7\u884C\u4E2D\u7684\u4EE3\u7406\u7A0B\u5F0F\u6703\u7E7C\u7E8C\u904B\u4F5C\u3002",
    tunnelAutoConnect: "\u555F\u52D5\u6642\u81EA\u52D5\u9023\u7DDA\uFF0C\u65B7\u7DDA\u5F8C\u6703\u81EA\u52D5\u91CD\u8A66\u3002",
    setUpTunnel: "\u8A2D\u5B9A\u96A7\u9053",
    tunnelSettings: "\u96A7\u9053\u8A2D\u5B9A",
    finish3OAuth: "\u9078\u64C7\u300COAuth\u300D\uFF0C\u4E26\u5728\u9019\u90E8\u96FB\u8166\u7684\u700F\u89BD\u5668\u4E2D\u8F38\u5165 Orca API \u91D1\u9470\u3002",
    accessLimit: "\u5B58\u53D6\u6B0A\u9650\u4E0A\u9650",
    authMode: "ChatGPT \u9A57\u8B49\u65B9\u5F0F",
    authOAuth: "OAuth\uFF08\u5BE6\u9A57\u6027\uFF09",
    authOAuthHelp: "\u4F7F\u7528 Orca API \u91D1\u9470\u5728\u9019\u90E8\u96FB\u8166\u7684\u700F\u89BD\u5668\u4E2D\u9032\u884C\u6388\u6B0A\u3002",
    authNoneHelp: "\u96A7\u9053\u6703\u5411 Orca \u9032\u884C\u9A57\u8B49\u3002\u4F7F\u7528\u8005\u5171\u7528\u5DF2\u5132\u5B58\u7684\u6B0A\u9650\u3002",
    oauthLocalOnly: "\u700F\u89BD\u5668\u6388\u6B0A\u5FC5\u9808\u5728\u9019\u90E8\u96FB\u8166\u4E0A\u9032\u884C\u3002",
    needServerKey: "\u8ACB\u5148\u555F\u52D5\u4F3A\u670D\u5668\u4E26\u7522\u751F API \u91D1\u9470\u3002",
    setUpKey: "\u8A2D\u5B9A\u91D1\u9470",
    queueHelp: "\u8D85\u51FA\u4E0A\u9650\u7684\u4EFB\u52D9\u6703\u6392\u968A\u7B49\u5019\u3002\u6BCF\u500B\u5DE5\u4F5C\u5340\u4E00\u6B21\u53EA\u57F7\u884C\u4E00\u9805\u4EFB\u52D9\u3002",
    openAiKeyElsewhere: "\u8ACB\u5728 ChatGPT \u96A7\u9053\u8A2D\u5B9A\u4E2D\u8F38\u5165 OpenAI \u91D1\u9470\u3002",
    activeJobs: { other: "{n} \u9805\u9032\u884C\u4E2D\u7684\u4EFB\u52D9" },
    pendingApprovals: { other: "{n} \u9805\u5F85\u6838\u51C6" },
    selfTestOk: { other: "\u672C\u6A5F\u4F3A\u670D\u5668\u904B\u4F5C\u6B63\u5E38\u3002\u4F9D\u76EE\u524D\u6B0A\u9650\u53EF\u4F7F\u7528 {n} \u500B\u5DE5\u5177\u3002" }
  },
  auth: {
    title: "\u6388\u6B0A MCP Server for Orca",
    heading: "\u9023\u7DDA\u81F3 MCP Server for Orca",
    returnTo: "\u8FD4\u56DE {client}",
    allowAccess: "\u5141\u8A31\u5728 30 \u5929\u5167\u65BC Orca \u5DF2\u8A2D\u5B9A\u7684\u4E3B\u6A5F\u8207\u5C08\u6848\u4E2D\u5B58\u53D6 {scopes}\u3002",
    keyLabel: "Orca API \u91D1\u9470",
    button: "\u6388\u6B0A\u9023\u7DDA"
  }
};
var zh_Hant_default = catalog3;

// src/i18n/locales/ja.ts
var catalog4 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "MCP Server for Orca \u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
    loadFailed: "MCP Server for Orca \u30EF\u30FC\u30AB\u30FC\u306B\u63A5\u7D9A\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F",
    online: "\u5B9F\u884C\u4E2D",
    offline: "\u505C\u6B62",
    unsaved: "\u672A\u4FDD\u5B58\u306E\u5909\u66F4",
    keyActive: "\u6709\u52B9",
    keyMissing: "\u672A\u8A2D\u5B9A",
    refresh: "\u66F4\u65B0",
    refreshing: "\u66F4\u65B0\u4E2D\u2026",
    test: "\u30ED\u30FC\u30AB\u30EB\u30BB\u30EB\u30D5\u30C6\u30B9\u30C8\u3092\u5B9F\u884C",
    testing: "\u30C6\u30B9\u30C8\u4E2D\u2026",
    retry: "\u30B5\u30FC\u30D0\u30FC\u3092\u518D\u8D77\u52D5",
    restarting: "\u518D\u8D77\u52D5\u4E2D\u2026",
    copied: "\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F",
    copying: "\u30B3\u30D4\u30FC\u4E2D\u2026",
    // Tunnel
    tunnelTitle: "ChatGPT \u30C8\u30F3\u30CD\u30EB",
    tunnelDesc: "\u516C\u958B URL \u3084 VPN \u306F\u4E0D\u8981\u3067\u3059\u3002",
    tunnelOff: "\u30AA\u30D5",
    tunnelDownloading: "\u30E9\u30F3\u30BF\u30A4\u30E0\u3092\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9\u4E2D",
    tunnelStarting: "\u8D77\u52D5\u4E2D",
    tunnelReady: "\u63A5\u7D9A\u6E08\u307F",
    tunnelError: "\u5BFE\u5FDC\u304C\u5FC5\u8981",
    openTunnels: "ID \u3092\u53D6\u5F97",
    tunnelId: "\u30C8\u30F3\u30CD\u30EB ID",
    tunnelIdError: "OpenAI Tunnels \u306E\u5B8C\u5168\u306A ID \u3092\u8CBC\u308A\u4ED8\u3051\u3066\u304F\u3060\u3055\u3044\u3002",
    step2Body: "\u300CRestricted\u300D\u3092\u9078\u3073\u3001\u300CTunnels\u300D\u306E\u300CRead\u300D\u3068\u300CUse\u300D\u3092\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u524A\u9664\u3059\u308B\u307E\u3067 Orca \u30B7\u30FC\u30AF\u30EC\u30C3\u30C8\u306B\u4FDD\u5B58\u3055\u308C\u307E\u3059\u3002",
    openKeys: "\u30AD\u30FC\u3092\u53D6\u5F97",
    runtimeKey: "OpenAI API\u30AD\u30FC",
    runtimeKeyError: "sk- \u3067\u59CB\u307E\u308B OpenAI API\u30AD\u30FC\u3092\u8CBC\u308A\u4ED8\u3051\u3066\u304F\u3060\u3055\u3044\u3002",
    runtimeKeyAdmin: "\u7BA1\u7406\u8005\u30AD\u30FC\u306F\u4F7F\u7528\u3067\u304D\u307E\u305B\u3093\u3002\u901A\u5E38\u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u30AD\u30FC\u3092\u4F7F\u7528\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    runtimeKeyReuse: "\u73FE\u5728\u306E\u30AD\u30FC\u3067\u518D\u8A66\u884C\u3059\u308B\u5834\u5408\u306F\u7A7A\u6B04\u306E\u307E\u307E\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    step3Body: "Orca \u304C OpenAI \u30E9\u30F3\u30BF\u30A4\u30E0\u3092\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9\u3057\u3066\u691C\u8A3C\u3057\u307E\u3059\u3002\u3059\u3079\u3066\u306E\u30C8\u30F3\u30CD\u30EB\u30E6\u30FC\u30B6\u30FC\u304C\u3053\u306E\u30A2\u30AF\u30BB\u30B9\u30EC\u30D9\u30EB\u3092\u5171\u6709\u3057\u307E\u3059\u3002",
    connect: "\u30C8\u30F3\u30CD\u30EB\u3092\u63A5\u7D9A",
    connecting: "\u63A5\u7D9A\u4E2D\u2026",
    retryTunnel: "\u518D\u8A66\u884C",
    downloadingBody: "\u516C\u5F0F OpenAI \u30C8\u30F3\u30CD\u30EB\u30E9\u30F3\u30BF\u30A4\u30E0\u3092\u30C0\u30A6\u30F3\u30ED\u30FC\u30C9\u3057\u3066\u691C\u8A3C\u3057\u3066\u3044\u307E\u3059\u2026",
    startingBody: "\u30C8\u30F3\u30CD\u30EB\u30E9\u30F3\u30BF\u30A4\u30E0\u3092\u8D77\u52D5\u3057\u3066\u3044\u307E\u3059\u2026",
    finishTitle: "ChatGPT \u3067\u8A2D\u5B9A\u3092\u5B8C\u4E86",
    finish1: "\u300CPlugins\u300D\u3092\u958B\u304D\u3001\u300CAdd custom MCP server\u300D\u3092\u9078\u629E\u3057\u307E\u3059\u3002",
    finish2: "\u63A5\u7D9A\u65B9\u6CD5\u306B\u300CTunnel\u300D\u3092\u9078\u3073\u3001\u540C\u3058\u30C8\u30F3\u30CD\u30EB ID \u3092\u8CBC\u308A\u4ED8\u3051\u307E\u3059\u3002",
    finish3: "\u300CNo authentication\u300D\u3092\u9078\u629E\u3057\u307E\u3059\u3002\u30C8\u30F3\u30CD\u30EB\u304C Orca \u3078\u306E\u8A8D\u8A3C\u3092\u884C\u3044\u307E\u3059\u3002",
    finishNote: "\u3053\u306E\u30C8\u30F3\u30CD\u30EB\u3092\u4F7F\u7528\u3067\u304D\u308B\u5168\u54E1\u304C\u3001\u73FE\u5728\u306E Orca \u30DD\u30EA\u30B7\u30FC\u3067\u30A2\u30AF\u30BB\u30B9\u3092\u5171\u6709\u3057\u307E\u3059:",
    copyId: "ID \u3092\u30B3\u30D4\u30FC",
    disconnect: "\u8A8D\u8A3C\u60C5\u5831\u3092\u524A\u9664",
    disconnecting: "\u5207\u65AD\u4E2D\u2026",
    stopTitle: "\u30C8\u30F3\u30CD\u30EB\u306E\u8A8D\u8A3C\u60C5\u5831\u3092\u524A\u9664\u3057\u307E\u3059\u304B\uFF1F",
    stopBody: "\u3053\u306E\u30C8\u30F3\u30CD\u30EB\u7D4C\u7531\u3067\u306E ChatGPT \u306E\u30A2\u30AF\u30BB\u30B9\u304C\u5931\u308F\u308C\u3001Orca \u304B\u3089\u30E9\u30F3\u30BF\u30A4\u30E0\u30AD\u30FC\u304C\u524A\u9664\u3055\u308C\u307E\u3059\u3002\u518D\u63A5\u7D9A\u3059\u308B\u306B\u306F\u30AD\u30FC\u304C\u5FC5\u8981\u3067\u3059\u3002",
    confirmStop: "\u524A\u9664",
    // Other clients
    connectTitle: "MCP \u30A8\u30F3\u30C9\u30DD\u30A4\u30F3\u30C8",
    noEndpoints: "\u4FDD\u5B58\u6E08\u307F\u306E\u8A2D\u5B9A\u3067\u5230\u9054\u53EF\u80FD\u306A\u30A8\u30F3\u30C9\u30DD\u30A4\u30F3\u30C8\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
    copyUrl: "URL \u3092\u30B3\u30D4\u30FC",
    kind: { local: "\u3053\u306E\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF", lan: "\u30ED\u30FC\u30AB\u30EB\u30CD\u30C3\u30C8\u30EF\u30FC\u30AF", vpn: "VPN", internet: "\u30A4\u30F3\u30BF\u30FC\u30CD\u30C3\u30C8" },
    networkTitle: "\u30CD\u30C3\u30C8\u30EF\u30FC\u30AF",
    networkDesc: "\u30ED\u30FC\u30AB\u30EB\u304A\u3088\u3073 LAN \u304B\u3089\u306E\u30A2\u30AF\u30BB\u30B9\u306F\u5E38\u306B\u6709\u52B9\u3067\u3059\u3002",
    port: "\u30DD\u30FC\u30C8",
    portError: "1024 \u304B\u3089 65535 \u307E\u3067\u306E\u6574\u6570\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    vpn: "VPN \u3092\u8A31\u53EF",
    internet: "\u30A4\u30F3\u30BF\u30FC\u30CD\u30C3\u30C8\u3092\u8A31\u53EF",
    internetHelp: "\u3054\u81EA\u8EAB\u306E HTTPS \u30EA\u30D0\u30FC\u30B9\u30D7\u30ED\u30AD\u30B7\u7528\u3067\u3059\u3002ChatGPT \u30C8\u30F3\u30CD\u30EB\u306B\u306F\u4E0D\u8981\u3067\u3059\u3002\u3053\u306E\u30B9\u30A4\u30C3\u30C1\u3060\u3051\u3067\u306F\u30C8\u30F3\u30CD\u30EB\u3084 DNS \u30EC\u30B3\u30FC\u30C9\u306F\u4F5C\u6210\u3055\u308C\u307E\u305B\u3093\u3002",
    origin: "\u516C\u958B HTTPS \u30AA\u30EA\u30B8\u30F3",
    originHelp: "\u4F8B: https://orca.example.org\uFF08/mcp \u306F\u4E0D\u8981\uFF09\u3002",
    originError: "\u30D1\u30B9\u3001\u30AF\u30A8\u30EA\u3001\u8A8D\u8A3C\u60C5\u5831\u3092\u542B\u3081\u305A\u3001https://host \u307E\u305F\u306F https://host:port \u5F62\u5F0F\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    originRequired: "\u30A4\u30F3\u30BF\u30FC\u30CD\u30C3\u30C8\u30A2\u30AF\u30BB\u30B9\u306B\u306F\u516C\u958B HTTPS \u30AA\u30EA\u30B8\u30F3\u304C\u5FC5\u8981\u3067\u3059\u3002",
    proxy: "\u4FE1\u983C\u6E08\u307F\u30D7\u30ED\u30AD\u30B7 IP",
    proxyHelp: "\u4EFB\u610F\u3002\u3053\u306E\u30A2\u30C9\u30EC\u30B9\u304B\u3089\u306E\u8EE2\u9001\u30D8\u30C3\u30C0\u30FC\u306E\u307F\u4FE1\u983C\u3057\u307E\u3059\u3002\u30D7\u30ED\u30AD\u30B7\u304C\u3053\u306E\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF\u4E0A\u306B\u3042\u308B\u5834\u5408\u306F\u7A7A\u6B04\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    proxyError: "\u5358\u4E00\u306E IPv4 \u307E\u305F\u306F IPv6 \u30A2\u30C9\u30EC\u30B9\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    accessTitle: "\u6A29\u9650",
    policy: "\u30A2\u30AF\u30BB\u30B9\u30DD\u30EA\u30B7\u30FC",
    policyRead: "\u8AAD\u307F\u53D6\u308A\u5C02\u7528",
    policyReadHelp: "\u30DB\u30B9\u30C8\u3001\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u3001\u30BB\u30C3\u30B7\u30E7\u30F3\u3001\u30B8\u30E7\u30D6\u3001\u30A4\u30D9\u30F3\u30C8\u3092\u4E00\u89A7\u8868\u793A\u3057\u307E\u3059\u3002",
    policyDispatch: "\u8AAD\u307F\u53D6\u308A\u3068\u5B9F\u884C",
    policyDispatchHelp: "\u30AF\u30E9\u30A4\u30A2\u30F3\u30C8\u304C\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u3092\u5909\u66F4\u3057\u3001\u30D5\u30A1\u30A4\u30EB\u3092\u7DE8\u96C6\u3059\u308B Agent \u3092\u5B9F\u884C\u3067\u304D\u307E\u3059\u3002",
    policyFull: "\u3059\u3079\u3066\u306E\u64CD\u4F5C",
    policyFullHelp: "\u30BF\u30FC\u30DF\u30CA\u30EB\u5165\u529B\u3001\u627F\u8A8D\u5224\u65AD\u3001\u7834\u58CA\u7684\u306A\u64CD\u4F5C\u3082\u8A31\u53EF\u3055\u308C\u307E\u3059\u3002",
    parallelism: "\u30DB\u30B9\u30C8\u3042\u305F\u308A\u306E\u540C\u6642\u30B8\u30E7\u30D6\u6570",
    save: "\u5909\u66F4\u3092\u4FDD\u5B58",
    saving: "\u4FDD\u5B58\u4E2D\u2026",
    discard: "\u7834\u68C4",
    fixErrors: "\u4FDD\u5B58\u3059\u308B\u306B\u306F\u5F37\u8ABF\u8868\u793A\u3055\u308C\u305F\u9805\u76EE\u3092\u4FEE\u6B63\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    staleTitle: "\u8A2D\u5B9A\u304C\u5225\u306E\u5834\u6240\u3067\u5909\u66F4\u3055\u308C\u307E\u3057\u305F",
    staleBody: "\u7DE8\u96C6\u3092\u958B\u59CB\u3057\u305F\u5F8C\u306B\u3001\u4FDD\u5B58\u6E08\u307F\u306E\u8A2D\u5B9A\u304C\u5909\u66F4\u3055\u308C\u307E\u3057\u305F\u3002\u7DE8\u96C6\u5185\u5BB9\u3092\u7DAD\u6301\u3057\u3066\u4E0A\u66F8\u304D\u4FDD\u5B58\u3059\u308B\u304B\u3001\u4FDD\u5B58\u6E08\u307F\u306E\u5024\u3092\u8AAD\u307F\u8FBC\u3093\u3067\u304F\u3060\u3055\u3044\u3002",
    keepMine: "\u81EA\u5206\u306E\u7DE8\u96C6\u3092\u7DAD\u6301",
    loadSaved: "\u4FDD\u5B58\u6E08\u307F\u306E\u5024\u3092\u8AAD\u307F\u8FBC\u3080",
    cancel: "\u30AD\u30E3\u30F3\u30BB\u30EB",
    keyTitle: "Orca API\u30AD\u30FC",
    keyDesc: "\u4E0A\u306E MCP \u30A8\u30F3\u30C9\u30DD\u30A4\u30F3\u30C8\u306E Bearer \u30C8\u30FC\u30AF\u30F3\u3068\u3057\u3066\u3053\u306E\u30AD\u30FC\u3092\u4F7F\u7528\u3057\u307E\u3059\u3002Orca \u306F\u30B7\u30FC\u30AF\u30EC\u30C3\u30C8\u306B\u4FDD\u5B58\u3057\u307E\u3059\u3002",
    copyKey: "API\u30AD\u30FC\u3092\u30B3\u30D4\u30FC",
    rotate: "\u65B0\u3057\u3044\u30AD\u30FC\u3092\u751F\u6210",
    revoke: "\u53D6\u308A\u6D88\u3059",
    replaceTitle: "\u72EC\u81EA\u306E\u30AD\u30FC\u3092\u4F7F\u7528",
    replaceLabel: "\u65B0\u3057\u3044\u30AD\u30FC",
    replaceHelp: "32 \u30D0\u30A4\u30C8\u4EE5\u4E0A\u306E\u30E9\u30F3\u30C0\u30E0\u30C7\u30FC\u30BF\u3092\u30D1\u30C7\u30A3\u30F3\u30B0\u306A\u3057\u306E base64url \u3067\u30A8\u30F3\u30B3\u30FC\u30C9\u3057\u3066\u4F7F\u7528\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    replaceError: "43\u301C128 \u6587\u5B57\u306E\u82F1\u6570\u5B57\u3001\u30CF\u30A4\u30D5\u30F3\u3001\u30A2\u30F3\u30C0\u30FC\u30B9\u30B3\u30A2\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    replace: "\u30AD\u30FC\u3092\u7F6E\u63DB",
    rotateTitle: "\u65B0\u3057\u3044 API\u30AD\u30FC\u3092\u751F\u6210\u3057\u307E\u3059\u304B\uFF1F",
    rotateBody: "\u73FE\u5728\u306E\u30AD\u30FC\u306F\u76F4\u3061\u306B\u7121\u52B9\u306B\u306A\u308A\u3001\u3053\u306E\u30AD\u30FC\u3067\u4F5C\u6210\u3055\u308C\u305F\u3059\u3079\u3066\u306E OAuth \u8A8D\u53EF\u3082\u53D6\u308A\u6D88\u3055\u308C\u307E\u3059\u3002\u30AF\u30E9\u30A4\u30A2\u30F3\u30C8\u306E\u66F4\u65B0\u304C\u5FC5\u8981\u3067\u3059\u3002",
    confirmRotate: "\u65B0\u3057\u3044\u30AD\u30FC\u3092\u751F\u6210",
    revokeTitle: "API\u30AD\u30FC\u3092\u53D6\u308A\u6D88\u3057\u307E\u3059\u304B\uFF1F",
    revokeBody: "\u65B0\u3057\u3044\u30AD\u30FC\u3092\u751F\u6210\u307E\u305F\u306F\u8A2D\u5B9A\u3059\u308B\u307E\u3067\u3001\u3059\u3079\u3066\u306E\u30AF\u30E9\u30A4\u30A2\u30F3\u30C8\u306F\u30A2\u30AF\u30BB\u30B9\u3067\u304D\u306A\u304F\u306A\u308A\u3001\u3059\u3079\u3066\u306E OAuth \u8A8D\u53EF\u3082\u53D6\u308A\u6D88\u3055\u308C\u307E\u3059\u3002",
    confirmRevoke: "\u30AD\u30FC\u3092\u53D6\u308A\u6D88\u3059",
    replaceConfirmTitle: "API\u30AD\u30FC\u3092\u7F6E\u63DB\u3057\u307E\u3059\u304B\uFF1F",
    replaceConfirmBody: "\u73FE\u5728\u306E\u30AD\u30FC\u3068\u3001\u3053\u306E\u30AD\u30FC\u3067\u4F5C\u6210\u3055\u308C\u305F\u3059\u3079\u3066\u306E OAuth \u8A8D\u53EF\u306F\u76F4\u3061\u306B\u7121\u52B9\u306B\u306A\u308A\u307E\u3059\u3002",
    confirmReplace: "\u30AD\u30FC\u3092\u7F6E\u63DB",
    working: "\u51E6\u7406\u4E2D\u2026",
    diagnostics: "\u8A3A\u65AD",
    noDiagnostics: "\u30A4\u30D9\u30F3\u30C8\u914D\u4FE1\u5C65\u6B74\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002",
    ok: "\u5B8C\u4E86",
    saved: "\u8A2D\u5B9A\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    keyUpdated: "API\u30AD\u30FC\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F",
    err: {
      timeout: "\u30EF\u30FC\u30AB\u30FC\u304C\u6642\u9593\u5185\u306B\u5FDC\u7B54\u3057\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u7DE8\u96C6\u5185\u5BB9\u306F\u4FDD\u6301\u3055\u308C\u3066\u3044\u307E\u3059\u3002\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
      unavailable: "MCP Server for Orca \u30EF\u30FC\u30AB\u30FC\u304C\u5B9F\u884C\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u30D7\u30E9\u30B0\u30A4\u30F3\u304C\u6709\u52B9\u306B\u306A\u3063\u3066\u3044\u308B\u304B\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
      unknown_method: "\u3053\u306E\u30D0\u30FC\u30B8\u30E7\u30F3\u306E\u30EF\u30FC\u30AB\u30FC\u306F\u30B3\u30F3\u30C8\u30ED\u30FC\u30EB\u30D1\u30CD\u30EB\u306B\u5BFE\u5FDC\u3057\u3066\u3044\u307E\u305B\u3093\u3002",
      capability_denied: "Orca \u304C\u30EA\u30AF\u30A8\u30B9\u30C8\u3092\u62D2\u5426\u3057\u307E\u3057\u305F\u3002\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u6A29\u9650\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
      bad_reply: "\u30EF\u30FC\u30AB\u30FC\u304B\u3089\u4E88\u671F\u3057\u306A\u3044\u5FDC\u7B54\u304C\u8FD4\u3055\u308C\u307E\u3057\u305F\u3002",
      generic: "\u30EA\u30AF\u30A8\u30B9\u30C8\u306B\u5931\u6557\u3057\u307E\u3057\u305F\u3002"
    },
    authNone: "\u8A8D\u8A3C\u306A\u3057",
    keyRevoked: "\u30AD\u30FC\u3092\u53D6\u308A\u6D88\u3057\u307E\u3057\u305F",
    enableServer: "MCP \u30B5\u30FC\u30D0\u30FC\u3092\u6709\u52B9\u5316",
    pausedBody: "\u63A5\u7D9A\u3001\u5F85\u6A5F\u4E2D\u306E\u30B8\u30E7\u30D6\u3001\u30A4\u30D9\u30F3\u30C8\u914D\u4FE1\u306F\u4E00\u6642\u505C\u6B62\u4E2D\u3067\u3059\u3002\u5B9F\u884C\u4E2D\u306E Agent \u306F\u7D99\u7D9A\u3057\u307E\u3059\u3002",
    tunnelAutoConnect: "\u8D77\u52D5\u6642\u306B\u81EA\u52D5\u63A5\u7D9A\u3057\u3001\u5207\u65AD\u5F8C\u306B\u518D\u8A66\u884C\u3057\u307E\u3059\u3002",
    setUpTunnel: "\u30C8\u30F3\u30CD\u30EB\u3092\u8A2D\u5B9A",
    tunnelSettings: "\u30C8\u30F3\u30CD\u30EB\u8A2D\u5B9A",
    finish3OAuth: "\u300COAuth\u300D\u3092\u9078\u629E\u3057\u3001\u3053\u306E\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF\u306E\u30D6\u30E9\u30A6\u30B6\u3067 Orca API\u30AD\u30FC\u3092\u5165\u529B\u3057\u307E\u3059\u3002",
    accessLimit: "\u30A2\u30AF\u30BB\u30B9\u4E0A\u9650",
    authMode: "ChatGPT \u8A8D\u8A3C",
    authOAuth: "OAuth\uFF08\u5B9F\u9A13\u7684\uFF09",
    authOAuthHelp: "Orca API\u30AD\u30FC\u3092\u4F7F\u7528\u3057\u3066\u3001\u3053\u306E\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF\u306E\u30D6\u30E9\u30A6\u30B6\u3067\u8A8D\u53EF\u3057\u307E\u3059\u3002",
    authNoneHelp: "\u30C8\u30F3\u30CD\u30EB\u304C Orca \u3078\u306E\u8A8D\u8A3C\u3092\u884C\u3044\u307E\u3059\u3002\u30E6\u30FC\u30B6\u30FC\u306F\u4FDD\u5B58\u6E08\u307F\u306E\u6A29\u9650\u3092\u5171\u6709\u3057\u307E\u3059\u3002",
    oauthLocalOnly: "\u30D6\u30E9\u30A6\u30B6\u3067\u306E\u8A8D\u53EF\u306F\u3053\u306E\u30B3\u30F3\u30D4\u30E5\u30FC\u30BF\u4E0A\u3067\u884C\u3046\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059\u3002",
    needServerKey: "\u5148\u306B\u30B5\u30FC\u30D0\u30FC\u3092\u8D77\u52D5\u3057\u3066 API\u30AD\u30FC\u3092\u751F\u6210\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    setUpKey: "\u30AD\u30FC\u3092\u8A2D\u5B9A",
    queueHelp: "\u4E0A\u9650\u3092\u8D85\u3048\u305F\u30B8\u30E7\u30D6\u306F\u9806\u756A\u5F85\u3061\u306B\u306A\u308A\u307E\u3059\u3002\u5404\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u3067\u306F\u4E00\u5EA6\u306B 1 \u3064\u306E\u30B8\u30E7\u30D6\u304C\u5B9F\u884C\u3055\u308C\u307E\u3059\u3002",
    openAiKeyElsewhere: "OpenAI \u30AD\u30FC\u306F ChatGPT \u30C8\u30F3\u30CD\u30EB\u8A2D\u5B9A\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    activeJobs: { other: "\u5B9F\u884C\u4E2D\u306E\u30B8\u30E7\u30D6 {n} \u4EF6" },
    pendingApprovals: { other: "\u627F\u8A8D\u5F85\u3061 {n} \u4EF6" },
    selfTestOk: {
      other: "\u30ED\u30FC\u30AB\u30EB\u30B5\u30FC\u30D0\u30FC\u306F\u6B63\u5E38\u306B\u52D5\u4F5C\u3057\u3066\u3044\u307E\u3059\u3002\u73FE\u5728\u306E\u6A29\u9650\u3067 {n} \u500B\u306E\u30C4\u30FC\u30EB\u304C\u5229\u7528\u53EF\u80FD\u3067\u3059\u3002"
    }
  },
  auth: {
    title: "MCP Server for Orca \u3092\u8A8D\u53EF",
    heading: "MCP Server for Orca \u306B\u63A5\u7D9A",
    returnTo: "{client} \u306B\u623B\u308B",
    allowAccess: "Orca \u3067\u8A2D\u5B9A\u6E08\u307F\u306E\u30DB\u30B9\u30C8\u3068\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u5185\u3067\u3001{scopes} \u3078\u306E 30 \u65E5\u9593\u306E\u30A2\u30AF\u30BB\u30B9\u3092\u8A31\u53EF\u3057\u307E\u3059\u3002",
    keyLabel: "Orca API\u30AD\u30FC",
    button: "\u63A5\u7D9A\u3092\u8A8D\u53EF"
  }
};
var ja_default = catalog4;

// src/i18n/locales/ko.ts
var catalog5 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "MCP Server for Orca \uB85C\uB4DC \uC911\u2026",
    loadFailed: "MCP Server for Orca \uC6CC\uCEE4\uC5D0 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4",
    online: "\uC2E4\uD589 \uC911",
    offline: "\uC911\uC9C0\uB428",
    unsaved: "\uC800\uC7A5\uB418\uC9C0 \uC54A\uC740 \uBCC0\uACBD \uC0AC\uD56D",
    keyActive: "\uD65C\uC131",
    keyMissing: "\uBBF8\uC124\uC815",
    refresh: "\uC0C8\uB85C\uACE0\uCE68",
    refreshing: "\uC0C8\uB85C\uACE0\uCE68 \uC911\u2026",
    test: "\uB85C\uCEEC \uC790\uCCB4 \uD14C\uC2A4\uD2B8 \uC2E4\uD589",
    testing: "\uD14C\uC2A4\uD2B8 \uC911\u2026",
    retry: "\uC11C\uBC84 \uB2E4\uC2DC \uC2DC\uC791",
    restarting: "\uB2E4\uC2DC \uC2DC\uC791 \uC911\u2026",
    copied: "\uBCF5\uC0AC\uB428",
    copying: "\uBCF5\uC0AC \uC911\u2026",
    // Tunnel
    tunnelTitle: "ChatGPT \uD130\uB110",
    tunnelDesc: "\uACF5\uAC1C URL\uC774\uB098 VPN\uC774 \uD544\uC694\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
    tunnelOff: "\uAEBC\uC9D0",
    tunnelDownloading: "\uB7F0\uD0C0\uC784 \uB2E4\uC6B4\uB85C\uB4DC \uC911",
    tunnelStarting: "\uC2DC\uC791 \uC911",
    tunnelReady: "\uC5F0\uACB0\uB428",
    tunnelError: "\uC8FC\uC758 \uD544\uC694",
    openTunnels: "ID \uBC1B\uAE30",
    tunnelId: "\uD130\uB110 ID",
    tunnelIdError: "OpenAI Tunnels\uC758 \uC804\uCCB4 ID\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694.",
    step2Body: "\u201CRestricted\u201D\uB97C \uC120\uD0DD\uD558\uACE0 \u201CTunnels\u201D\uC758 \u201CRead\u201D \uBC0F \u201CUse\u201D \uAD8C\uD55C\uC744 \uBD80\uC5EC\uD558\uC138\uC694. \uC0AD\uC81C\uD558\uAE30 \uC804\uAE4C\uC9C0 Orca \uC2DC\uD06C\uB9BF\uC5D0 \uC800\uC7A5\uB429\uB2C8\uB2E4.",
    openKeys: "\uD0A4 \uBC1B\uAE30",
    runtimeKey: "OpenAI API \uD0A4",
    runtimeKeyError: "sk-\uB85C \uC2DC\uC791\uD558\uB294 OpenAI API \uD0A4\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694.",
    runtimeKeyAdmin: "\uAD00\uB9AC\uC790 \uD0A4\uB294 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC77C\uBC18 \uD504\uB85C\uC81D\uD2B8 \uD0A4\uB97C \uC0AC\uC6A9\uD558\uC138\uC694.",
    runtimeKeyReuse: "\uD604\uC7AC \uC0AC\uC6A9 \uC911\uC778 \uD0A4\uB85C \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uB824\uBA74 \uBE44\uC6CC \uB450\uC138\uC694.",
    step3Body: "Orca\uAC00 OpenAI \uB7F0\uD0C0\uC784\uC744 \uB2E4\uC6B4\uB85C\uB4DC\uD558\uACE0 \uAC80\uC99D\uD569\uB2C8\uB2E4. \uBAA8\uB4E0 \uD130\uB110 \uC0AC\uC6A9\uC790\uAC00 \uC774 \uC561\uC138\uC2A4 \uC218\uC900\uC744 \uACF5\uC720\uD569\uB2C8\uB2E4.",
    connect: "\uD130\uB110 \uC5F0\uACB0",
    connecting: "\uC5F0\uACB0 \uC911\u2026",
    retryTunnel: "\uB2E4\uC2DC \uC2DC\uB3C4",
    downloadingBody: "\uACF5\uC2DD OpenAI \uD130\uB110 \uB7F0\uD0C0\uC784\uC744 \uB2E4\uC6B4\uB85C\uB4DC\uD558\uACE0 \uAC80\uC99D\uD558\uB294 \uC911\u2026",
    startingBody: "\uD130\uB110 \uB7F0\uD0C0\uC784\uC744 \uC2DC\uC791\uD558\uB294 \uC911\u2026",
    finishTitle: "ChatGPT\uC5D0\uC11C \uC124\uC815 \uC644\uB8CC",
    finish1: "\u201CPlugins\u201D\uB97C \uC5F4\uACE0 \u201CAdd custom MCP server\u201D\uB97C \uC120\uD0DD\uD558\uC138\uC694.",
    finish2: "\uC5F0\uACB0 \uBC29\uC2DD\uC73C\uB85C \u201CTunnel\u201D\uC744 \uC120\uD0DD\uD558\uACE0 \uAC19\uC740 \uD130\uB110 ID\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694.",
    finish3: "\u201CNo authentication\u201D\uC744 \uC120\uD0DD\uD558\uC138\uC694. \uD130\uB110\uC774 Orca\uC5D0 \uC778\uC99D\uD569\uB2C8\uB2E4.",
    finishNote: "\uC774 \uD130\uB110\uC744 \uC0AC\uC6A9\uD560 \uC218 \uC788\uB294 \uBAA8\uB4E0 \uC0AC\uC6A9\uC790\uAC00 \uD604\uC7AC Orca \uC815\uCC45\uC73C\uB85C \uC561\uC138\uC2A4\uB97C \uACF5\uC720\uD569\uB2C8\uB2E4:",
    copyId: "ID \uBCF5\uC0AC",
    disconnect: "\uC790\uACA9 \uC99D\uBA85 \uC0AD\uC81C",
    disconnecting: "\uC5F0\uACB0 \uD574\uC81C \uC911\u2026",
    stopTitle: "\uD130\uB110 \uC790\uACA9 \uC99D\uBA85\uC744 \uC0AD\uC81C\uD560\uAE4C\uC694?",
    stopBody: "ChatGPT\uAC00 \uC774 \uD130\uB110\uC744 \uD1B5\uD574 \uB354 \uC774\uC0C1 \uC561\uC138\uC2A4\uD560 \uC218 \uC5C6\uC73C\uBA70 Orca\uC5D0\uC11C \uB7F0\uD0C0\uC784 \uD0A4\uAC00 \uC0AD\uC81C\uB429\uB2C8\uB2E4. \uB2E4\uC2DC \uC5F0\uACB0\uD558\uB824\uBA74 \uD0A4\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.",
    confirmStop: "\uC0AD\uC81C",
    // Other clients
    connectTitle: "MCP \uC5D4\uB4DC\uD3EC\uC778\uD2B8",
    noEndpoints: "\uC800\uC7A5\uB41C \uC124\uC815\uC73C\uB85C \uC5F0\uACB0\uD560 \uC218 \uC788\uB294 \uC5D4\uB4DC\uD3EC\uC778\uD2B8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.",
    copyUrl: "URL \uBCF5\uC0AC",
    kind: { local: "\uC774 \uCEF4\uD4E8\uD130", lan: "\uB85C\uCEEC \uB124\uD2B8\uC6CC\uD06C", vpn: "VPN", internet: "\uC778\uD130\uB137" },
    networkTitle: "\uB124\uD2B8\uC6CC\uD06C",
    networkDesc: "\uB85C\uCEEC \uBC0F LAN \uC561\uC138\uC2A4\uB294 \uD56D\uC0C1 \uCF1C\uC838 \uC788\uC2B5\uB2C8\uB2E4.",
    port: "\uD3EC\uD2B8",
    portError: "1024\uC5D0\uC11C 65535 \uC0AC\uC774\uC758 \uC815\uC218\uB97C \uC785\uB825\uD558\uC138\uC694.",
    vpn: "VPN \uD5C8\uC6A9",
    internet: "\uC778\uD130\uB137 \uD5C8\uC6A9",
    internetHelp: "\uC9C1\uC811 \uC6B4\uC601\uD558\uB294 HTTPS \uB9AC\uBC84\uC2A4 \uD504\uB85D\uC2DC\uC6A9\uC785\uB2C8\uB2E4. ChatGPT \uD130\uB110\uC5D0\uB294 \uD544\uC694\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC774 \uC2A4\uC704\uCE58\uB9CC\uC73C\uB85C\uB294 \uD130\uB110\uC774\uB098 DNS \uB808\uCF54\uB4DC\uAC00 \uC0DD\uC131\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
    origin: "\uACF5\uAC1C HTTPS \uCD9C\uCC98",
    originHelp: "\uC608: https://orca.example.org (/mcp \uC81C\uC678).",
    originError: "\uACBD\uB85C, \uCFFC\uB9AC \uB610\uB294 \uC790\uACA9 \uC99D\uBA85 \uC5C6\uC774 https://host \uB610\uB294 https://host:port \uD615\uC2DD\uC744 \uC0AC\uC6A9\uD558\uC138\uC694.",
    originRequired: "\uC778\uD130\uB137 \uC561\uC138\uC2A4\uC5D0\uB294 \uACF5\uAC1C HTTPS \uCD9C\uCC98\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.",
    proxy: "\uC2E0\uB8B0\uD560 \uC218 \uC788\uB294 \uD504\uB85D\uC2DC IP",
    proxyHelp: "\uC120\uD0DD \uC0AC\uD56D. \uC774 \uC8FC\uC18C\uC758 \uC804\uB2EC \uD5E4\uB354\uB9CC \uC2E0\uB8B0\uD569\uB2C8\uB2E4. \uD504\uB85D\uC2DC\uAC00 \uC774 \uCEF4\uD4E8\uD130\uC5D0 \uC788\uC73C\uBA74 \uBE44\uC6CC \uB450\uC138\uC694.",
    proxyError: "\uB2E8\uC77C IPv4 \uB610\uB294 IPv6 \uC8FC\uC18C\uB97C \uC785\uB825\uD558\uC138\uC694.",
    accessTitle: "\uAD8C\uD55C",
    policy: "\uC561\uC138\uC2A4 \uC815\uCC45",
    policyRead: "\uC77D\uAE30 \uC804\uC6A9",
    policyReadHelp: "\uD638\uC2A4\uD2B8, \uC6CC\uD06C\uC2A4\uD398\uC774\uC2A4, \uC138\uC158, \uC791\uC5C5 \uBC0F \uC774\uBCA4\uD2B8\uB97C \uC870\uD68C\uD569\uB2C8\uB2E4.",
    policyDispatch: "\uC77D\uAE30 \uBC0F \uC2E4\uD589",
    policyDispatchHelp: "\uD074\uB77C\uC774\uC5B8\uD2B8\uAC00 \uC6CC\uD06C\uC2A4\uD398\uC774\uC2A4\uB97C \uBCC0\uACBD\uD558\uACE0 \uD30C\uC77C\uC744 \uD3B8\uC9D1\uD558\uB294 \uC5D0\uC774\uC804\uD2B8\uB97C \uC2E4\uD589\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
    policyFull: "\uBAA8\uB4E0 \uC791\uC5C5",
    policyFullHelp: "\uD130\uBBF8\uB110 \uC785\uB825, \uC2B9\uC778 \uACB0\uC815 \uBC0F \uD30C\uAD34\uC801 \uC791\uC5C5\uB3C4 \uD3EC\uD568\uB429\uB2C8\uB2E4.",
    parallelism: "\uD638\uC2A4\uD2B8\uB2F9 \uB3D9\uC2DC \uC791\uC5C5 \uC218",
    save: "\uBCC0\uACBD \uC0AC\uD56D \uC800\uC7A5",
    saving: "\uC800\uC7A5 \uC911\u2026",
    discard: "\uBC84\uB9AC\uAE30",
    fixErrors: "\uC800\uC7A5\uD558\uB824\uBA74 \uAC15\uC870 \uD45C\uC2DC\uB41C \uD544\uB4DC\uB97C \uC218\uC815\uD558\uC138\uC694.",
    staleTitle: "\uB2E4\uB978 \uACF3\uC5D0\uC11C \uC124\uC815\uC774 \uBCC0\uACBD\uB428",
    staleBody: "\uD3B8\uC9D1\uC744 \uC2DC\uC791\uD55C \uD6C4 \uC800\uC7A5\uB41C \uAD6C\uC131\uC774 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uD3B8\uC9D1 \uB0B4\uC6A9\uC744 \uC720\uC9C0\uD574 \uB36E\uC5B4\uC4F0\uAC70\uB098 \uC800\uC7A5\uB41C \uAC12\uC744 \uBD88\uB7EC\uC624\uC138\uC694.",
    keepMine: "\uB0B4 \uD3B8\uC9D1 \uB0B4\uC6A9 \uC720\uC9C0",
    loadSaved: "\uC800\uC7A5\uB41C \uAC12 \uBD88\uB7EC\uC624\uAE30",
    cancel: "\uCDE8\uC18C",
    keyTitle: "Orca API \uD0A4",
    keyDesc: "\uC704 MCP \uC5D4\uB4DC\uD3EC\uC778\uD2B8\uC758 Bearer \uD1A0\uD070\uC73C\uB85C \uC774 \uD0A4\uB97C \uC0AC\uC6A9\uD558\uC138\uC694. Orca\uB294 \uC774 \uD0A4\uB97C \uC2DC\uD06C\uB9BF\uC5D0 \uC800\uC7A5\uD569\uB2C8\uB2E4.",
    copyKey: "API \uD0A4 \uBCF5\uC0AC",
    rotate: "\uC0C8 \uD0A4 \uC0DD\uC131",
    revoke: "\uBB34\uD6A8\uD654",
    replaceTitle: "\uB0B4 \uD0A4 \uC0AC\uC6A9",
    replaceLabel: "\uAD50\uCCB4\uD560 \uD0A4",
    replaceHelp: "\uD328\uB529 \uC5C6\uB294 base64url\uB85C \uC778\uCF54\uB529\uB41C 32\uBC14\uC774\uD2B8 \uC774\uC0C1\uC758 \uBB34\uC791\uC704 \uAC12\uC744 \uC0AC\uC6A9\uD558\uC138\uC694.",
    replaceError: "\uC601\uBB38\uC790, \uC22B\uC790, \uD558\uC774\uD508 \uB610\uB294 \uBC11\uC904\uB85C 43\u2013128\uC790\uB97C \uC785\uB825\uD558\uC138\uC694.",
    replace: "\uD0A4 \uAD50\uCCB4",
    rotateTitle: "\uC0C8 API \uD0A4\uB97C \uC0DD\uC131\uD560\uAE4C\uC694?",
    rotateBody: "\uD604\uC7AC \uD0A4\uB294 \uC989\uC2DC \uC791\uB3D9\uC774 \uC911\uC9C0\uB418\uBA70 \uC774 \uD0A4\uB85C \uBC1C\uAE09\uB41C \uBAA8\uB4E0 OAuth \uAD8C\uD55C \uBD80\uC5EC\uAC00 \uBB34\uD6A8\uD654\uB429\uB2C8\uB2E4. \uD074\uB77C\uC774\uC5B8\uD2B8\uB97C \uC5C5\uB370\uC774\uD2B8\uD574\uC57C \uD569\uB2C8\uB2E4.",
    confirmRotate: "\uC0C8 \uD0A4 \uC0DD\uC131",
    revokeTitle: "API \uD0A4\uB97C \uBB34\uD6A8\uD654\uD560\uAE4C\uC694?",
    revokeBody: "\uC0C8 \uD0A4\uB97C \uC0DD\uC131\uD558\uAC70\uB098 \uC124\uC815\uD560 \uB54C\uAE4C\uC9C0 \uBAA8\uB4E0 \uD074\uB77C\uC774\uC5B8\uD2B8\uC758 \uC561\uC138\uC2A4\uAC00 \uC911\uB2E8\uB418\uACE0 \uBAA8\uB4E0 OAuth \uAD8C\uD55C \uBD80\uC5EC\uAC00 \uBB34\uD6A8\uD654\uB429\uB2C8\uB2E4.",
    confirmRevoke: "\uD0A4 \uBB34\uD6A8\uD654",
    replaceConfirmTitle: "API \uD0A4\uB97C \uAD50\uCCB4\uD560\uAE4C\uC694?",
    replaceConfirmBody: "\uD604\uC7AC \uD0A4\uC640 \uC774 \uD0A4\uB85C \uBC1C\uAE09\uB41C \uBAA8\uB4E0 OAuth \uAD8C\uD55C \uBD80\uC5EC\uAC00 \uC989\uC2DC \uC791\uB3D9 \uC911\uC9C0\uB429\uB2C8\uB2E4.",
    confirmReplace: "\uD0A4 \uAD50\uCCB4",
    working: "\uCC98\uB9AC \uC911\u2026",
    diagnostics: "\uC9C4\uB2E8",
    noDiagnostics: "\uC544\uC9C1 \uC774\uBCA4\uD2B8 \uC804\uB2EC \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
    ok: "\uC644\uB8CC",
    saved: "\uC124\uC815\uC774 \uC800\uC7A5\uB418\uC5C8\uC2B5\uB2C8\uB2E4",
    keyUpdated: "API \uD0A4\uAC00 \uC5C5\uB370\uC774\uD2B8\uB418\uC5C8\uC2B5\uB2C8\uB2E4",
    err: {
      timeout: "\uC6CC\uCEE4\uAC00 \uC81C\uC2DC\uAC04\uC5D0 \uC751\uB2F5\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uD3B8\uC9D1 \uB0B4\uC6A9\uC740 \uC720\uC9C0\uB418\uBBC0\uB85C \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
      unavailable: "MCP Server for Orca \uC6CC\uCEE4\uAC00 \uC2E4\uD589 \uC911\uC774 \uC544\uB2D9\uB2C8\uB2E4. \uD50C\uB7EC\uADF8\uC778\uC774 \uD65C\uC131\uD654\uB418\uC5B4 \uC788\uB294\uC9C0 \uD655\uC778\uD558\uC138\uC694.",
      unknown_method: "\uC774 \uBC84\uC804\uC758 \uC6CC\uCEE4\uB294 \uC81C\uC5B4\uD310\uC744 \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
      capability_denied: "Orca\uAC00 \uC694\uCCAD\uC744 \uAC70\uBD80\uD588\uC2B5\uB2C8\uB2E4. \uD50C\uB7EC\uADF8\uC778 \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uC138\uC694.",
      bad_reply: "\uC6CC\uCEE4\uAC00 \uC608\uAE30\uCE58 \uC54A\uC740 \uC751\uB2F5\uC744 \uBCF4\uB0C8\uC2B5\uB2C8\uB2E4.",
      generic: "\uC694\uCCAD\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4."
    },
    authNone: "\uC778\uC99D \uC5C6\uC74C",
    keyRevoked: "\uD0A4\uAC00 \uBB34\uD6A8\uD654\uB418\uC5C8\uC2B5\uB2C8\uB2E4",
    enableServer: "MCP \uC11C\uBC84 \uD65C\uC131\uD654",
    pausedBody: "\uC5F0\uACB0, \uB300\uAE30 \uC911\uC778 \uC791\uC5C5 \uBC0F \uC774\uBCA4\uD2B8 \uC804\uB2EC\uC774 \uC77C\uC2DC \uC911\uC9C0\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC2E4\uD589 \uC911\uC778 \uC5D0\uC774\uC804\uD2B8\uB294 \uACC4\uC18D \uC9C4\uD589\uB429\uB2C8\uB2E4.",
    tunnelAutoConnect: "\uC2DC\uC791 \uC2DC \uC790\uB3D9\uC73C\uB85C \uC5F0\uACB0\uD558\uBA70 \uC5F0\uACB0\uC774 \uB04A\uC5B4\uC9C0\uBA74 \uB2E4\uC2DC \uC2DC\uB3C4\uD569\uB2C8\uB2E4.",
    setUpTunnel: "\uD130\uB110 \uAD6C\uC131",
    tunnelSettings: "\uD130\uB110 \uC124\uC815",
    finish3OAuth: "\u201COAuth\u201D\uB97C \uC120\uD0DD\uD558\uACE0 \uC774 \uCEF4\uD4E8\uD130\uC758 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C Orca API \uD0A4\uB97C \uC785\uB825\uD558\uC138\uC694.",
    accessLimit: "\uC561\uC138\uC2A4 \uC81C\uD55C",
    authMode: "ChatGPT \uC778\uC99D",
    authOAuth: "OAuth(\uC2E4\uD5D8\uC801)",
    authOAuthHelp: "Orca API \uD0A4\uB97C \uC0AC\uC6A9\uD558\uC5EC \uC774 \uCEF4\uD4E8\uD130\uC758 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C \uAD8C\uD55C\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4.",
    authNoneHelp: "\uD130\uB110\uC774 Orca\uC5D0 \uC778\uC99D\uD569\uB2C8\uB2E4. \uC0AC\uC6A9\uC790\uB294 \uC800\uC7A5\uB41C \uAD8C\uD55C\uC744 \uACF5\uC720\uD569\uB2C8\uB2E4.",
    oauthLocalOnly: "\uBE0C\uB77C\uC6B0\uC800 \uAD8C\uD55C \uBD80\uC5EC\uB294 \uC774 \uCEF4\uD4E8\uD130\uC5D0\uC11C \uC9C4\uD589\uD574\uC57C \uD569\uB2C8\uB2E4.",
    needServerKey: "\uBA3C\uC800 \uC11C\uBC84\uB97C \uC2DC\uC791\uD558\uACE0 API \uD0A4\uB97C \uC0DD\uC131\uD558\uC138\uC694.",
    setUpKey: "\uD0A4 \uC124\uC815",
    queueHelp: "\uCD08\uACFC \uC791\uC5C5\uC740 \uC21C\uC11C\uB300\uB85C \uB300\uAE30\uD569\uB2C8\uB2E4. \uAC01 \uC6CC\uD06C\uC2A4\uD398\uC774\uC2A4\uC5D0\uC11C\uB294 \uD55C \uBC88\uC5D0 \uD558\uB098\uC758 \uC791\uC5C5\uB9CC \uC2E4\uD589\uB429\uB2C8\uB2E4.",
    openAiKeyElsewhere: "OpenAI \uD0A4\uB294 ChatGPT \uD130\uB110 \uC124\uC815\uC5D0\uC11C \uC785\uB825\uD558\uC138\uC694.",
    activeJobs: { other: "\uC2E4\uD589 \uC911\uC778 \uC791\uC5C5 {n}\uAC1C" },
    pendingApprovals: { other: "\uC2B9\uC778 \uB300\uAE30 {n}\uAC74" },
    selfTestOk: {
      other: "\uB85C\uCEEC \uC11C\uBC84\uAC00 \uC815\uC0C1 \uC791\uB3D9 \uC911\uC785\uB2C8\uB2E4. \uD604\uC7AC \uAD8C\uD55C\uC73C\uB85C {n}\uAC1C\uC758 \uB3C4\uAD6C\uB97C \uC0AC\uC6A9\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4."
    }
  },
  auth: {
    title: "MCP Server for Orca \uAD8C\uD55C \uBD80\uC5EC",
    heading: "MCP Server for Orca\uC5D0 \uC5F0\uACB0",
    returnTo: "{client}(\uC73C)\uB85C \uB3CC\uC544\uAC00\uAE30",
    allowAccess: "Orca\uC5D0 \uAD6C\uC131\uB41C \uD638\uC2A4\uD2B8 \uBC0F \uD504\uB85C\uC81D\uD2B8 \uB0B4\uC5D0\uC11C 30\uC77C \uB3D9\uC548 {scopes} \uC561\uC138\uC2A4\uB97C \uD5C8\uC6A9\uD569\uB2C8\uB2E4.",
    keyLabel: "Orca API \uD0A4",
    button: "\uC5F0\uACB0 \uAD8C\uD55C \uBD80\uC5EC"
  }
};
var ko_default = catalog5;

// src/i18n/locales/es.ts
var catalog6 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "Cargando MCP Server for Orca\u2026",
    loadFailed: "No se pudo conectar con el proceso de MCP Server for Orca",
    online: "En ejecuci\xF3n",
    offline: "Detenido",
    unsaved: "Cambios sin guardar",
    keyActive: "Activa",
    keyMissing: "Sin configurar",
    refresh: "Actualizar",
    refreshing: "Actualizando\u2026",
    test: "Ejecutar autodiagn\xF3stico local",
    testing: "Probando\u2026",
    retry: "Reiniciar servidor",
    restarting: "Reiniciando\u2026",
    copied: "Copiado",
    copying: "Copiando\u2026",
    // Tunnel
    tunnelTitle: "T\xFAnel de ChatGPT",
    tunnelDesc: "No requiere URL p\xFAblica ni VPN.",
    tunnelOff: "Desactivado",
    tunnelDownloading: "Descargando runtime",
    tunnelStarting: "Iniciando",
    tunnelReady: "Conectado",
    tunnelError: "Requiere atenci\xF3n",
    openTunnels: "Obtener ID",
    tunnelId: "ID del t\xFAnel",
    tunnelIdError: "Pega el ID completo de OpenAI Tunnels.",
    step2Body: "Elige \xABRestricted\xBB con los permisos \xABRead\xBB y \xABUse\xBB en \xABTunnels\xBB. Se guarda en Secretos de Orca hasta que la olvides.",
    openKeys: "Obtener clave",
    runtimeKey: "Clave API de OpenAI",
    runtimeKeyError: "Pega una clave API de OpenAI que empiece por sk-.",
    runtimeKeyAdmin: "No se aceptan claves de administrador. Usa una clave de proyecto est\xE1ndar.",
    runtimeKeyReuse: "D\xE9jalo vac\xEDo para reintentar con la clave ya en uso.",
    step3Body: "Orca descarga y verifica el runtime de OpenAI. Todos los usuarios del t\xFAnel comparten este nivel de acceso.",
    connect: "Conectar t\xFAnel",
    connecting: "Conectando\u2026",
    retryTunnel: "Reintentar",
    downloadingBody: "Descargando y verificando el runtime oficial del t\xFAnel de OpenAI\u2026",
    startingBody: "Iniciando el runtime del t\xFAnel\u2026",
    finishTitle: "Termina en ChatGPT",
    finish1: "Abre \xABPlugins\xBB y elige \xABAdd custom MCP server\xBB.",
    finish2: "Elige \xABTunnel\xBB como conexi\xF3n y pega el mismo ID del t\xFAnel.",
    finish3: "Selecciona \xABNo authentication\xBB. El t\xFAnel se autentica ante Orca.",
    finishNote: "Quien pueda usar este t\xFAnel comparte el acceso con la pol\xEDtica actual de Orca:",
    copyId: "Copiar ID",
    disconnect: "Olvidar credenciales",
    disconnecting: "Desconectando\u2026",
    stopTitle: "\xBFOlvidar las credenciales del t\xFAnel?",
    stopBody: "ChatGPT perder\xE1 el acceso por este t\xFAnel y Orca olvidar\xE1 la clave del runtime. Necesitar\xE1s una clave para volver a conectar.",
    confirmStop: "Olvidar",
    // Other clients
    connectTitle: "Endpoint MCP",
    noEndpoints: "No hay ning\xFAn endpoint accesible con los ajustes guardados.",
    copyUrl: "Copiar URL",
    kind: { local: "Este equipo", lan: "LAN", vpn: "VPN", internet: "Internet" },
    networkTitle: "Red",
    networkDesc: "El acceso local y por LAN est\xE1 siempre activado.",
    port: "Puerto",
    portError: "Introduce un n\xFAmero entero entre 1024 y 65535.",
    vpn: "Permitir VPN",
    internet: "Permitir Internet",
    internetHelp: "Para tu propio proxy inverso HTTPS. No hace falta para el t\xFAnel de ChatGPT. Esta opci\xF3n por s\xED sola no crea un t\xFAnel ni un registro DNS.",
    origin: "Origen HTTPS p\xFAblico",
    originHelp: "Por ejemplo, https://orca.example.org, sin /mcp.",
    originError: "Usa https://host o https://host:port sin ruta, consulta ni credenciales.",
    originRequired: "El acceso desde Internet requiere un origen HTTPS p\xFAblico.",
    proxy: "IP de proxy de confianza",
    proxyHelp: "Opcional. Solo se aceptan encabezados reenviados desde esta direcci\xF3n. D\xE9jalo vac\xEDo para un proxy en este equipo.",
    proxyError: "Introduce una \xFAnica direcci\xF3n IPv4 o IPv6.",
    accessTitle: "Permisos",
    policy: "Pol\xEDtica de acceso",
    policyRead: "Solo lectura",
    policyReadHelp: "Listar hosts, espacios de trabajo, sesiones, trabajos y eventos.",
    policyDispatch: "Lectura y ejecuci\xF3n",
    policyDispatchHelp: "Los clientes pueden modificar espacios de trabajo y ejecutar agentes que editan archivos.",
    policyFull: "Todas las operaciones",
    policyFullHelp: "Tambi\xE9n entrada de terminal, decisiones de aprobaci\xF3n y acciones destructivas.",
    parallelism: "Trabajos simult\xE1neos por host",
    save: "Guardar cambios",
    saving: "Guardando\u2026",
    discard: "Descartar",
    fixErrors: "Corrige los campos marcados para guardar.",
    staleTitle: "Ajustes modificados en otro lugar",
    staleBody: "La configuraci\xF3n guardada cambi\xF3 despu\xE9s de que empezaras a editar. Conserva tus cambios para sobrescribirla o carga los valores guardados.",
    keepMine: "Conservar mis cambios",
    loadSaved: "Cargar valores guardados",
    cancel: "Cancelar",
    keyTitle: "Clave API de Orca",
    keyDesc: "Usa esta clave como token Bearer para el endpoint MCP de arriba. Orca la guarda en Secretos.",
    copyKey: "Copiar clave API",
    rotate: "Generar nueva clave",
    revoke: "Revocar",
    replaceTitle: "Usar tu propia clave",
    replaceLabel: "Clave de reemplazo",
    replaceHelp: "Usa 32 bytes aleatorios o m\xE1s codificados en base64url sin relleno.",
    replaceError: "Usa 43\u2013128 letras, d\xEDgitos, guiones o guiones bajos.",
    replace: "Reemplazar clave",
    rotateTitle: "\xBFGenerar una nueva clave API?",
    rotateBody: "La clave actual deja de funcionar de inmediato y todas las concesiones OAuth creadas con ella se revocan. Habr\xE1 que actualizar los clientes.",
    confirmRotate: "Generar nueva clave",
    revokeTitle: "\xBFRevocar la clave API?",
    revokeBody: "Todos los clientes pierden el acceso y todas las concesiones OAuth se revocan hasta que generes o definas una nueva clave.",
    confirmRevoke: "Revocar clave",
    replaceConfirmTitle: "\xBFReemplazar la clave API?",
    replaceConfirmBody: "La clave actual y todas las concesiones OAuth creadas con ella dejan de funcionar de inmediato.",
    confirmReplace: "Reemplazar clave",
    working: "Procesando\u2026",
    diagnostics: "Diagn\xF3sticos",
    noDiagnostics: "A\xFAn no hay env\xEDos de eventos.",
    ok: "Listo",
    saved: "Ajustes guardados",
    keyUpdated: "Clave API actualizada",
    err: {
      timeout: "El proceso del plugin no respondi\xF3 a tiempo. Tus cambios se conservan; int\xE9ntalo de nuevo.",
      unavailable: "El proceso de MCP Server for Orca no est\xE1 en ejecuci\xF3n. Comprueba que el plugin est\xE9 activado.",
      unknown_method: "Esta versi\xF3n del proceso del plugin no es compatible con el panel de control.",
      capability_denied: "Orca deneg\xF3 la solicitud. Comprueba los permisos del plugin.",
      bad_reply: "El proceso del plugin envi\xF3 una respuesta inesperada.",
      generic: "Error en la solicitud."
    },
    authNone: "Sin autenticaci\xF3n",
    keyRevoked: "Clave revocada",
    enableServer: "Activar servidor MCP",
    pausedBody: "Las conexiones, los trabajos en cola y el env\xEDo de eventos est\xE1n en pausa. Los agentes en ejecuci\xF3n contin\xFAan.",
    tunnelAutoConnect: "Se conecta autom\xE1ticamente al iniciar y reintenta tras desconectarse.",
    setUpTunnel: "Configurar t\xFAnel",
    tunnelSettings: "Ajustes del t\xFAnel",
    finish3OAuth: "Selecciona \xABOAuth\xBB e introduce la clave API de Orca en un navegador de este equipo.",
    accessLimit: "L\xEDmite de acceso",
    authMode: "Autenticaci\xF3n de ChatGPT",
    authOAuth: "OAuth (experimental)",
    authOAuthHelp: "Autoriza en un navegador de este equipo con la clave API de Orca.",
    authNoneHelp: "El t\xFAnel se autentica ante Orca. Los usuarios comparten los permisos guardados.",
    oauthLocalOnly: "La autorizaci\xF3n en el navegador debe hacerse en este equipo.",
    needServerKey: "Primero inicia el servidor y genera una clave API.",
    setUpKey: "Configurar clave",
    queueHelp: "Los trabajos adicionales esperan su turno. Cada espacio de trabajo ejecuta un trabajo a la vez.",
    openAiKeyElsewhere: "Introduce las claves de OpenAI en los ajustes del t\xFAnel de ChatGPT.",
    activeJobs: { one: "{n} trabajo activo", other: "{n} trabajos activos", many: "{n} trabajos activos" },
    pendingApprovals: {
      one: "{n} aprobaci\xF3n pendiente",
      other: "{n} aprobaciones pendientes",
      many: "{n} aprobaciones pendientes"
    },
    selfTestOk: {
      one: "El servidor local funciona. Hay {n} herramienta disponible con los permisos actuales.",
      other: "El servidor local funciona. Hay {n} herramientas disponibles con los permisos actuales.",
      many: "El servidor local funciona. Hay {n} herramientas disponibles con los permisos actuales."
    }
  },
  auth: {
    title: "Autorizar MCP Server for Orca",
    heading: "Conectar con MCP Server for Orca",
    returnTo: "Volver a {client}",
    allowAccess: "Permitir acceso durante 30 d\xEDas a {scopes} en los hosts y proyectos configurados en Orca.",
    keyLabel: "Clave API de Orca",
    button: "Autorizar conexi\xF3n"
  }
};
var es_default = catalog6;

// src/i18n/locales/fr.ts
var catalog7 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "Chargement de MCP Server for Orca\u2026",
    loadFailed: "Impossible de joindre le processus de MCP Server for Orca",
    online: "En cours",
    offline: "Arr\xEAt\xE9",
    unsaved: "Modifications non enregistr\xE9es",
    keyActive: "Active",
    keyMissing: "Non d\xE9finie",
    refresh: "Actualiser",
    refreshing: "Actualisation\u2026",
    test: "Lancer l\u2019autodiagnostic local",
    testing: "Test en cours\u2026",
    retry: "Red\xE9marrer le serveur",
    restarting: "Red\xE9marrage\u2026",
    copied: "Copi\xE9",
    copying: "Copie\u2026",
    // Tunnel
    tunnelTitle: "Tunnel ChatGPT",
    tunnelDesc: "Pas besoin d\u2019URL publique ni de VPN.",
    tunnelOff: "D\xE9sactiv\xE9",
    tunnelDownloading: "T\xE9l\xE9chargement du runtime",
    tunnelStarting: "D\xE9marrage",
    tunnelReady: "Connect\xE9",
    tunnelError: "Attention requise",
    openTunnels: "Obtenir l\u2019ID",
    tunnelId: "ID du tunnel",
    tunnelIdError: "Collez l\u2019ID complet depuis OpenAI Tunnels.",
    step2Body: "Choisissez \xAB\xA0Restricted\xA0\xBB avec \xAB\xA0Read\xA0\xBB et \xAB\xA0Use\xA0\xBB pour \xAB\xA0Tunnels\xA0\xBB. Enregistr\xE9e dans Secrets d\u2019Orca jusqu\u2019\xE0 ce que vous l\u2019oubliiez.",
    openKeys: "Obtenir la cl\xE9",
    runtimeKey: "Cl\xE9 API OpenAI",
    runtimeKeyError: "Collez une cl\xE9 API OpenAI commen\xE7ant par sk-.",
    runtimeKeyAdmin: "Les cl\xE9s d\u2019administration ne sont pas accept\xE9es. Utilisez une cl\xE9 de projet standard.",
    runtimeKeyReuse: "Laissez vide pour r\xE9essayer avec la cl\xE9 d\xE9j\xE0 utilis\xE9e.",
    step3Body: "Orca t\xE9l\xE9charge et v\xE9rifie le runtime OpenAI. Tous les utilisateurs du tunnel partagent ce niveau d\u2019acc\xE8s.",
    connect: "Connecter le tunnel",
    connecting: "Connexion\u2026",
    retryTunnel: "R\xE9essayer",
    downloadingBody: "T\xE9l\xE9chargement et v\xE9rification du runtime officiel du tunnel OpenAI\u2026",
    startingBody: "D\xE9marrage du runtime du tunnel\u2026",
    finishTitle: "Terminer dans ChatGPT",
    finish1: "Ouvrez \xAB\xA0Plugins\xA0\xBB et choisissez \xAB\xA0Add custom MCP server\xA0\xBB.",
    finish2: "Choisissez \xAB\xA0Tunnel\xA0\xBB comme connexion et collez le m\xEAme ID de tunnel.",
    finish3: "S\xE9lectionnez \xAB\xA0No authentication\xA0\xBB. Le tunnel s\u2019authentifie aupr\xE8s d\u2019Orca.",
    finishNote: "Toute personne pouvant utiliser ce tunnel partage l\u2019acc\xE8s selon la politique Orca actuelle\xA0:",
    copyId: "Copier l\u2019ID",
    disconnect: "Oublier les identifiants",
    disconnecting: "D\xE9connexion\u2026",
    stopTitle: "Oublier les identifiants du tunnel\xA0?",
    stopBody: "ChatGPT perd l\u2019acc\xE8s via ce tunnel et Orca oublie la cl\xE9 du runtime. Vous aurez besoin d\u2019une cl\xE9 pour vous reconnecter.",
    confirmStop: "Oublier",
    // Other clients
    connectTitle: "Point de terminaison MCP",
    noEndpoints: "Aucun point de terminaison n\u2019est joignable avec les param\xE8tres enregistr\xE9s.",
    copyUrl: "Copier l\u2019URL",
    kind: { local: "Cet ordinateur", lan: "LAN", vpn: "VPN", internet: "Internet" },
    networkTitle: "R\xE9seau",
    networkDesc: "L\u2019acc\xE8s local et LAN est toujours activ\xE9.",
    port: "Port",
    portError: "Saisissez un nombre entier entre 1024 et 65535.",
    vpn: "Autoriser le VPN",
    internet: "Autoriser Internet",
    internetHelp: "Pour votre propre proxy inverse HTTPS. Inutile pour le tunnel ChatGPT. Cette option seule ne cr\xE9e ni tunnel ni enregistrement DNS.",
    origin: "Origine HTTPS publique",
    originHelp: "Par exemple https://orca.example.org, sans /mcp.",
    originError: "Utilisez https://host ou https://host:port sans chemin, requ\xEAte ni identifiants.",
    originRequired: "L\u2019acc\xE8s depuis Internet n\xE9cessite une origine HTTPS publique.",
    proxy: "IP du proxy de confiance",
    proxyHelp: "Facultatif. Les en-t\xEAtes transf\xE9r\xE9s ne sont accept\xE9s que depuis cette adresse. Laissez vide pour un proxy sur cet ordinateur.",
    proxyError: "Saisissez une seule adresse IPv4 ou IPv6.",
    accessTitle: "Autorisations",
    policy: "Politique d\u2019acc\xE8s",
    policyRead: "Lecture seule",
    policyReadHelp: "Lister les h\xF4tes, espaces de travail, sessions, t\xE2ches et \xE9v\xE9nements.",
    policyDispatch: "Lecture et ex\xE9cution",
    policyDispatchHelp: "Les clients peuvent modifier des espaces de travail et ex\xE9cuter des agents qui \xE9ditent des fichiers.",
    policyFull: "Toutes les op\xE9rations",
    policyFullHelp: "Inclut aussi la saisie dans le terminal, les d\xE9cisions d\u2019approbation et les actions destructives.",
    parallelism: "T\xE2ches simultan\xE9es par h\xF4te",
    save: "Enregistrer les modifications",
    saving: "Enregistrement\u2026",
    discard: "Abandonner",
    fixErrors: "Corrigez les champs en surbrillance pour enregistrer.",
    staleTitle: "Param\xE8tres modifi\xE9s ailleurs",
    staleBody: "La configuration enregistr\xE9e a chang\xE9 depuis le d\xE9but de vos modifications. Conservez vos modifications pour l\u2019\xE9craser, ou chargez les valeurs enregistr\xE9es.",
    keepMine: "Conserver mes modifications",
    loadSaved: "Charger les valeurs enregistr\xE9es",
    cancel: "Annuler",
    keyTitle: "Cl\xE9 API Orca",
    keyDesc: "Utilisez cette cl\xE9 comme jeton Bearer pour le point de terminaison MCP ci-dessus. Orca la stocke dans Secrets.",
    copyKey: "Copier la cl\xE9 API",
    rotate: "G\xE9n\xE9rer une nouvelle cl\xE9",
    revoke: "R\xE9voquer",
    replaceTitle: "Utiliser votre propre cl\xE9",
    replaceLabel: "Cl\xE9 de remplacement",
    replaceHelp: "Utilisez au moins 32 octets al\xE9atoires encod\xE9s en base64url sans remplissage.",
    replaceError: "Utilisez 43\u2013128 lettres, chiffres, tirets ou traits de soulignement.",
    replace: "Remplacer la cl\xE9",
    rotateTitle: "G\xE9n\xE9rer une nouvelle cl\xE9 API\xA0?",
    rotateBody: "La cl\xE9 actuelle cesse imm\xE9diatement de fonctionner et toutes les autorisations OAuth cr\xE9\xE9es avec elle sont r\xE9voqu\xE9es. Les clients devront \xEAtre mis \xE0 jour.",
    confirmRotate: "G\xE9n\xE9rer une nouvelle cl\xE9",
    revokeTitle: "R\xE9voquer la cl\xE9 API\xA0?",
    revokeBody: "Tous les clients perdent l\u2019acc\xE8s et toutes les autorisations OAuth sont r\xE9voqu\xE9es jusqu\u2019\xE0 ce que vous g\xE9n\xE9riez ou d\xE9finissiez une nouvelle cl\xE9.",
    confirmRevoke: "R\xE9voquer la cl\xE9",
    replaceConfirmTitle: "Remplacer la cl\xE9 API\xA0?",
    replaceConfirmBody: "La cl\xE9 actuelle et toutes les autorisations OAuth cr\xE9\xE9es avec elle cessent imm\xE9diatement de fonctionner.",
    confirmReplace: "Remplacer la cl\xE9",
    working: "Traitement\u2026",
    diagnostics: "Diagnostics",
    noDiagnostics: "Aucune livraison d\u2019\xE9v\xE9nement pour le moment.",
    ok: "Termin\xE9",
    saved: "Param\xE8tres enregistr\xE9s",
    keyUpdated: "Cl\xE9 API mise \xE0 jour",
    err: {
      timeout: "Le processus du plugin n\u2019a pas r\xE9pondu \xE0 temps. Vos modifications sont conserv\xE9es\xA0; r\xE9essayez.",
      unavailable: "Le processus de MCP Server for Orca n\u2019est pas en cours d\u2019ex\xE9cution. V\xE9rifiez que le plugin est activ\xE9.",
      unknown_method: "Cette version du processus du plugin ne prend pas en charge le panneau de contr\xF4le.",
      capability_denied: "Orca a refus\xE9 la demande. V\xE9rifiez les autorisations du plugin.",
      bad_reply: "Le processus du plugin a renvoy\xE9 une r\xE9ponse inattendue.",
      generic: "La demande a \xE9chou\xE9."
    },
    authNone: "Aucune authentification",
    keyRevoked: "Cl\xE9 r\xE9voqu\xE9e",
    enableServer: "Activer le serveur MCP",
    pausedBody: "Les connexions, les t\xE2ches en file d\u2019attente et la livraison d\u2019\xE9v\xE9nements sont en pause. Les agents en cours continuent.",
    tunnelAutoConnect: "Se connecte automatiquement au d\xE9marrage et r\xE9essaie apr\xE8s une d\xE9connexion.",
    setUpTunnel: "Configurer le tunnel",
    tunnelSettings: "Param\xE8tres du tunnel",
    finish3OAuth: "S\xE9lectionnez \xAB\xA0OAuth\xA0\xBB et saisissez la cl\xE9 API Orca dans un navigateur sur cet ordinateur.",
    accessLimit: "Limite d\u2019acc\xE8s",
    authMode: "Authentification ChatGPT",
    authOAuth: "OAuth (exp\xE9rimental)",
    authOAuthHelp: "Autorisez l\u2019acc\xE8s dans un navigateur sur cet ordinateur avec la cl\xE9 API Orca.",
    authNoneHelp: "Le tunnel s\u2019authentifie aupr\xE8s d\u2019Orca. Les utilisateurs partagent les autorisations enregistr\xE9es.",
    oauthLocalOnly: "L\u2019autorisation par navigateur doit se faire sur cet ordinateur.",
    needServerKey: "D\xE9marrez d\u2019abord le serveur et g\xE9n\xE9rez une cl\xE9 API.",
    setUpKey: "Configurer la cl\xE9",
    queueHelp: "Les t\xE2ches suppl\xE9mentaires attendent leur tour. Chaque espace de travail ex\xE9cute une t\xE2che \xE0 la fois.",
    openAiKeyElsewhere: "Saisissez les cl\xE9s OpenAI dans les param\xE8tres du tunnel ChatGPT.",
    activeJobs: { one: "{n} t\xE2che active", other: "{n} t\xE2ches actives", many: "{n} t\xE2ches actives" },
    pendingApprovals: {
      one: "{n} approbation en attente",
      other: "{n} approbations en attente",
      many: "{n} approbations en attente"
    },
    selfTestOk: {
      one: "Le serveur local fonctionne. {n} outil est disponible avec les autorisations actuelles.",
      other: "Le serveur local fonctionne. {n} outils sont disponibles avec les autorisations actuelles.",
      many: "Le serveur local fonctionne. {n} outils sont disponibles avec les autorisations actuelles."
    }
  },
  auth: {
    title: "Autoriser MCP Server for Orca",
    heading: "Se connecter \xE0 MCP Server for Orca",
    returnTo: "Retourner vers {client}",
    allowAccess: "Autoriser l\u2019acc\xE8s pendant 30 jours \xE0 {scopes} sur les h\xF4tes et projets configur\xE9s dans Orca.",
    keyLabel: "Cl\xE9 API Orca",
    button: "Autoriser la connexion"
  }
};
var fr_default = catalog7;

// src/i18n/locales/de.ts
var catalog8 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "MCP Server for Orca wird geladen\u2026",
    loadFailed: "Worker f\xFCr MCP Server for Orca nicht erreichbar",
    online: "L\xE4uft",
    offline: "Gestoppt",
    unsaved: "Ungespeicherte \xC4nderungen",
    keyActive: "Aktiv",
    keyMissing: "Nicht festgelegt",
    refresh: "Aktualisieren",
    refreshing: "Wird aktualisiert\u2026",
    test: "Lokalen Selbsttest starten",
    testing: "Wird getestet\u2026",
    retry: "Server neu starten",
    restarting: "Wird neu gestartet\u2026",
    copied: "Kopiert",
    copying: "Wird kopiert\u2026",
    // Tunnel
    tunnelTitle: "ChatGPT-Tunnel",
    tunnelDesc: "Keine \xF6ffentliche URL und kein VPN n\xF6tig.",
    tunnelOff: "Aus",
    tunnelDownloading: "Runtime wird geladen",
    tunnelStarting: "Wird gestartet",
    tunnelReady: "Verbunden",
    tunnelError: "Erfordert Aufmerksamkeit",
    openTunnels: "ID abrufen",
    tunnelId: "Tunnel-ID",
    tunnelIdError: "F\xFCge die vollst\xE4ndige ID aus OpenAI Tunnels ein.",
    step2Body: "W\xE4hle \u201ERestricted\u201C mit \u201ETunnels\u201C auf \u201ERead\u201C und \u201EUse\u201C. Wird in Orca Secrets gespeichert, bis du ihn vergisst.",
    openKeys: "Schl\xFCssel abrufen",
    runtimeKey: "OpenAI-API-Schl\xFCssel",
    runtimeKeyError: "F\xFCge einen OpenAI-API-Schl\xFCssel ein, der mit sk- beginnt.",
    runtimeKeyAdmin: "Admin-Schl\xFCssel werden nicht akzeptiert. Verwende einen normalen Projektschl\xFCssel.",
    runtimeKeyReuse: "Leer lassen, um es erneut mit dem aktuellen Schl\xFCssel zu versuchen.",
    step3Body: "Orca l\xE4dt die OpenAI-Runtime herunter und pr\xFCft sie. Alle Tunnel-Nutzer teilen sich diese Zugriffsstufe.",
    connect: "Tunnel verbinden",
    connecting: "Wird verbunden\u2026",
    retryTunnel: "Erneut versuchen",
    downloadingBody: "Offizielle OpenAI-Tunnel-Runtime wird heruntergeladen und gepr\xFCft\u2026",
    startingBody: "Tunnel-Runtime wird gestartet\u2026",
    finishTitle: "In ChatGPT abschlie\xDFen",
    finish1: "\xD6ffne \u201EPlugins\u201C und w\xE4hle \u201EAdd custom MCP server\u201C.",
    finish2: "W\xE4hle \u201ETunnel\u201C als Verbindung und f\xFCge dieselbe Tunnel-ID ein.",
    finish3: "W\xE4hle \u201ENo authentication\u201C. Der Tunnel authentifiziert sich bei Orca.",
    finishNote: "Alle, die diesen Tunnel nutzen k\xF6nnen, teilen sich den Zugriff gem\xE4\xDF der aktuellen Orca-Richtlinie:",
    copyId: "ID kopieren",
    disconnect: "Zugangsdaten vergessen",
    disconnecting: "Verbindung wird getrennt\u2026",
    stopTitle: "Tunnel-Zugangsdaten vergessen?",
    stopBody: "ChatGPT verliert den Zugriff \xFCber diesen Tunnel und Orca vergisst den Runtime-Schl\xFCssel. F\xFCr eine neue Verbindung brauchst du erneut einen Schl\xFCssel.",
    confirmStop: "Vergessen",
    // Other clients
    connectTitle: "MCP-Endpunkt",
    noEndpoints: "Mit den gespeicherten Einstellungen ist kein Endpunkt erreichbar.",
    copyUrl: "URL kopieren",
    kind: { local: "Dieser Computer", lan: "LAN", vpn: "VPN", internet: "Internet" },
    networkTitle: "Netzwerk",
    networkDesc: "Lokaler und LAN-Zugriff sind immer aktiv.",
    port: "Port",
    portError: "Gib eine ganze Zahl zwischen 1024 und 65535 ein.",
    vpn: "VPN erlauben",
    internet: "Internet erlauben",
    internetHelp: "F\xFCr deinen eigenen HTTPS-Reverse-Proxy. F\xFCr den ChatGPT-Tunnel nicht n\xF6tig. Dieser Schalter allein erstellt weder einen Tunnel noch einen DNS-Eintrag.",
    origin: "\xD6ffentlicher HTTPS-Origin",
    originHelp: "Zum Beispiel https://orca.example.org, ohne /mcp.",
    originError: "Verwende https://host oder https://host:port ohne Pfad, Query oder Zugangsdaten.",
    originRequired: "F\xFCr Internetzugriff ist ein \xF6ffentlicher HTTPS-Origin erforderlich.",
    proxy: "Vertrauensw\xFCrdige Proxy-IP",
    proxyHelp: "Optional. Forwarded-Header werden nur von dieser Adresse akzeptiert. F\xFCr einen Proxy auf diesem Computer leer lassen.",
    proxyError: "Gib eine einzelne IPv4- oder IPv6-Adresse ein.",
    accessTitle: "Berechtigungen",
    policy: "Zugriffsrichtlinie",
    policyRead: "Nur Lesen",
    policyReadHelp: "Hosts, Arbeitsbereiche, Sitzungen, Jobs und Ereignisse auflisten.",
    policyDispatch: "Lesen und Ausf\xFChren",
    policyDispatchHelp: "Clients k\xF6nnen Arbeitsbereiche \xE4ndern und Agenten starten, die Dateien bearbeiten.",
    policyFull: "Alle Aktionen",
    policyFullHelp: "Zus\xE4tzlich Terminaleingaben, Genehmigungsentscheidungen und destruktive Aktionen.",
    parallelism: "Gleichzeitige Jobs pro Host",
    save: "\xC4nderungen speichern",
    saving: "Wird gespeichert\u2026",
    discard: "Verwerfen",
    fixErrors: "Korrigiere zum Speichern die markierten Felder.",
    staleTitle: "Einstellungen anderswo ge\xE4ndert",
    staleBody: "Die gespeicherte Konfiguration wurde ge\xE4ndert, nachdem du mit dem Bearbeiten begonnen hast. Behalte deine \xC4nderungen zum \xDCberschreiben oder lade die gespeicherten Werte.",
    keepMine: "Meine \xC4nderungen behalten",
    loadSaved: "Gespeicherte Werte laden",
    cancel: "Abbrechen",
    keyTitle: "Orca-API-Schl\xFCssel",
    keyDesc: "Verwende diesen Schl\xFCssel als Bearer-Token f\xFCr den MCP-Endpunkt oben. Orca speichert ihn in Secrets.",
    copyKey: "API-Schl\xFCssel kopieren",
    rotate: "Neuen Schl\xFCssel generieren",
    revoke: "Widerrufen",
    replaceTitle: "Eigenen Schl\xFCssel verwenden",
    replaceLabel: "Ersatzschl\xFCssel",
    replaceHelp: "Verwende mindestens 32 zuf\xE4llige Bytes, kodiert als base64url ohne Padding.",
    replaceError: "Verwende 43\u2013128 Buchstaben, Ziffern, Bindestriche oder Unterstriche.",
    replace: "Schl\xFCssel ersetzen",
    rotateTitle: "Neuen API-Schl\xFCssel generieren?",
    rotateBody: "Der aktuelle Schl\xFCssel wird sofort ung\xFCltig und jede damit erteilte OAuth-Freigabe wird widerrufen. Clients m\xFCssen aktualisiert werden.",
    confirmRotate: "Neuen Schl\xFCssel generieren",
    revokeTitle: "API-Schl\xFCssel widerrufen?",
    revokeBody: "Alle Clients verlieren den Zugriff und jede OAuth-Freigabe wird widerrufen, bis du einen neuen Schl\xFCssel generierst oder festlegst.",
    confirmRevoke: "Schl\xFCssel widerrufen",
    replaceConfirmTitle: "API-Schl\xFCssel ersetzen?",
    replaceConfirmBody: "Der aktuelle Schl\xFCssel und jede damit erteilte OAuth-Freigabe werden sofort ung\xFCltig.",
    confirmReplace: "Schl\xFCssel ersetzen",
    working: "Wird ausgef\xFChrt\u2026",
    diagnostics: "Diagnose",
    noDiagnostics: "Noch keine Ereigniszustellungen.",
    ok: "Fertig",
    saved: "Einstellungen gespeichert",
    keyUpdated: "API-Schl\xFCssel aktualisiert",
    err: {
      timeout: "Der Worker hat nicht rechtzeitig geantwortet. Deine \xC4nderungen bleiben erhalten; versuche es erneut.",
      unavailable: "Der Worker von MCP Server for Orca l\xE4uft nicht. Pr\xFCfe, ob das Plugin aktiviert ist.",
      unknown_method: "Diese Version des Workers unterst\xFCtzt das Bedienfeld nicht.",
      capability_denied: "Orca hat die Anfrage abgelehnt. Pr\xFCfe die Plugin-Berechtigungen.",
      bad_reply: "Der Worker hat eine unerwartete Antwort gesendet.",
      generic: "Die Anfrage ist fehlgeschlagen."
    },
    authNone: "Keine Authentifizierung",
    keyRevoked: "Schl\xFCssel widerrufen",
    enableServer: "MCP-Server aktivieren",
    pausedBody: "Verbindungen, wartende Jobs und Ereigniszustellungen sind pausiert. Laufende Agenten arbeiten weiter.",
    tunnelAutoConnect: "Verbindet beim Start automatisch und versucht es nach einer Trennung erneut.",
    setUpTunnel: "Tunnel einrichten",
    tunnelSettings: "Tunnel-Einstellungen",
    finish3OAuth: "W\xE4hle \u201EOAuth\u201C und gib den Orca-API-Schl\xFCssel im Browser auf diesem Computer ein.",
    accessLimit: "Zugriffslimit",
    authMode: "ChatGPT-Authentifizierung",
    authOAuth: "OAuth (experimentell)",
    authOAuthHelp: "Mit dem Orca-API-Schl\xFCssel im Browser auf diesem Computer autorisieren.",
    authNoneHelp: "Der Tunnel authentifiziert sich bei Orca. Nutzer teilen sich die gespeicherten Berechtigungen.",
    oauthLocalOnly: "Die Browser-Autorisierung muss auf diesem Computer erfolgen.",
    needServerKey: "Starte zuerst den Server und generiere einen API-Schl\xFCssel.",
    setUpKey: "Schl\xFCssel einrichten",
    queueHelp: "Weitere Jobs warten in der Warteschlange. Pro Arbeitsbereich l\xE4uft nur ein Job gleichzeitig.",
    openAiKeyElsewhere: "Gib OpenAI-Schl\xFCssel in den ChatGPT-Tunnel-Einstellungen ein.",
    activeJobs: { one: "{n} aktiver Job", other: "{n} aktive Jobs" },
    pendingApprovals: { one: "{n} ausstehende Genehmigung", other: "{n} ausstehende Genehmigungen" },
    selfTestOk: {
      one: "Der lokale Server funktioniert. Mit den aktuellen Berechtigungen ist {n} Tool verf\xFCgbar.",
      other: "Der lokale Server funktioniert. Mit den aktuellen Berechtigungen sind {n} Tools verf\xFCgbar."
    }
  },
  auth: {
    title: "MCP Server for Orca autorisieren",
    heading: "Mit MCP Server for Orca verbinden",
    returnTo: "Zur\xFCck zu {client}",
    allowAccess: "Zugriff f\xFCr 30 Tage auf {scopes} f\xFCr die in Orca konfigurierten Hosts und Projekte erlauben.",
    keyLabel: "Orca-API-Schl\xFCssel",
    button: "Verbindung autorisieren"
  }
};
var de_default = catalog8;

// src/i18n/locales/pt.ts
var catalog9 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "Carregando MCP Server for Orca\u2026",
    loadFailed: "N\xE3o foi poss\xEDvel acessar o processo do MCP Server for Orca",
    online: "Em execu\xE7\xE3o",
    offline: "Parado",
    unsaved: "Altera\xE7\xF5es n\xE3o salvas",
    keyActive: "Ativa",
    keyMissing: "N\xE3o definida",
    refresh: "Atualizar",
    refreshing: "Atualizando\u2026",
    test: "Executar autoteste local",
    testing: "Testando\u2026",
    retry: "Reiniciar servidor",
    restarting: "Reiniciando\u2026",
    copied: "Copiado",
    copying: "Copiando\u2026",
    // Tunnel
    tunnelTitle: "T\xFAnel do ChatGPT",
    tunnelDesc: "N\xE3o precisa de URL p\xFAblica nem VPN.",
    tunnelOff: "Desativado",
    tunnelDownloading: "Baixando runtime",
    tunnelStarting: "Iniciando",
    tunnelReady: "Conectado",
    tunnelError: "Precisa de aten\xE7\xE3o",
    openTunnels: "Obter ID",
    tunnelId: "ID do t\xFAnel",
    tunnelIdError: "Cole o ID completo do OpenAI Tunnels.",
    step2Body: "Escolha \u201CRestricted\u201D com \u201CRead\u201D e \u201CUse\u201D em \u201CTunnels\u201D. Salva nos Segredos do Orca at\xE9 ser esquecida.",
    openKeys: "Obter chave",
    runtimeKey: "Chave de API da OpenAI",
    runtimeKeyError: "Cole uma chave de API da OpenAI que comece com sk-.",
    runtimeKeyAdmin: "Chaves de administrador n\xE3o s\xE3o aceitas. Use uma chave de projeto padr\xE3o.",
    runtimeKeyReuse: "Deixe em branco para tentar novamente com a chave j\xE1 em uso.",
    step3Body: "O Orca baixa e verifica o runtime da OpenAI. Todos os usu\xE1rios do t\xFAnel compartilham este n\xEDvel de acesso.",
    connect: "Conectar t\xFAnel",
    connecting: "Conectando\u2026",
    retryTunnel: "Tentar novamente",
    downloadingBody: "Baixando e verificando o runtime oficial do t\xFAnel da OpenAI\u2026",
    startingBody: "Iniciando o runtime do t\xFAnel\u2026",
    finishTitle: "Conclua no ChatGPT",
    finish1: "Abra \u201CPlugins\u201D e escolha \u201CAdd custom MCP server\u201D.",
    finish2: "Escolha \u201CTunnel\u201D como conex\xE3o e cole o mesmo ID do t\xFAnel.",
    finish3: "Selecione \u201CNo authentication\u201D. O t\xFAnel se autentica no Orca.",
    finishNote: "Quem puder usar este t\xFAnel compartilha o acesso com a pol\xEDtica atual do Orca:",
    copyId: "Copiar ID",
    disconnect: "Esquecer credenciais",
    disconnecting: "Desconectando\u2026",
    stopTitle: "Esquecer credenciais do t\xFAnel?",
    stopBody: "O ChatGPT perde o acesso por este t\xFAnel e o Orca esquece a chave do runtime. Voc\xEA precisar\xE1 de uma chave para conectar novamente.",
    confirmStop: "Esquecer",
    // Other clients
    connectTitle: "Endpoint MCP",
    noEndpoints: "Nenhum endpoint est\xE1 acess\xEDvel com as configura\xE7\xF5es salvas.",
    copyUrl: "Copiar URL",
    kind: { local: "Este computador", lan: "LAN", vpn: "VPN", internet: "Internet" },
    networkTitle: "Rede",
    networkDesc: "O acesso local e pela LAN est\xE1 sempre ativado.",
    port: "Porta",
    portError: "Digite um n\xFAmero inteiro de 1024 a 65535.",
    vpn: "Permitir VPN",
    internet: "Permitir Internet",
    internetHelp: "Para o seu pr\xF3prio proxy reverso HTTPS. N\xE3o \xE9 necess\xE1rio para o t\xFAnel do ChatGPT. Esta op\xE7\xE3o sozinha n\xE3o cria um t\xFAnel nem um registro DNS.",
    origin: "Origem HTTPS p\xFAblica",
    originHelp: "Por exemplo, https://orca.example.org, sem /mcp.",
    originError: "Use https://host ou https://host:port sem caminho, consulta ou credenciais.",
    originRequired: "O acesso pela Internet exige uma origem HTTPS p\xFAblica.",
    proxy: "IP do proxy confi\xE1vel",
    proxyHelp: "Opcional. Cabe\xE7alhos encaminhados s\xE3o aceitos apenas deste endere\xE7o. Deixe em branco para um proxy neste computador.",
    proxyError: "Digite um \xFAnico endere\xE7o IPv4 ou IPv6.",
    accessTitle: "Permiss\xF5es",
    policy: "Pol\xEDtica de acesso",
    policyRead: "Somente leitura",
    policyReadHelp: "Listar hosts, espa\xE7os de trabalho, sess\xF5es, tarefas e eventos.",
    policyDispatch: "Leitura e execu\xE7\xE3o",
    policyDispatchHelp: "Clientes podem alterar espa\xE7os de trabalho e executar agentes que editam arquivos.",
    policyFull: "Todas as opera\xE7\xF5es",
    policyFullHelp: "Tamb\xE9m inclui entrada no terminal, decis\xF5es de aprova\xE7\xE3o e a\xE7\xF5es destrutivas.",
    parallelism: "Tarefas simult\xE2neas por host",
    save: "Salvar altera\xE7\xF5es",
    saving: "Salvando\u2026",
    discard: "Descartar",
    fixErrors: "Corrija os campos destacados para salvar.",
    staleTitle: "Configura\xE7\xF5es alteradas em outro lugar",
    staleBody: "A configura\xE7\xE3o salva mudou depois que voc\xEA come\xE7ou a editar. Mantenha suas altera\xE7\xF5es para sobrescrev\xEA-la ou carregue os valores salvos.",
    keepMine: "Manter minhas altera\xE7\xF5es",
    loadSaved: "Carregar valores salvos",
    cancel: "Cancelar",
    keyTitle: "Chave de API do Orca",
    keyDesc: "Use esta chave como token Bearer para o endpoint MCP acima. O Orca a armazena em Segredos.",
    copyKey: "Copiar chave de API",
    rotate: "Gerar nova chave",
    revoke: "Revogar",
    replaceTitle: "Usar sua pr\xF3pria chave",
    replaceLabel: "Nova chave",
    replaceHelp: "Use 32 bytes aleat\xF3rios ou mais codificados em base64url sem preenchimento.",
    replaceError: "Use 43\u2013128 letras, d\xEDgitos, hifens ou sublinhados.",
    replace: "Substituir chave",
    rotateTitle: "Gerar uma nova chave de API?",
    rotateBody: "A chave atual para de funcionar imediatamente e todas as concess\xF5es OAuth criadas com ela s\xE3o revogadas. Os clientes precisar\xE3o ser atualizados.",
    confirmRotate: "Gerar nova chave",
    revokeTitle: "Revogar a chave de API?",
    revokeBody: "Todos os clientes perdem o acesso e todas as concess\xF5es OAuth s\xE3o revogadas at\xE9 que voc\xEA gere ou defina uma nova chave.",
    confirmRevoke: "Revogar chave",
    replaceConfirmTitle: "Substituir a chave de API?",
    replaceConfirmBody: "A chave atual e todas as concess\xF5es OAuth criadas com ela param de funcionar imediatamente.",
    confirmReplace: "Substituir chave",
    working: "Processando\u2026",
    diagnostics: "Diagn\xF3sticos",
    noDiagnostics: "Nenhuma entrega de evento ainda.",
    ok: "Conclu\xEDdo",
    saved: "Configura\xE7\xF5es salvas",
    keyUpdated: "Chave de API atualizada",
    err: {
      timeout: "O processo do plugin n\xE3o respondeu a tempo. Suas altera\xE7\xF5es foram mantidas; tente novamente.",
      unavailable: "O processo do MCP Server for Orca n\xE3o est\xE1 em execu\xE7\xE3o. Verifique se o plugin est\xE1 ativado.",
      unknown_method: "Esta vers\xE3o do processo do plugin n\xE3o \xE9 compat\xEDvel com o painel de controle.",
      capability_denied: "O Orca negou a solicita\xE7\xE3o. Verifique as permiss\xF5es do plugin.",
      bad_reply: "O processo do plugin enviou uma resposta inesperada.",
      generic: "Falha na solicita\xE7\xE3o."
    },
    authNone: "Sem autentica\xE7\xE3o",
    keyRevoked: "Chave revogada",
    enableServer: "Ativar servidor MCP",
    pausedBody: "Conex\xF5es, tarefas na fila e entrega de eventos est\xE3o pausadas. Os agentes em execu\xE7\xE3o continuam.",
    tunnelAutoConnect: "Conecta automaticamente ao iniciar e tenta novamente ap\xF3s desconectar.",
    setUpTunnel: "Configurar t\xFAnel",
    tunnelSettings: "Configura\xE7\xF5es do t\xFAnel",
    finish3OAuth: "Selecione \u201COAuth\u201D e digite a chave de API do Orca em um navegador neste computador.",
    accessLimit: "Limite de acesso",
    authMode: "Autentica\xE7\xE3o do ChatGPT",
    authOAuth: "OAuth (experimental)",
    authOAuthHelp: "Autorize em um navegador neste computador usando a chave de API do Orca.",
    authNoneHelp: "O t\xFAnel se autentica no Orca. Os usu\xE1rios compartilham as permiss\xF5es salvas.",
    oauthLocalOnly: "A autoriza\xE7\xE3o no navegador deve acontecer neste computador.",
    needServerKey: "Inicie o servidor e gere uma chave de API primeiro.",
    setUpKey: "Configurar chave",
    queueHelp: "Tarefas extras aguardam na fila. Cada espa\xE7o de trabalho executa uma tarefa por vez.",
    openAiKeyElsewhere: "Digite as chaves da OpenAI nas configura\xE7\xF5es do t\xFAnel do ChatGPT.",
    activeJobs: { one: "{n} tarefa ativa", other: "{n} tarefas ativas", many: "{n} tarefas ativas" },
    pendingApprovals: {
      one: "{n} aprova\xE7\xE3o pendente",
      other: "{n} aprova\xE7\xF5es pendentes",
      many: "{n} aprova\xE7\xF5es pendentes"
    },
    selfTestOk: {
      one: "O servidor local est\xE1 funcionando. {n} ferramenta dispon\xEDvel com as permiss\xF5es atuais.",
      other: "O servidor local est\xE1 funcionando. {n} ferramentas dispon\xEDveis com as permiss\xF5es atuais.",
      many: "O servidor local est\xE1 funcionando. {n} ferramentas dispon\xEDveis com as permiss\xF5es atuais."
    }
  },
  auth: {
    title: "Autorizar MCP Server for Orca",
    heading: "Conectar ao MCP Server for Orca",
    returnTo: "Voltar para {client}",
    allowAccess: "Permitir acesso por 30 dias a {scopes} nos hosts e projetos configurados no Orca.",
    keyLabel: "Chave de API do Orca",
    button: "Autorizar conex\xE3o"
  }
};
var pt_default = catalog9;

// src/i18n/locales/ru.ts
var catalog10 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 MCP Server for Orca\u2026",
    loadFailed: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C\u0441\u044F \u043A \u0432\u043E\u0440\u043A\u0435\u0440\u0443 MCP Server for Orca",
    online: "\u0420\u0430\u0431\u043E\u0442\u0430\u0435\u0442",
    offline: "\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D",
    unsaved: "\u041D\u0435\u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F",
    keyActive: "\u0410\u043A\u0442\u0438\u0432\u0435\u043D",
    keyMissing: "\u041D\u0435 \u0437\u0430\u0434\u0430\u043D",
    refresh: "\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C",
    refreshing: "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435\u2026",
    test: "\u0417\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u0443\u044E \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443",
    testing: "\u041F\u0440\u043E\u0432\u0435\u0440\u043A\u0430\u2026",
    retry: "\u041F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440",
    restarting: "\u041F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u043A\u2026",
    copied: "\u0421\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D\u043E",
    copying: "\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435\u2026",
    // Tunnel
    tunnelTitle: "\u0422\u0443\u043D\u043D\u0435\u043B\u044C ChatGPT",
    tunnelDesc: "\u041F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 URL \u0438 VPN \u043D\u0435 \u0442\u0440\u0435\u0431\u0443\u044E\u0442\u0441\u044F.",
    tunnelOff: "\u041E\u0442\u043A\u043B\u044E\u0447\u0451\u043D",
    tunnelDownloading: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0441\u0440\u0435\u0434\u044B",
    tunnelStarting: "\u0417\u0430\u043F\u0443\u0441\u043A",
    tunnelReady: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D",
    tunnelError: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442 \u0432\u043D\u0438\u043C\u0430\u043D\u0438\u044F",
    openTunnels: "\u041F\u043E\u043B\u0443\u0447\u0438\u0442\u044C ID",
    tunnelId: "ID \u0442\u0443\u043D\u043D\u0435\u043B\u044F",
    tunnelIdError: "\u0412\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u043E\u043B\u043D\u044B\u0439 ID \u0438\u0437 OpenAI Tunnels.",
    step2Body: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \xABRestricted\xBB \u0441 \u043F\u0440\u0430\u0432\u0430\u043C\u0438 \xABRead\xBB \u0438 \xABUse\xBB \u0434\u043B\u044F \xABTunnels\xBB. \u0425\u0440\u0430\u043D\u0438\u0442\u0441\u044F \u0432 \u0421\u0435\u043A\u0440\u0435\u0442\u0430\u0445 Orca, \u043F\u043E\u043A\u0430 \u043D\u0435 \u0431\u0443\u0434\u0435\u0442 \u0437\u0430\u0431\u044B\u0442.",
    openKeys: "\u041F\u043E\u043B\u0443\u0447\u0438\u0442\u044C \u043A\u043B\u044E\u0447",
    runtimeKey: "API-\u043A\u043B\u044E\u0447 OpenAI",
    runtimeKeyError: "\u0412\u0441\u0442\u0430\u0432\u044C\u0442\u0435 API-\u043A\u043B\u044E\u0447 OpenAI, \u043D\u0430\u0447\u0438\u043D\u0430\u044E\u0449\u0438\u0439\u0441\u044F \u0441 sk-.",
    runtimeKeyAdmin: "\u041A\u043B\u044E\u0447\u0438 \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0430 \u043D\u0435 \u043F\u0440\u0438\u043D\u0438\u043C\u0430\u044E\u0442\u0441\u044F. \u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u043E\u0431\u044B\u0447\u043D\u044B\u0439 \u043A\u043B\u044E\u0447 \u043F\u0440\u043E\u0435\u043A\u0442\u0430.",
    runtimeKeyReuse: "\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u043F\u043E\u043F\u044B\u0442\u043A\u0443 \u0441 \u0443\u0436\u0435 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u043C\u044B\u043C \u043A\u043B\u044E\u0447\u043E\u043C.",
    step3Body: "Orca \u0441\u043A\u0430\u0447\u0430\u0435\u0442 \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442 \u0441\u0440\u0435\u0434\u0443 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F OpenAI. \u0412\u0441\u0435 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0438 \u0442\u0443\u043D\u043D\u0435\u043B\u044F \u043F\u043E\u043B\u0443\u0447\u0430\u044E\u0442 \u044D\u0442\u043E\u0442 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0434\u043E\u0441\u0442\u0443\u043F\u0430.",
    connect: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0442\u0443\u043D\u043D\u0435\u043B\u044C",
    connecting: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435\u2026",
    retryTunnel: "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",
    downloadingBody: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u043E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0439 \u0441\u0440\u0435\u0434\u044B \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u0442\u0443\u043D\u043D\u0435\u043B\u044F OpenAI\u2026",
    startingBody: "\u0417\u0430\u043F\u0443\u0441\u043A \u0441\u0440\u0435\u0434\u044B \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u0442\u0443\u043D\u043D\u0435\u043B\u044F\u2026",
    finishTitle: "\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0443 \u0432 ChatGPT",
    finish1: "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \xABPlugins\xBB \u0438 \u0432\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \xABAdd custom MCP server\xBB.",
    finish2: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \xABTunnel\xBB \u043A\u0430\u043A \u0441\u043F\u043E\u0441\u043E\u0431 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F \u0438 \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0442\u043E\u0442 \u0436\u0435 ID \u0442\u0443\u043D\u043D\u0435\u043B\u044F.",
    finish3: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \xABNo authentication\xBB. \u0422\u0443\u043D\u043D\u0435\u043B\u044C \u0441\u0430\u043C \u043F\u0440\u043E\u0445\u043E\u0434\u0438\u0442 \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u044E \u0432 Orca.",
    finishNote: "\u0412\u0441\u0435, \u0443 \u043A\u043E\u0433\u043E \u0435\u0441\u0442\u044C \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u044D\u0442\u043E\u043C\u0443 \u0442\u0443\u043D\u043D\u0435\u043B\u044E, \u0440\u0430\u0431\u043E\u0442\u0430\u044E\u0442 \u0441 \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u043F\u043E\u043B\u0438\u0442\u0438\u043A\u043E\u0439 Orca:",
    copyId: "\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C ID",
    disconnect: "\u0417\u0430\u0431\u044B\u0442\u044C \u0443\u0447\u0451\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435",
    disconnecting: "\u041E\u0442\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435\u2026",
    stopTitle: "\u0417\u0430\u0431\u044B\u0442\u044C \u0443\u0447\u0451\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0442\u0443\u043D\u043D\u0435\u043B\u044F?",
    stopBody: "ChatGPT \u043F\u043E\u0442\u0435\u0440\u044F\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F \u0447\u0435\u0440\u0435\u0437 \u044D\u0442\u043E\u0442 \u0442\u0443\u043D\u043D\u0435\u043B\u044C, \u0430 Orca \u0437\u0430\u0431\u0443\u0434\u0435\u0442 \u043A\u043B\u044E\u0447 \u0441\u0440\u0435\u0434\u044B \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F. \u0414\u043B\u044F \u043F\u043E\u0432\u0442\u043E\u0440\u043D\u043E\u0433\u043E \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F \u0441\u043D\u043E\u0432\u0430 \u043F\u043E\u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043A\u043B\u044E\u0447.",
    confirmStop: "\u0417\u0430\u0431\u044B\u0442\u044C",
    // Other clients
    connectTitle: "\u041A\u043E\u043D\u0435\u0447\u043D\u0430\u044F \u0442\u043E\u0447\u043A\u0430 MCP",
    noEndpoints: "\u0421 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u043C\u0438 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u043C\u0438 \u043D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0445 \u043A\u043E\u043D\u0435\u0447\u043D\u044B\u0445 \u0442\u043E\u0447\u0435\u043A.",
    copyUrl: "\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C URL",
    kind: { local: "\u042D\u0442\u043E\u0442 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440", lan: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0435\u0442\u044C", vpn: "VPN", internet: "\u0418\u043D\u0442\u0435\u0440\u043D\u0435\u0442" },
    networkTitle: "\u0421\u0435\u0442\u044C",
    networkDesc: "\u0414\u043E\u0441\u0442\u0443\u043F \u0441 \u044D\u0442\u043E\u0433\u043E \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0430 \u0438 \u0438\u0437 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u0439 \u0441\u0435\u0442\u0438 \u0432\u0441\u0435\u0433\u0434\u0430 \u0432\u043A\u043B\u044E\u0447\u0451\u043D.",
    port: "\u041F\u043E\u0440\u0442",
    portError: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0446\u0435\u043B\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u043E\u0442 1024 \u0434\u043E 65535.",
    vpn: "\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C VPN",
    internet: "\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C \u0418\u043D\u0442\u0435\u0440\u043D\u0435\u0442",
    internetHelp: "\u0414\u043B\u044F \u0432\u0430\u0448\u0435\u0433\u043E \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0433\u043E \u043E\u0431\u0440\u0430\u0442\u043D\u043E\u0433\u043E HTTPS-\u043F\u0440\u043E\u043A\u0441\u0438. \u0414\u043B\u044F \u0442\u0443\u043D\u043D\u0435\u043B\u044F ChatGPT \u043D\u0435 \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F. \u0421\u0430\u043C \u043F\u043E \u0441\u0435\u0431\u0435 \u044D\u0442\u043E\u0442 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u0441\u043E\u0437\u0434\u0430\u0451\u0442 \u0442\u0443\u043D\u043D\u0435\u043B\u044C \u0438 \u043D\u0435 \u0434\u043E\u0431\u0430\u0432\u043B\u044F\u0435\u0442 \u0437\u0430\u043F\u0438\u0441\u044C DNS.",
    origin: "\u041F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 HTTPS-\u0430\u0434\u0440\u0435\u0441",
    originHelp: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, https://orca.example.org, \u0431\u0435\u0437 /mcp.",
    originError: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 https://host \u0438\u043B\u0438 https://host:port \u0431\u0435\u0437 \u043F\u0443\u0442\u0438, \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u043E\u0432 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u0438 \u0443\u0447\u0451\u0442\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445.",
    originRequired: "\u0414\u043B\u044F \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0438\u0437 \u0418\u043D\u0442\u0435\u0440\u043D\u0435\u0442\u0430 \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 HTTPS-\u0430\u0434\u0440\u0435\u0441.",
    proxy: "IP \u0434\u043E\u0432\u0435\u0440\u0435\u043D\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u043A\u0441\u0438",
    proxyHelp: "\u041D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E. \u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 Forwarded \u0443\u0447\u0438\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u0441 \u044D\u0442\u043E\u0433\u043E \u0430\u0434\u0440\u0435\u0441\u0430. \u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0435\u0441\u043B\u0438 \u043F\u0440\u043E\u043A\u0441\u0438 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u043D\u0430 \u044D\u0442\u043E\u043C \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435.",
    proxyError: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043E\u0434\u0438\u043D IPv4- \u0438\u043B\u0438 IPv6-\u0430\u0434\u0440\u0435\u0441.",
    accessTitle: "\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F",
    policy: "\u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u0434\u043E\u0441\u0442\u0443\u043F\u0430",
    policyRead: "\u0422\u043E\u043B\u044C\u043A\u043E \u0447\u0442\u0435\u043D\u0438\u0435",
    policyReadHelp: "\u041F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432, \u0440\u0430\u0431\u043E\u0447\u0438\u0445 \u043F\u0440\u043E\u0441\u0442\u0440\u0430\u043D\u0441\u0442\u0432, \u0441\u0435\u0441\u0441\u0438\u0439, \u0437\u0430\u0434\u0430\u0447 \u0438 \u0441\u043E\u0431\u044B\u0442\u0438\u0439.",
    policyDispatch: "\u0427\u0442\u0435\u043D\u0438\u0435 \u0438 \u0437\u0430\u043F\u0443\u0441\u043A",
    policyDispatchHelp: "\u041A\u043B\u0438\u0435\u043D\u0442\u044B \u043C\u043E\u0433\u0443\u0442 \u0438\u0437\u043C\u0435\u043D\u044F\u0442\u044C \u0440\u0430\u0431\u043E\u0447\u0438\u0435 \u043F\u0440\u043E\u0441\u0442\u0440\u0430\u043D\u0441\u0442\u0432\u0430 \u0438 \u0437\u0430\u043F\u0443\u0441\u043A\u0430\u0442\u044C \u0430\u0433\u0435\u043D\u0442\u043E\u0432, \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u044E\u0449\u0438\u0445 \u0444\u0430\u0439\u043B\u044B.",
    policyFull: "\u0412\u0441\u0435 \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0438",
    policyFullHelp: "\u0422\u0430\u043A\u0436\u0435 \u0432\u0432\u043E\u0434 \u0432 \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B, \u0440\u0435\u0448\u0435\u043D\u0438\u044F \u043F\u043E \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u044F\u043C \u0438 \u0440\u0430\u0437\u0440\u0443\u0448\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F.",
    parallelism: "\u041E\u0434\u043D\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0445 \u0437\u0430\u0434\u0430\u0447 \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440",
    save: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F",
    saving: "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435\u2026",
    discard: "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F",
    fixErrors: "\u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u043D\u044B\u0435 \u043F\u043E\u043B\u044F, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C.",
    staleTitle: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u044B \u0432 \u0434\u0440\u0443\u0433\u043E\u043C \u043C\u0435\u0441\u0442\u0435",
    staleBody: "\u0421\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u0430\u044F \u043A\u043E\u043D\u0444\u0438\u0433\u0443\u0440\u0430\u0446\u0438\u044F \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C \u043F\u043E\u0441\u043B\u0435 \u0442\u043E\u0433\u043E, \u043A\u0430\u043A \u0432\u044B \u043D\u0430\u0447\u0430\u043B\u0438 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435. \u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0441\u0432\u043E\u0438 \u043F\u0440\u0430\u0432\u043A\u0438, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0438\u0445 \u043F\u043E\u0432\u0435\u0440\u0445 \u043D\u0435\u0451, \u0438\u043B\u0438 \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F.",
    keepMine: "\u041E\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u043C\u043E\u0438 \u043F\u0440\u0430\u0432\u043A\u0438",
    loadSaved: "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435",
    cancel: "\u041E\u0442\u043C\u0435\u043D\u0430",
    keyTitle: "API-\u043A\u043B\u044E\u0447 Orca",
    keyDesc: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u044D\u0442\u043E\u0442 \u043A\u043B\u044E\u0447 \u043A\u0430\u043A Bearer-\u0442\u043E\u043A\u0435\u043D \u0434\u043B\u044F \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u043E\u0439 \u0432\u044B\u0448\u0435 \u043A\u043E\u043D\u0435\u0447\u043D\u043E\u0439 \u0442\u043E\u0447\u043A\u0438 MCP. Orca \u0445\u0440\u0430\u043D\u0438\u0442 \u0435\u0433\u043E \u0432 \u0421\u0435\u043A\u0440\u0435\u0442\u0430\u0445.",
    copyKey: "\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C API-\u043A\u043B\u044E\u0447",
    rotate: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043D\u043E\u0432\u044B\u0439 \u043A\u043B\u044E\u0447",
    revoke: "\u041E\u0442\u043E\u0437\u0432\u0430\u0442\u044C",
    replaceTitle: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u044C \u0441\u0432\u043E\u0439 \u043A\u043B\u044E\u0447",
    replaceLabel: "\u041A\u043B\u044E\u0447 \u0434\u043B\u044F \u0437\u0430\u043C\u0435\u043D\u044B",
    replaceHelp: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u043D\u0435 \u043C\u0435\u043D\u0435\u0435 32 \u0441\u043B\u0443\u0447\u0430\u0439\u043D\u044B\u0445 \u0431\u0430\u0439\u0442 \u0432 \u043A\u043E\u0434\u0438\u0440\u043E\u0432\u043A\u0435 base64url \u0431\u0435\u0437 \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F.",
    replaceError: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u043E\u0442 43 \u0434\u043E 128 \u0431\u0443\u043A\u0432, \u0446\u0438\u0444\u0440, \u0434\u0435\u0444\u0438\u0441\u043E\u0432 \u0438\u043B\u0438 \u0437\u043D\u0430\u043A\u043E\u0432 \u043F\u043E\u0434\u0447\u0451\u0440\u043A\u0438\u0432\u0430\u043D\u0438\u044F.",
    replace: "\u0417\u0430\u043C\u0435\u043D\u0438\u0442\u044C \u043A\u043B\u044E\u0447",
    rotateTitle: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043D\u043E\u0432\u044B\u0439 API-\u043A\u043B\u044E\u0447?",
    rotateBody: "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043A\u043B\u044E\u0447 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u043D\u0435\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C \u043D\u0435\u043C\u0435\u0434\u043B\u0435\u043D\u043D\u043E, \u0430 \u0432\u0441\u0435 \u0432\u044B\u0434\u0430\u043D\u043D\u044B\u0435 \u0441 \u043D\u0438\u043C \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F OAuth \u0431\u0443\u0434\u0443\u0442 \u043E\u0442\u043E\u0437\u0432\u0430\u043D\u044B. \u041A\u043B\u0438\u0435\u043D\u0442\u044B \u043F\u043E\u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C.",
    confirmRotate: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043D\u043E\u0432\u044B\u0439 \u043A\u043B\u044E\u0447",
    revokeTitle: "\u041E\u0442\u043E\u0437\u0432\u0430\u0442\u044C API-\u043A\u043B\u044E\u0447?",
    revokeBody: "\u0412\u0441\u0435 \u043A\u043B\u0438\u0435\u043D\u0442\u044B \u043F\u043E\u0442\u0435\u0440\u044F\u044E\u0442 \u0434\u043E\u0441\u0442\u0443\u043F, \u0430 \u0432\u0441\u0435 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F OAuth \u0431\u0443\u0434\u0443\u0442 \u043E\u0442\u043E\u0437\u0432\u0430\u043D\u044B, \u043F\u043E\u043A\u0430 \u0432\u044B \u043D\u0435 \u0441\u043E\u0437\u0434\u0430\u0434\u0438\u0442\u0435 \u0438\u043B\u0438 \u043D\u0435 \u0437\u0430\u0434\u0430\u0434\u0438\u0442\u0435 \u043D\u043E\u0432\u044B\u0439 \u043A\u043B\u044E\u0447.",
    confirmRevoke: "\u041E\u0442\u043E\u0437\u0432\u0430\u0442\u044C \u043A\u043B\u044E\u0447",
    replaceConfirmTitle: "\u0417\u0430\u043C\u0435\u043D\u0438\u0442\u044C API-\u043A\u043B\u044E\u0447?",
    replaceConfirmBody: "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043A\u043B\u044E\u0447 \u0438 \u0432\u0441\u0435 \u0432\u044B\u0434\u0430\u043D\u043D\u044B\u0435 \u0441 \u043D\u0438\u043C \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F OAuth \u043D\u0435\u043C\u0435\u0434\u043B\u0435\u043D\u043D\u043E \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u043D\u0443\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C.",
    confirmReplace: "\u0417\u0430\u043C\u0435\u043D\u0438\u0442\u044C \u043A\u043B\u044E\u0447",
    working: "\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435\u2026",
    diagnostics: "\u0414\u0438\u0430\u0433\u043D\u043E\u0441\u0442\u0438\u043A\u0430",
    noDiagnostics: "\u0421\u043E\u0431\u044B\u0442\u0438\u044F \u0435\u0449\u0451 \u043D\u0435 \u0434\u043E\u0441\u0442\u0430\u0432\u043B\u044F\u043B\u0438\u0441\u044C.",
    ok: "\u0413\u043E\u0442\u043E\u0432\u043E",
    saved: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B",
    keyUpdated: "API-\u043A\u043B\u044E\u0447 \u043E\u0431\u043D\u043E\u0432\u043B\u0451\u043D",
    err: {
      timeout: "\u0412\u043E\u0440\u043A\u0435\u0440 \u043D\u0435 \u043E\u0442\u0432\u0435\u0442\u0438\u043B \u0432\u043E\u0432\u0440\u0435\u043C\u044F. \u0412\u0430\u0448\u0438 \u043F\u0440\u0430\u0432\u043A\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B; \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0441\u043D\u043E\u0432\u0430.",
      unavailable: "\u0412\u043E\u0440\u043A\u0435\u0440 MCP Server for Orca \u043D\u0435 \u0437\u0430\u043F\u0443\u0449\u0435\u043D. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0432\u043A\u043B\u044E\u0447\u0451\u043D \u043B\u0438 \u043F\u043B\u0430\u0433\u0438\u043D.",
      unknown_method: "\u042D\u0442\u0430 \u0432\u0435\u0440\u0441\u0438\u044F \u0432\u043E\u0440\u043A\u0435\u0440\u0430 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u043F\u0430\u043D\u0435\u043B\u044C \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F.",
      capability_denied: "Orca \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B\u0430 \u0437\u0430\u043F\u0440\u043E\u0441. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F \u043F\u043B\u0430\u0433\u0438\u043D\u0430.",
      bad_reply: "\u0412\u043E\u0440\u043A\u0435\u0440 \u0432\u0435\u0440\u043D\u0443\u043B \u043D\u0435\u043E\u0436\u0438\u0434\u0430\u043D\u043D\u044B\u0439 \u043E\u0442\u0432\u0435\u0442.",
      generic: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u0437\u0430\u043F\u0440\u043E\u0441."
    },
    authNone: "\u0411\u0435\u0437 \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u0438",
    keyRevoked: "\u041A\u043B\u044E\u0447 \u043E\u0442\u043E\u0437\u0432\u0430\u043D",
    enableServer: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C MCP-\u0441\u0435\u0440\u0432\u0435\u0440",
    pausedBody: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F, \u0437\u0430\u0434\u0430\u0447\u0438 \u0432 \u043E\u0447\u0435\u0440\u0435\u0434\u0438 \u0438 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0430 \u0441\u043E\u0431\u044B\u0442\u0438\u0439 \u043F\u0440\u0438\u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u044B. \u0417\u0430\u043F\u0443\u0449\u0435\u043D\u043D\u044B\u0435 \u0430\u0433\u0435\u043D\u0442\u044B \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u044E\u0442 \u0440\u0430\u0431\u043E\u0442\u0443.",
    tunnelAutoConnect: "\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F \u043F\u0440\u0438 \u0437\u0430\u043F\u0443\u0441\u043A\u0435 \u0438 \u043F\u0435\u0440\u0435\u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F \u043F\u043E\u0441\u043B\u0435 \u043E\u0431\u0440\u044B\u0432\u0430.",
    setUpTunnel: "\u041D\u0430\u0441\u0442\u0440\u043E\u0438\u0442\u044C \u0442\u0443\u043D\u043D\u0435\u043B\u044C",
    tunnelSettings: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0442\u0443\u043D\u043D\u0435\u043B\u044F",
    finish3OAuth: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \xABOAuth\xBB \u0438 \u0432\u0432\u0435\u0434\u0438\u0442\u0435 API-\u043A\u043B\u044E\u0447 Orca \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435 \u043D\u0430 \u044D\u0442\u043E\u043C \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435.",
    accessLimit: "\u041E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D\u0438\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u0430",
    authMode: "\u0410\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u044F ChatGPT",
    authOAuth: "OAuth (\u044D\u043A\u0441\u043F\u0435\u0440\u0438\u043C\u0435\u043D\u0442\u0430\u043B\u044C\u043D\u043E)",
    authOAuthHelp: "\u0410\u0432\u0442\u043E\u0440\u0438\u0437\u0443\u0439\u0442\u0435\u0441\u044C \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435 \u043D\u0430 \u044D\u0442\u043E\u043C \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435 \u0441 \u043F\u043E\u043C\u043E\u0449\u044C\u044E API-\u043A\u043B\u044E\u0447\u0430 Orca.",
    authNoneHelp: "\u0422\u0443\u043D\u043D\u0435\u043B\u044C \u0441\u0430\u043C \u043F\u0440\u043E\u0445\u043E\u0434\u0438\u0442 \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u044E \u0432 Orca. \u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0438 \u0441\u043E\u0432\u043C\u0435\u0441\u0442\u043D\u043E \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u044E\u0442 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F.",
    oauthLocalOnly: "\u0410\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435 \u0434\u043E\u043B\u0436\u043D\u0430 \u0432\u044B\u043F\u043E\u043B\u043D\u044F\u0442\u044C\u0441\u044F \u043D\u0430 \u044D\u0442\u043E\u043C \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435.",
    needServerKey: "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u0435 \u0441\u0435\u0440\u0432\u0435\u0440 \u0438 \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 API-\u043A\u043B\u044E\u0447.",
    setUpKey: "\u041D\u0430\u0441\u0442\u0440\u043E\u0438\u0442\u044C \u043A\u043B\u044E\u0447",
    queueHelp: "\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0432\u0441\u0442\u0430\u044E\u0442 \u0432 \u043E\u0447\u0435\u0440\u0435\u0434\u044C. \u0412 \u043A\u0430\u0436\u0434\u043E\u043C \u0440\u0430\u0431\u043E\u0447\u0435\u043C \u043F\u0440\u043E\u0441\u0442\u0440\u0430\u043D\u0441\u0442\u0432\u0435 \u043E\u0434\u043D\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u0432\u044B\u043F\u043E\u043B\u043D\u044F\u0435\u0442\u0441\u044F \u043E\u0434\u043D\u0430 \u0437\u0430\u0434\u0430\u0447\u0430.",
    openAiKeyElsewhere: "\u041A\u043B\u044E\u0447\u0438 OpenAI \u0432\u0432\u043E\u0434\u044F\u0442\u0441\u044F \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u0442\u0443\u043D\u043D\u0435\u043B\u044F ChatGPT.",
    activeJobs: {
      one: "{n} \u0430\u043A\u0442\u0438\u0432\u043D\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430",
      few: "{n} \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438",
      many: "{n} \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0437\u0430\u0434\u0430\u0447",
      other: "{n} \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0437\u0430\u0434\u0430\u0447"
    },
    pendingApprovals: {
      one: "{n} \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u0435 \u0432 \u043E\u0436\u0438\u0434\u0430\u043D\u0438\u0438",
      few: "{n} \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u044F \u0432 \u043E\u0436\u0438\u0434\u0430\u043D\u0438\u0438",
      many: "{n} \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u0439 \u0432 \u043E\u0436\u0438\u0434\u0430\u043D\u0438\u0438",
      other: "{n} \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u0439 \u0432 \u043E\u0436\u0438\u0434\u0430\u043D\u0438\u0438"
    },
    selfTestOk: {
      one: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442. \u0421 \u0442\u0435\u043A\u0443\u0449\u0438\u043C\u0438 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F\u043C\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D {n} \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442.",
      few: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442. \u0421 \u0442\u0435\u043A\u0443\u0449\u0438\u043C\u0438 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F\u043C\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B {n} \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0430.",
      many: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442. \u0421 \u0442\u0435\u043A\u0443\u0449\u0438\u043C\u0438 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F\u043C\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E {n} \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432.",
      other: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442. \u0421 \u0442\u0435\u043A\u0443\u0449\u0438\u043C\u0438 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F\u043C\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E {n} \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432."
    }
  },
  auth: {
    title: "\u0410\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F MCP Server for Orca",
    heading: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435 \u043A MCP Server for Orca",
    returnTo: "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F \u043A {client}",
    allowAccess: "\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C \u043D\u0430 30 \u0434\u043D\u0435\u0439 \u0434\u043E\u0441\u0442\u0443\u043F ({scopes}) \u043A \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u043C \u0432 Orca \u0441\u0435\u0440\u0432\u0435\u0440\u0430\u043C \u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430\u043C.",
    keyLabel: "API-\u043A\u043B\u044E\u0447 Orca",
    button: "\u0410\u0432\u0442\u043E\u0440\u0438\u0437\u043E\u0432\u0430\u0442\u044C \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435"
  }
};
var ru_default = catalog10;

// src/i18n/locales/tr.ts
var catalog11 = {
  panel: {
    title: "MCP Server for Orca",
    loading: "MCP Server for Orca y\xFCkleniyor\u2026",
    loadFailed: "MCP Server for Orca arka plan i\u015Flemine ula\u015F\u0131lamad\u0131",
    online: "\xC7al\u0131\u015F\u0131yor",
    offline: "Durduruldu",
    unsaved: "Kaydedilmemi\u015F de\u011Fi\u015Fiklikler",
    keyActive: "Etkin",
    keyMissing: "Ayarlanmad\u0131",
    refresh: "Yenile",
    refreshing: "Yenileniyor\u2026",
    test: "Yerel sunucuyu test et",
    testing: "Test ediliyor\u2026",
    retry: "Sunucuyu yeniden ba\u015Flat",
    restarting: "Yeniden ba\u015Flat\u0131l\u0131yor\u2026",
    copied: "Kopyaland\u0131",
    copying: "Kopyalan\u0131yor\u2026",
    // Tunnel
    tunnelTitle: "ChatGPT T\xFCneli",
    tunnelDesc: "Genel URL veya VPN gerekmez.",
    tunnelOff: "Kapal\u0131",
    tunnelDownloading: "\xC7al\u0131\u015Fma zaman\u0131 indiriliyor",
    tunnelStarting: "Ba\u015Flat\u0131l\u0131yor",
    tunnelReady: "Ba\u011Fland\u0131",
    tunnelError: "Dikkat gerekiyor",
    openTunnels: "Kimli\u011Fi al",
    tunnelId: "T\xFCnel kimli\u011Fi",
    tunnelIdError: "OpenAI Tunnels\u2019daki tam kimli\u011Fi yap\u0131\u015Ft\u0131r\u0131n.",
    step2Body: "\u201CTunnels\u201D i\xE7in \u201CRead\u201D ve \u201CUse\u201D izinleriyle \u201CRestricted\u201D se\xE7ene\u011Fini belirleyin. Unutulana kadar Orca Gizli bilgiler b\xF6l\xFCm\xFCnde saklan\u0131r.",
    openKeys: "Anahtar al",
    runtimeKey: "OpenAI API anahtar\u0131",
    runtimeKeyError: "sk- ile ba\u015Flayan bir OpenAI API anahtar\u0131 yap\u0131\u015Ft\u0131r\u0131n.",
    runtimeKeyAdmin: "Y\xF6netici anahtarlar\u0131 kabul edilmez. Standart bir proje anahtar\u0131 kullan\u0131n.",
    runtimeKeyReuse: "Kullan\u0131mdaki anahtarla yeniden denemek i\xE7in bo\u015F b\u0131rak\u0131n.",
    step3Body: "Orca, OpenAI \xE7al\u0131\u015Fma zaman\u0131n\u0131 indirir ve do\u011Frular. T\xFCm t\xFCnel kullan\u0131c\u0131lar\u0131 bu eri\u015Fim d\xFCzeyini payla\u015F\u0131r.",
    connect: "T\xFCnele ba\u011Flan",
    connecting: "Ba\u011Flan\u0131yor\u2026",
    retryTunnel: "Yeniden dene",
    downloadingBody: "Resmi OpenAI t\xFCnel \xE7al\u0131\u015Fma zaman\u0131 indiriliyor ve do\u011Frulan\u0131yor\u2026",
    startingBody: "T\xFCnel \xE7al\u0131\u015Fma zaman\u0131 ba\u015Flat\u0131l\u0131yor\u2026",
    finishTitle: "ChatGPT\u2019de tamamlay\u0131n",
    finish1: "\u201CPlugins\u201D b\xF6l\xFCm\xFCn\xFC a\xE7\u0131n ve \u201CAdd custom MCP server\u201D \xF6\u011Fesini se\xE7in.",
    finish2: "Ba\u011Flant\u0131 olarak \u201CTunnel\u201D \xF6\u011Fesini se\xE7in ve ayn\u0131 t\xFCnel kimli\u011Fini yap\u0131\u015Ft\u0131r\u0131n.",
    finish3: "\u201CNo authentication\u201D \xF6\u011Fesini se\xE7in. T\xFCnel, Orca ile kimlik do\u011Frulamas\u0131n\u0131 kendisi yapar.",
    finishNote: "Bu t\xFCneli kullanabilen herkes mevcut Orca ilkesiyle eri\u015Fimi payla\u015F\u0131r:",
    copyId: "Kimli\u011Fi kopyala",
    disconnect: "Kimlik bilgilerini unut",
    disconnecting: "Ba\u011Flant\u0131 kesiliyor\u2026",
    stopTitle: "T\xFCnel kimlik bilgileri unutulsun mu?",
    stopBody: "ChatGPT bu t\xFCnel \xFCzerinden eri\u015Fimini kaybeder ve Orca \xE7al\u0131\u015Fma zaman\u0131 anahtar\u0131n\u0131 unutur. Yeniden ba\u011Flanmak i\xE7in tekrar bir anahtar gerekir.",
    confirmStop: "Unut",
    // Other clients
    connectTitle: "MCP u\xE7 noktas\u0131",
    noEndpoints: "Kaydedilen ayarlarla eri\u015Filebilen u\xE7 nokta yok.",
    copyUrl: "URL\u2019yi kopyala",
    kind: { local: "Bu bilgisayar", lan: "LAN", vpn: "VPN", internet: "\u0130nternet" },
    networkTitle: "A\u011F",
    networkDesc: "Yerel ve LAN eri\u015Fimi her zaman a\xE7\u0131kt\u0131r.",
    port: "Port",
    portError: "1024 ile 65535 aras\u0131nda bir tam say\u0131 girin.",
    vpn: "VPN\u2019e izin ver",
    internet: "\u0130nternete izin ver",
    internetHelp: "Kendi HTTPS ters proxy\u2019niz i\xE7indir. ChatGPT t\xFCneli i\xE7in gerekmez. Bu se\xE7enek tek ba\u015F\u0131na t\xFCnel veya DNS kayd\u0131 olu\u015Fturmaz.",
    origin: "Genel HTTPS kayna\u011F\u0131",
    originHelp: "\xD6rne\u011Fin /mcp olmadan https://orca.example.org.",
    originError: "Yol, sorgu veya kimlik bilgisi olmadan https://host ya da https://host:port kullan\u0131n.",
    originRequired: "\u0130nternet eri\u015Fimi i\xE7in genel bir HTTPS kayna\u011F\u0131 gerekir.",
    proxy: "G\xFCvenilen proxy IP\u2019si",
    proxyHelp: "\u0130ste\u011Fe ba\u011Fl\u0131. \u0130letilen (Forwarded) ba\u015Fl\u0131klar yaln\u0131zca bu adresten kabul edilir. Proxy bu bilgisayardaysa bo\u015F b\u0131rak\u0131n.",
    proxyError: "Tek bir IPv4 veya IPv6 adresi girin.",
    accessTitle: "\u0130zinler",
    policy: "Eri\u015Fim ilkesi",
    policyRead: "Salt okunur",
    policyReadHelp: "Sunucular\u0131, \xE7al\u0131\u015Fma alanlar\u0131n\u0131, oturumlar\u0131, i\u015Fleri ve olaylar\u0131 listeler.",
    policyDispatch: "Okuma ve \xE7al\u0131\u015Ft\u0131rma",
    policyDispatchHelp: "\u0130stemciler \xE7al\u0131\u015Fma alanlar\u0131n\u0131 de\u011Fi\u015Ftirebilir ve dosya d\xFCzenleyen ajanlar \xE7al\u0131\u015Ft\u0131rabilir.",
    policyFull: "T\xFCm i\u015Flemler",
    policyFullHelp: "Ayr\u0131ca terminal giri\u015Fi, onay kararlar\u0131 ve y\u0131k\u0131c\u0131 eylemler.",
    parallelism: "Sunucu ba\u015F\u0131na e\u015Fzamanl\u0131 i\u015F",
    save: "De\u011Fi\u015Fiklikleri kaydet",
    saving: "Kaydediliyor\u2026",
    discard: "Geri al",
    fixErrors: "Kaydetmek i\xE7in vurgulanan alanlar\u0131 d\xFCzeltin.",
    staleTitle: "Ayarlar ba\u015Fka bir yerde de\u011Fi\u015Fti",
    staleBody: "Siz d\xFCzenlemeye ba\u015Flad\u0131ktan sonra kay\u0131tl\u0131 yap\u0131land\u0131rma de\u011Fi\u015Fti. \xDCzerine yazmak i\xE7in d\xFCzenlemelerinizi koruyun veya kay\u0131tl\u0131 de\u011Ferleri y\xFCkleyin.",
    keepMine: "D\xFCzenlemelerimi koru",
    loadSaved: "Kay\u0131tl\u0131 de\u011Ferleri y\xFCkle",
    cancel: "\u0130ptal",
    keyTitle: "Orca API anahtar\u0131",
    keyDesc: "Bu anahtar\u0131 yukar\u0131daki MCP u\xE7 noktas\u0131 i\xE7in Bearer belirteci olarak kullan\u0131n. Orca bunu Gizli bilgiler b\xF6l\xFCm\xFCnde saklar.",
    copyKey: "API anahtar\u0131n\u0131 kopyala",
    rotate: "Yeni anahtar olu\u015Ftur",
    revoke: "\u0130ptal et",
    replaceTitle: "Kendi anahtar\u0131n\u0131z\u0131 kullan\u0131n",
    replaceLabel: "Yeni anahtar",
    replaceHelp: "Dolgusuz base64url olarak kodlanm\u0131\u015F en az 32 rastgele bayt kullan\u0131n.",
    replaceError: "43\u2013128 harf, rakam, tire veya alt \xE7izgi kullan\u0131n.",
    replace: "Anahtar\u0131 de\u011Fi\u015Ftir",
    rotateTitle: "Yeni API anahtar\u0131 olu\u015Fturulsun mu?",
    rotateBody: "Mevcut anahtar hemen \xE7al\u0131\u015Fmay\u0131 durdurur ve onunla verilen t\xFCm OAuth izinleri iptal edilir. \u0130stemcilerin g\xFCncellenmesi gerekir.",
    confirmRotate: "Yeni anahtar olu\u015Ftur",
    revokeTitle: "API anahtar\u0131 iptal edilsin mi?",
    revokeBody: "Yeni bir anahtar olu\u015Fturana veya ayarlayana kadar t\xFCm istemciler eri\u015Fimini kaybeder ve t\xFCm OAuth izinleri iptal edilir.",
    confirmRevoke: "Anahtar\u0131 iptal et",
    replaceConfirmTitle: "API anahtar\u0131 de\u011Fi\u015Ftirilsin mi?",
    replaceConfirmBody: "Mevcut anahtar ve onunla verilen t\xFCm OAuth izinleri hemen \xE7al\u0131\u015Fmay\u0131 durdurur.",
    confirmReplace: "Anahtar\u0131 de\u011Fi\u015Ftir",
    working: "\u0130\u015Fleniyor\u2026",
    diagnostics: "Tan\u0131lama",
    noDiagnostics: "Hen\xFCz olay teslimi yok.",
    ok: "Tamamland\u0131",
    saved: "Ayarlar kaydedildi",
    keyUpdated: "API anahtar\u0131 g\xFCncellendi",
    err: {
      timeout: "Arka plan i\u015Flemi zaman\u0131nda yan\u0131t vermedi. D\xFCzenlemeleriniz korundu; yeniden deneyin.",
      unavailable: "MCP Server for Orca arka plan i\u015Flemi \xE7al\u0131\u015Fm\u0131yor. Eklentinin etkin oldu\u011Funu kontrol edin.",
      unknown_method: "Arka plan i\u015Fleminin bu s\xFCr\xFCm\xFC kontrol panelini desteklemiyor.",
      capability_denied: "Orca iste\u011Fi reddetti. Eklenti izinlerini kontrol edin.",
      bad_reply: "Arka plan i\u015Flemi beklenmeyen bir yan\u0131t g\xF6nderdi.",
      generic: "\u0130stek ba\u015Far\u0131s\u0131z oldu."
    },
    authNone: "Kimlik do\u011Frulama yok",
    keyRevoked: "Anahtar iptal edildi",
    enableServer: "MCP sunucusunu etkinle\u015Ftir",
    pausedBody: "Ba\u011Flant\u0131lar, s\u0131radaki i\u015Fler ve olay teslimi duraklat\u0131ld\u0131. \xC7al\u0131\u015Fan ajanlar devam eder.",
    tunnelAutoConnect: "Ba\u015Flang\u0131\xE7ta otomatik ba\u011Flan\u0131r ve ba\u011Flant\u0131 kesilirse yeniden dener.",
    setUpTunnel: "T\xFCneli kur",
    tunnelSettings: "T\xFCnel ayarlar\u0131",
    finish3OAuth: "\u201COAuth\u201D \xF6\u011Fesini se\xE7in ve bu bilgisayardaki taray\u0131c\u0131da Orca API anahtar\u0131n\u0131 girin.",
    accessLimit: "Eri\u015Fim s\u0131n\u0131r\u0131",
    authMode: "ChatGPT kimlik do\u011Frulamas\u0131",
    authOAuth: "OAuth (deneysel)",
    authOAuthHelp: "Orca API anahtar\u0131n\u0131 kullanarak bu bilgisayardaki taray\u0131c\u0131da yetkilendirin.",
    authNoneHelp: "T\xFCnel, Orca ile kimlik do\u011Frulamas\u0131n\u0131 kendisi yapar. Kullan\u0131c\u0131lar kay\u0131tl\u0131 izinleri payla\u015F\u0131r.",
    oauthLocalOnly: "Taray\u0131c\u0131 yetkilendirmesi bu bilgisayarda yap\u0131lmal\u0131d\u0131r.",
    needServerKey: "\xD6nce sunucuyu ba\u015Flat\u0131n ve bir API anahtar\u0131 olu\u015Fturun.",
    setUpKey: "Anahtar\u0131 ayarla",
    queueHelp: "Fazla i\u015Fler s\u0131rada bekler. Her \xE7al\u0131\u015Fma alan\u0131 ayn\u0131 anda tek bir i\u015F \xE7al\u0131\u015Ft\u0131r\u0131r.",
    openAiKeyElsewhere: "OpenAI anahtarlar\u0131n\u0131 ChatGPT T\xFCneli ayarlar\u0131na girin.",
    activeJobs: { one: "{n} etkin i\u015F", other: "{n} etkin i\u015F" },
    pendingApprovals: { one: "{n} bekleyen onay", other: "{n} bekleyen onay" },
    selfTestOk: {
      one: "Yerel sunucu \xE7al\u0131\u015F\u0131yor. Mevcut izinlerle {n} ara\xE7 kullan\u0131labilir.",
      other: "Yerel sunucu \xE7al\u0131\u015F\u0131yor. Mevcut izinlerle {n} ara\xE7 kullan\u0131labilir."
    }
  },
  auth: {
    title: "MCP Server for Orca\u2019y\u0131 yetkilendir",
    heading: "MCP Server for Orca\u2019ya ba\u011Flan",
    returnTo: "Geri d\xF6n: {client}",
    allowAccess: "Orca\u2019da yap\u0131land\u0131r\u0131lan sunucular ve projeler i\xE7in 30 g\xFCn boyunca \u015Fu eri\u015Fim izinlerini verin: {scopes}.",
    keyLabel: "Orca API anahtar\u0131",
    button: "Ba\u011Flant\u0131y\u0131 yetkilendir"
  }
};
var tr_default = catalog11;

// src/i18n/types.ts
var LOCALES = ["en", "zh", "zh-Hant", "ja", "ko", "es", "fr", "de", "pt", "ru", "tr"];

// src/i18n/resolve.ts
function supported(tag) {
  const [language, second] = tag.trim().toLowerCase().split(/[-_]/);
  if (language === "zh") return ["hant", "tw", "hk", "mo"].includes(second) ? "zh-Hant" : "zh";
  return LOCALES.find((locale2) => locale2 === language);
}
function resolveLocale(tag) {
  return supported(tag ?? "") ?? "en";
}
function plural(p, n, locale2) {
  const category = new Intl.PluralRules(locale2).select(n);
  return (p[category] ?? p.other).replaceAll("{n}", String(n));
}

// src/i18n/index.ts
var catalogs = { en: en_default, zh: zh_default, "zh-Hant": zh_Hant_default, ja: ja_default, ko: ko_default, es: es_default, fr: fr_default, de: de_default, pt: pt_default, ru: ru_default, tr: tr_default };

// src/panel.tsx
import { jsx, jsxs } from "orca/jsx-runtime";
var TUNNELS_URL = "https://platform.openai.com/settings/organization/tunnels";
var KEYS_URL = "https://platform.openai.com/settings/organization/api-keys";
var locale = resolveLocale(env.locale);
var t = catalogs[locale].panel;
var oauthChoice = atom(null);
var OFF = { enabled: false, oauth: false, id: "", status: "off", error: "" };
var snap = atom(null);
var loadError = atom(null);
var draft = atom(null);
var base = atom(null);
var busy = atom(null);
var status = atom(null);
var flash = atom(null);
var confirm = atom(null);
var touched = atom(false);
var replacement = atom("");
var expanded = atom(false);
var runtimeKey = atom("");
var tunnelId = atom(null);
var endpoint = atom("");
var keyOpen = atom(false);
var replaceOpen = atom(false);
var epoch = 0;
var inflight = false;
var flashTimer;
var statusTimer;
function toDraft(c) {
  return { ...c, port: String(c.port) };
}
function parsePort(s) {
  const v = s.trim();
  if (!/^\d{1,5}$/.test(v)) return null;
  const n = Number(v);
  return n >= 1024 && n <= 65535 ? n : null;
}
var ORIGIN = /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*|\[[0-9a-f:.]+\])(?::\d{1,5})?\/?$/i;
var IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
function isIp(s) {
  if (IPV4.test(s)) return true;
  if (!s.includes(":") || !/^[0-9a-f:.]+$/i.test(s)) return false;
  const parts = s.split("::");
  return parts.length <= 2 && s.split(":").length <= 8;
}
function validate(d) {
  const e = {};
  if (parsePort(d.port) === null) e.port = t.portError;
  if (!d.internet) return e;
  const origin = d.origin.trim();
  if (origin && !ORIGIN.test(origin)) e.origin = t.originError;
  else if (!origin) e.origin = t.originRequired;
  const proxy = d.proxy.trim();
  if (proxy && !isIp(proxy)) e.proxy = t.proxyError;
  return e;
}
function toSettings(d) {
  return {
    port: parsePort(d.port) ?? 0,
    vpn: d.vpn,
    internet: d.internet,
    origin: d.origin.trim().replace(/\/$/, ""),
    proxy: d.proxy.trim(),
    policy: d.policy,
    parallelism: Math.min(12, Math.max(1, Math.round(d.parallelism)))
  };
}
function same(a, b) {
  return a.port === b.port && a.vpn === b.vpn && a.internet === b.internet && a.origin === b.origin && a.proxy === b.proxy && a.policy === b.policy && a.parallelism === b.parallelism;
}
function isDirty() {
  const d = read(draft);
  const b = read(base);
  if (!d || !b) return false;
  if (d.port.trim() !== String(b.config.port)) return true;
  const s = toSettings(d);
  return !same({ ...s, port: b.config.port }, b.config);
}
function isSnapshot(v) {
  if (!v || typeof v !== "object") return false;
  const s = v;
  const c = s.config;
  return !!c && typeof c === "object" && typeof c.port === "number" && typeof c.vpn === "boolean" && typeof c.internet === "boolean" && typeof s.online === "boolean" && typeof s.keyActive === "boolean" && typeof s.revision === "string" && Array.isArray(s.endpoints);
}
function isReply(v) {
  if (!v || typeof v !== "object") return false;
  const r = v;
  return typeof r.ok === "boolean" && typeof r.message === "string" && isSnapshot(r.state);
}
function tunnelOf(s) {
  const x = s.tunnel;
  return x && typeof x === "object" && typeof x.status === "string" ? { enabled: !!x.enabled, oauth: !!x.oauth, id: x.id || "", status: x.status, error: x.error || "" } : OFF;
}
function errorText(e) {
  const code = e?.code;
  if (typeof code === "string" && code in t.err) return t.err[code];
  return t.err.generic;
}
function say(area, tone, text) {
  clearTimeout(statusTimer);
  set(status, text ? { area, tone, text } : null);
  if (text && tone === "success") statusTimer = setTimeout(() => set(status, null), 5e3);
}
function flashOk(id) {
  clearTimeout(flashTimer);
  set(flash, id);
  flashTimer = setTimeout(() => set(flash, null), 1800);
}
function accept(s, adopt) {
  const dirty = isDirty();
  set(snap, s);
  set(loadError, null);
  if (adopt || !dirty) {
    set(draft, toDraft(s.config));
    set(base, { config: s.config, revision: s.revision });
    set(touched, false);
  }
}
async function send(action, timeoutMs = 3e4) {
  try {
    const out = await plugin.request("control", action, { timeoutMs });
    return isReply(out) ? out : t.err.bad_reply;
  } catch (e) {
    return errorText(e);
  }
}
async function refresh(quiet) {
  if (inflight && !quiet) return;
  const mine = ++epoch;
  if (!quiet) {
    inflight = true;
    set(busy, "get");
  }
  const r = await send({ op: "get" });
  if (!quiet) {
    inflight = false;
    set(busy, null);
  }
  if (mine !== epoch) return;
  if (typeof r === "string") {
    if (!read(snap)) set(loadError, r);
    else if (!quiet) say("connect", "danger", r);
    return;
  }
  accept(r.state, false);
  if (!quiet && r.ok) flashOk("get");
  if (!quiet && !r.ok) say("connect", "warning", r.message);
}
async function run(id, area, action, opts = {}) {
  if (inflight) return false;
  inflight = true;
  epoch++;
  set(flash, null);
  set(busy, id);
  if (read(status)?.area === area) set(status, null);
  const r = await send(action, opts.timeoutMs);
  inflight = false;
  set(busy, null);
  if (typeof r === "string") {
    say(area, "danger", r);
    return false;
  }
  const previous = read(base);
  const before = read(snap);
  accept(r.state, r.ok && !!opts.adopt);
  if (r.ok && previous && previous.revision === before?.revision && isDirty() && same(previous.config, r.state.config)) {
    set(base, { ...previous, revision: r.state.revision });
  }
  if (!r.ok) {
    say(area, "danger", r.message || t.err.generic);
    return false;
  }
  opts.onOk?.();
  if (opts.okText === false) flashOk(id);
  else {
    const text = opts.okText ?? (r.toolCount !== void 0 ? plural(t.selfTestOk, r.toolCount, locale) : r.message || t.ok);
    say(area, "success", text);
  }
  return true;
}
function editDraft(patch) {
  const d = read(draft);
  if (!d) return;
  if (read(status)?.area === "settings") set(status, null);
  const saved = read(base)?.config;
  if (patch.internet === false && saved) patch = { ...patch, origin: saved.origin, proxy: saved.proxy };
  set(draft, { ...d, ...patch });
  set(touched, true);
}
async function save() {
  const d = read(draft);
  const b = read(base);
  if (!d || !b || inflight) return;
  if (!isDirty() || b.revision !== revision()) return;
  if (Object.keys(validate(d)).length) {
    set(touched, true);
    say("settings", "danger", t.fixErrors);
    return;
  }
  await run(
    "save",
    "settings",
    { op: "save", config: toSettings(d), revision: b.revision },
    { adopt: true, okText: t.saved }
  );
}
function keepMine() {
  const s = read(snap);
  if (s) set(base, { config: s.config, revision: s.revision });
}
function loadSaved() {
  const s = read(snap);
  if (!s) return;
  set(draft, toDraft(s.config));
  set(base, { config: s.config, revision: s.revision });
  set(touched, false);
  if (read(status)?.area === "settings") set(status, null);
}
function revision() {
  return read(snap)?.revision ?? "";
}
async function confirmKeyAction(kind) {
  if (kind === "replace") {
    const key = read(replacement).trim();
    if (!validKey(key)) return;
    await run(
      "replace",
      "key",
      { op: "replace", key, confirm: true, revision: revision() },
      {
        okText: t.keyUpdated,
        onOk: () => {
          set(confirm, null);
          set(replacement, "");
          set(replaceOpen, false);
        }
      }
    );
    return;
  }
  await run(
    kind,
    "key",
    { op: kind, confirm: true, revision: revision() },
    {
      okText: kind === "rotate" ? t.keyUpdated : t.keyRevoked,
      onOk: () => set(confirm, null)
    }
  );
}
function validKey(k) {
  return !/^sk-/i.test(k) && /^[A-Za-z0-9_-]{43,128}$/.test(k);
}
var TUNNEL_ID = /^tunnel_(?:[a-z0-9]{4}_)?[a-z0-9]{32}$/;
function runtimeKeyError(k) {
  if (!k) return void 0;
  if (/^sk-admin-/i.test(k)) return t.runtimeKeyAdmin;
  return /^sk-[A-Za-z0-9_-]{16,509}$/.test(k) ? void 0 : t.runtimeKeyError;
}
function currentTunnelId(tn) {
  return (read(tunnelId) ?? tn.id).trim();
}
function canStart(tn) {
  const id = currentTunnelId(tn);
  const key = read(runtimeKey).trim();
  if (!TUNNEL_ID.test(id)) return false;
  if (key) return !runtimeKeyError(key);
  return !!tn.id && id === tn.id && (tn.status === "error" || !tn.enabled);
}
async function startTunnel(tn) {
  if (!canStart(tn)) return;
  const id = currentTunnelId(tn);
  const key = read(runtimeKey).trim();
  const oauth = read(oauthChoice) ?? tn.oauth;
  const action = key ? { op: "startTunnel", id, oauth, runtimeKey: key, revision: revision() } : { op: "startTunnel", id, oauth, revision: revision() };
  await run("startTunnel", "tunnel", action, {
    okText: "",
    onOk: () => {
      set(runtimeKey, "");
      set(tunnelId, null);
      set(oauthChoice, null);
    }
  });
}
async function stopTunnel() {
  set(confirm, null);
  await run(
    "stopTunnel",
    "tunnel",
    { op: "stopTunnel", revision: revision() },
    {
      okText: "",
      onOk: () => {
        set(runtimeKey, "");
        set(tunnelId, null);
        set(oauthChoice, null);
      }
    }
  );
}
function setup(ctx) {
  void refresh(true);
  let tick = 0;
  const timer = setInterval(() => {
    tick++;
    const s = read(snap);
    const st = s ? tunnelOf(s).status : "off";
    const transitional = st === "downloading" || st === "starting";
    if (!transitional && tick % 5) return;
    if (read(ctx.visible) && !inflight && !read(confirm)) void refresh(true);
  }, 2e3);
  const stop = () => {
    inflight = false;
    epoch++;
    set(replacement, "");
    set(runtimeKey, "");
    clearInterval(timer);
    clearTimeout(flashTimer);
    clearTimeout(statusTimer);
  };
  ctx.signal.addEventListener("abort", stop);
  return stop;
}
function label(id, idle, working) {
  return read(busy) === id ? working : idle;
}
function Inline({ area }) {
  const n = read(status);
  if (!n || n.area !== area || !n.text) return null;
  const mark = n.tone === "success" ? "\u2713 " : n.tone === "danger" ? "\u26A0 " : "";
  return /* @__PURE__ */ jsx(Box, { paddingY: "xs", children: /* @__PURE__ */ jsx(Text, { size: "sm", tone: n.tone === "success" ? "success" : n.tone, children: mark + n.text }) });
}
function ConfirmBox(props) {
  return /* @__PURE__ */ jsx(Callout, { tone: props.tone, title: props.title, icon: "warning", children: /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    /* @__PURE__ */ jsx(Text, { size: "sm", children: props.body }),
    /* @__PURE__ */ jsxs(Row, { gap: "sm", justify: "end", wrap: true, children: [
      /* @__PURE__ */ jsx(Button, { variant: "ghost", disabled: !!read(busy), onPress: () => set(confirm, null), children: t.cancel }),
      /* @__PURE__ */ jsx(Button, { variant: "solid", tone: props.tone, disabled: !!read(busy), onPress: props.onConfirm, children: label(props.id, props.action, t.working) })
    ] })
  ] }) });
}
function Header(props) {
  const { s } = props;
  const b = read(busy);
  return /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    /* @__PURE__ */ jsxs(Row, { justify: "between", align: "center", wrap: true, children: [
      /* @__PURE__ */ jsx(Heading, { level: 1, children: t.title }),
      /* @__PURE__ */ jsxs(Row, { gap: "xs", align: "center", children: [
        props.dirty ? /* @__PURE__ */ jsx(Badge, { tone: "warning", children: t.unsaved }) : null,
        s.enabled !== false ? /* @__PURE__ */ jsx(Badge, { tone: s.online ? "success" : "danger", children: s.online ? t.online : t.offline }) : null,
        b === "get" ? /* @__PURE__ */ jsx(Spinner, { label: t.refreshing, labelHidden: true }) : /* @__PURE__ */ jsx(
          IconButton,
          {
            icon: read(flash) === "get" ? "check" : "refresh",
            label: t.refresh,
            variant: "ghost",
            disabled: !!b,
            onPress: () => refresh(false)
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsx(
      Switch,
      {
        label: t.enableServer,
        checked: s.enabled !== false,
        disabled: !!b,
        onChange: async (enabled) => {
          set(confirm, null);
          if (await run("power", "power", { op: "power", enabled, revision: revision() }, { okText: "" }) && !enabled) {
            set(runtimeKey, "");
            set(replacement, "");
            set(replaceOpen, false);
            set(keyOpen, false);
            set(expanded, false);
          }
        }
      }
    ),
    /* @__PURE__ */ jsx(Inline, { area: "power" }),
    s.enabled === false ? /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: t.pausedBody }) : null,
    s.active || s.pending ? /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: [
      s.active && plural(t.activeJobs, s.active, locale),
      s.pending && plural(t.pendingApprovals, s.pending, locale)
    ].filter(Boolean).join(" \xB7 ") }) : null,
    s.warning ? /* @__PURE__ */ jsx(Callout, { tone: "warning", icon: "warning", children: /* @__PURE__ */ jsx(Text, { size: "sm", children: s.warning }) }) : null
  ] });
}
var TUNNEL_BADGE = {
  off: ["neutral", "tunnelOff"],
  downloading: ["accent", "tunnelDownloading"],
  starting: ["accent", "tunnelStarting"],
  ready: ["success", "tunnelReady"],
  error: ["danger", "tunnelError"]
};
function policyName(p) {
  return p === "read" ? t.policyRead : p === "dispatch" ? t.policyDispatch : t.policyFull;
}
function TunnelCard(props) {
  const { s } = props;
  const tn = tunnelOf(s);
  const b = read(busy);
  const c = read(confirm);
  const [tone, key] = TUNNEL_BADGE[tn.status] ?? TUNNEL_BADGE.off;
  const transitional = tn.status === "downloading" || tn.status === "starting";
  const running = !!tn.id;
  const oauth = read(oauthChoice) ?? tn.oauth;
  const idText = read(tunnelId) ?? tn.id;
  const idBad = idText.trim().length > 0 && !TUNNEL_ID.test(idText.trim());
  const keyText = read(runtimeKey);
  const keyErr = runtimeKeyError(keyText.trim());
  const retrySame = tn.status === "error" && !!tn.id && idText.trim() === tn.id && !keyText.trim();
  const disconnect = c?.kind === "stopTunnel" ? null : /* @__PURE__ */ jsx(
    Button,
    {
      variant: "ghost",
      tone: "danger",
      icon: "stop",
      disabled: !!b,
      onPress: () => set(confirm, { kind: "stopTunnel" }),
      children: label("stopTunnel", t.disconnect, t.disconnecting)
    }
  );
  return /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
    /* @__PURE__ */ jsx(
      Switch,
      {
        label: t.tunnelTitle,
        checked: tn.enabled || !tn.id && read(expanded),
        disabled: !!b || !tn.enabled && (!s.keyActive || !s.online),
        onChange: async (v) => {
          set(confirm, null);
          if (!tn.id) {
            set(expanded, v);
            if (!v) {
              set(runtimeKey, "");
              set(oauthChoice, null);
            }
            return;
          }
          if (!v) {
            await run("pauseTunnel", "tunnel", { op: "pauseTunnel", revision: revision() }, { okText: "" });
          } else if (canStart(tn)) {
            await startTunnel(tn);
          } else set(expanded, true);
        }
      }
    ),
    tn.enabled ? /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: t.tunnelAutoConnect }) : null,
    /* @__PURE__ */ jsx(Inline, { area: "tunnel" }),
    /* @__PURE__ */ jsx(
      Collapsible,
      {
        title: !tn.id ? t.setUpTunnel : t.tunnelSettings + " \xB7 " + t[key],
        open: read(expanded),
        onChange: (v) => {
          set(expanded, v);
          if (!v) {
            set(runtimeKey, "");
            set(confirm, null);
          }
        },
        children: /* @__PURE__ */ jsxs(Stack, { gap: "md", children: [
          running ? /* @__PURE__ */ jsxs(Row, { gap: "sm", align: "center", justify: "between", wrap: true, children: [
            /* @__PURE__ */ jsxs(Row, { gap: "sm", align: "center", children: [
              /* @__PURE__ */ jsx(Badge, { tone, children: t[key] }),
              transitional ? /* @__PURE__ */ jsx(Spinner, { label: t[key], labelHidden: true }) : null
            ] }),
            running && tn.id ? /* @__PURE__ */ jsxs(Row, { gap: "xs", align: "center", children: [
              /* @__PURE__ */ jsx(Text, { size: "sm", children: /* @__PURE__ */ jsx(Code, { children: tn.id.slice(0, 10) + "\u2026" + tn.id.slice(-6) }) }),
              /* @__PURE__ */ jsx(
                Button,
                {
                  size: "sm",
                  variant: "ghost",
                  icon: read(flash) === "copyTunnelId" ? "check" : "copy",
                  disabled: !!b,
                  onPress: () => run("copyTunnelId", "tunnel", { op: "copyTunnelId" }, { okText: false }),
                  children: read(flash) === "copyTunnelId" ? t.copied : t.copyId
                }
              )
            ] }) : null
          ] }) : null,
          transitional ? /* @__PURE__ */ jsx(Stack, { gap: "sm", children: /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: tn.status === "downloading" ? t.downloadingBody : t.startingBody }) }) : null,
          tn.status === "ready" ? /* @__PURE__ */ jsx(Stack, { gap: "sm", children: /* @__PURE__ */ jsxs(Box, { padding: "sm", border: true, radius: "md", background: "muted", gap: "xs", children: [
            /* @__PURE__ */ jsx(Text, { size: "sm", weight: "semibold", children: t.finishTitle }),
            /* @__PURE__ */ jsxs(Text, { size: "sm", children: [
              "1 \xB7 ",
              t.finish1
            ] }),
            /* @__PURE__ */ jsxs(Text, { size: "sm", children: [
              "2 \xB7 ",
              t.finish2
            ] }),
            /* @__PURE__ */ jsxs(Text, { size: "sm", children: [
              "3 \xB7 ",
              tn.oauth ? t.finish3OAuth : t.finish3
            ] }),
            /* @__PURE__ */ jsxs(Text, { size: "xs", muted: true, children: [
              tn.oauth ? t.accessLimit : t.finishNote,
              " ",
              /* @__PURE__ */ jsx(Badge, { tone: s.config.policy === "full" ? "warning" : "neutral", children: policyName(s.config.policy) })
            ] })
          ] }) }) : null,
          !tn.enabled ? /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
            /* @__PURE__ */ jsx(
              Select,
              {
                label: t.authMode,
                value: oauth ? "oauth" : "shared",
                options: [
                  { value: "shared", label: t.authNone },
                  { value: "oauth", label: t.authOAuth }
                ],
                disabled: !!b,
                onChange: (v) => set(oauthChoice, v === "oauth")
              }
            ),
            /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: oauth ? t.authOAuthHelp : t.authNoneHelp })
          ] }) : null,
          !tn.id || tn.status === "error" ? /* @__PURE__ */ jsxs(Stack, { gap: "md", children: [
            tn.status === "error" && tn.error ? /* @__PURE__ */ jsx(Callout, { tone: "danger", icon: "error", children: /* @__PURE__ */ jsx(Text, { size: "sm", children: tn.error }) }) : null,
            /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: t.tunnelDesc }),
            /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
              /* @__PURE__ */ jsxs(Row, { align: "center", justify: "between", children: [
                /* @__PURE__ */ jsx(Text, { weight: "medium", children: t.tunnelId }),
                /* @__PURE__ */ jsx(Link, { href: TUNNELS_URL, children: t.openTunnels })
              ] }),
              /* @__PURE__ */ jsx(
                Input,
                {
                  label: t.tunnelId,
                  labelHidden: true,
                  value: idText,
                  placeholder: "tunnel_\u2026",
                  maxLength: 136,
                  invalid: idBad,
                  disabled: !!b,
                  onChange: (v) => set(tunnelId, v)
                }
              ),
              idBad ? /* @__PURE__ */ jsx(Text, { size: "xs", tone: "danger", children: t.tunnelIdError }) : null
            ] }),
            /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
              /* @__PURE__ */ jsxs(Row, { align: "center", justify: "between", children: [
                /* @__PURE__ */ jsx(Text, { weight: "medium", children: t.runtimeKey }),
                /* @__PURE__ */ jsx(Link, { href: KEYS_URL, children: t.openKeys })
              ] }),
              /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: t.step2Body }),
              /* @__PURE__ */ jsx(
                Input,
                {
                  label: t.runtimeKey,
                  labelHidden: true,
                  type: "password",
                  value: keyText,
                  placeholder: "sk-\u2026",
                  maxLength: 512,
                  invalid: !!keyErr,
                  disabled: !!b,
                  onChange: (v) => set(runtimeKey, v)
                }
              ),
              keyErr ? /* @__PURE__ */ jsx(Text, { size: "xs", tone: "danger", children: keyErr }) : tn.status === "error" && tn.id && idText.trim() === tn.id ? /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: t.runtimeKeyReuse }) : null
            ] }),
            /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
              /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: oauth ? t.oauthLocalOnly : t.step3Body }),
              /* @__PURE__ */ jsx(Text, { size: "sm", weight: "medium", children: policyName(s.config.policy) }),
              !s.keyActive || !s.online ? /* @__PURE__ */ jsx(Text, { tone: "danger", size: "sm", children: t.needServerKey }) : null,
              /* @__PURE__ */ jsx(Row, { gap: "sm", justify: "end", wrap: true, children: /* @__PURE__ */ jsx(
                Button,
                {
                  variant: "solid",
                  tone: "accent",
                  icon: retrySame ? "refresh" : "plug",
                  disabled: !!b || !s.online || !s.keyActive || !canStart(tn),
                  onPress: () => startTunnel(tn),
                  children: label("startTunnel", retrySame ? t.retryTunnel : t.connect, t.connecting)
                }
              ) })
            ] })
          ] }) : null,
          running ? /* @__PURE__ */ jsx(Row, { justify: "end", children: disconnect }) : null,
          c?.kind === "stopTunnel" ? /* @__PURE__ */ jsx(
            ConfirmBox,
            {
              tone: "warning",
              title: t.stopTitle,
              body: t.stopBody,
              action: t.confirmStop,
              id: "stopTunnel",
              onConfirm: stopTunnel
            }
          ) : null
        ] })
      }
    )
  ] });
}
function ConnectCard(props) {
  const { s } = props;
  const b = read(busy);
  const f = read(flash);
  const urls = [...s.endpoints].sort((a, b2) => Number(a.url.includes("[")) - Number(b2.url.includes("[")));
  const selected = urls.find((e) => e.url === read(endpoint)) ?? urls[0];
  return /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    /* @__PURE__ */ jsx(Text, { weight: "semibold", children: t.connectTitle }),
    /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
      selected ? /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
        /* @__PURE__ */ jsx(
          Select,
          {
            label: t.connectTitle,
            labelHidden: true,
            value: selected.url,
            options: urls.map((e) => ({
              value: e.url,
              label: t.kind[e.kind] + " \xB7 " + (e.url.split("/")[2] ?? e.url).replace(/:\d+$/, "")
            })),
            onChange: (v) => {
              set(flash, null);
              set(endpoint, v);
            }
          }
        ),
        /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: selected.url })
      ] }) : /* @__PURE__ */ jsx(Text, { muted: true, children: t.noEndpoints }),
      /* @__PURE__ */ jsxs(Grid, { columns: selected ? 2 : 1, gap: "sm", children: [
        selected ? /* @__PURE__ */ jsx(
          Button,
          {
            size: "sm",
            icon: f === "copyUrl" ? "check" : "copy",
            variant: "outline",
            disabled: !!b,
            onPress: () => run("copyUrl", "connect", { op: "copyUrl", url: selected.url }, { okText: false }),
            children: f === "copyUrl" ? t.copied : label("copyUrl", t.copyUrl, t.copying)
          }
        ) : null,
        s.keyActive ? /* @__PURE__ */ jsx(
          Button,
          {
            size: "sm",
            variant: "outline",
            icon: f === "copyKey" ? "check" : "copy",
            disabled: !!b || !s.keyActive,
            onPress: () => run("copyKey", "connect", { op: "copyKey" }, { okText: false }),
            children: f === "copyKey" ? t.copied : label("copyKey", t.copyKey, t.copying)
          }
        ) : /* @__PURE__ */ jsx(Button, { size: "sm", disabled: !!b, onPress: () => set(keyOpen, true), children: t.setUpKey })
      ] }),
      !s.online || s.warning ? /* @__PURE__ */ jsx(
        Button,
        {
          size: "sm",
          variant: "ghost",
          icon: "refresh",
          disabled: !!b,
          onPress: () => run("retry", "connect", { op: "retry" }),
          children: label("retry", t.retry, t.restarting)
        }
      ) : null,
      /* @__PURE__ */ jsx(Inline, { area: "connect" }),
      /* @__PURE__ */ jsx(KeyCard, { s })
    ] })
  ] });
}
function NetworkCard(props) {
  const { d, e, show } = props;
  const disabled = !!read(busy);
  return /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
      /* @__PURE__ */ jsx(Text, { weight: "semibold", children: t.networkTitle }),
      /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: t.networkDesc })
    ] }),
    /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
      /* @__PURE__ */ jsxs(Row, { justify: "between", align: "center", children: [
        /* @__PURE__ */ jsx(Text, { weight: "medium", children: t.port }),
        /* @__PURE__ */ jsx(Box, { width: 96, children: /* @__PURE__ */ jsx(
          Input,
          {
            label: t.port,
            labelHidden: true,
            value: d.port,
            maxLength: 5,
            invalid: show && !!e.port,
            disabled,
            onChange: (v) => editDraft({ port: v })
          }
        ) })
      ] }),
      show && e.port ? /* @__PURE__ */ jsx(Text, { size: "sm", tone: "danger", children: e.port }) : null,
      /* @__PURE__ */ jsx(Switch, { label: t.vpn, checked: d.vpn, disabled, onChange: (v) => editDraft({ vpn: v }) }),
      /* @__PURE__ */ jsx(
        Switch,
        {
          label: t.internet,
          checked: d.internet,
          disabled,
          onChange: (v) => editDraft({ internet: v })
        }
      ),
      d.internet ? /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
        /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: t.internetHelp }),
        /* @__PURE__ */ jsx(Field, { label: t.origin, description: t.originHelp, error: e.origin, required: true, children: /* @__PURE__ */ jsx(
          Input,
          {
            label: t.origin,
            labelHidden: true,
            value: d.origin,
            placeholder: "https://orca.example.org",
            maxLength: 253,
            invalid: !!e.origin,
            disabled,
            onChange: (v) => editDraft({ origin: v })
          }
        ) }),
        /* @__PURE__ */ jsx(Field, { label: t.proxy, description: t.proxyHelp, error: show ? e.proxy : void 0, children: /* @__PURE__ */ jsx(
          Input,
          {
            label: t.proxy,
            labelHidden: true,
            value: d.proxy,
            placeholder: "192.0.2.10",
            maxLength: 45,
            invalid: show && !!e.proxy,
            disabled,
            onChange: (v) => editDraft({ proxy: v })
          }
        ) })
      ] }) : null
    ] })
  ] });
}
function AccessCard(props) {
  const { d } = props;
  const disabled = !!read(busy);
  return /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    /* @__PURE__ */ jsx(Text, { weight: "semibold", children: t.accessTitle }),
    /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
      /* @__PURE__ */ jsx(
        Select,
        {
          labelHidden: true,
          label: t.policy,
          value: d.policy,
          disabled,
          options: [
            { value: "read", label: t.policyRead },
            { value: "dispatch", label: t.policyDispatch },
            { value: "full", label: t.policyFull }
          ],
          onChange: (v) => editDraft({ policy: v })
        }
      ),
      /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: d.policy === "read" ? t.policyReadHelp : d.policy === "dispatch" ? t.policyDispatchHelp : t.policyFullHelp }),
      /* @__PURE__ */ jsxs(Row, { justify: "between", align: "center", children: [
        /* @__PURE__ */ jsx(Text, { weight: "medium", children: t.parallelism }),
        /* @__PURE__ */ jsx(Box, { width: 96, children: /* @__PURE__ */ jsx(
          Select,
          {
            label: t.parallelism,
            labelHidden: true,
            value: String(d.parallelism),
            disabled,
            options: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
            onChange: (v) => editDraft({ parallelism: Number(v) })
          }
        ) })
      ] }),
      /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: t.queueHelp })
    ] })
  ] });
}
function SaveBar(props) {
  const b = read(busy);
  const showStatus = read(status)?.area === "settings";
  if (!props.dirty && !props.stale) return showStatus ? /* @__PURE__ */ jsx(Inline, { area: "settings" }) : null;
  return /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    props.stale ? /* @__PURE__ */ jsx(Callout, { tone: "warning", title: t.staleTitle, icon: "info", children: /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
      /* @__PURE__ */ jsx(Text, { size: "sm", children: t.staleBody }),
      /* @__PURE__ */ jsxs(Row, { gap: "sm", justify: "end", wrap: true, children: [
        /* @__PURE__ */ jsx(Button, { variant: "ghost", disabled: !!b, onPress: loadSaved, children: t.loadSaved }),
        /* @__PURE__ */ jsx(Button, { variant: "outline", disabled: !!b, onPress: keepMine, children: t.keepMine })
      ] })
    ] }) }) : null,
    /* @__PURE__ */ jsxs(Box, { direction: "row", gap: "sm", justify: "end", align: "center", wrap: true, children: [
      props.invalid ? /* @__PURE__ */ jsx(Text, { size: "sm", tone: "danger", children: t.fixErrors }) : null,
      !props.stale ? /* @__PURE__ */ jsxs(Row, { gap: "sm", children: [
        /* @__PURE__ */ jsx(Button, { variant: "ghost", disabled: !!b, onPress: loadSaved, children: t.discard }),
        /* @__PURE__ */ jsx(Button, { variant: "solid", tone: "accent", icon: "check", disabled: !!b || props.invalid, onPress: save, children: label("save", t.save, t.saving) })
      ] }) : null
    ] }),
    /* @__PURE__ */ jsx(Inline, { area: "settings" })
  ] });
}
function KeyCard(props) {
  const { s } = props;
  const b = read(busy);
  const c = read(confirm);
  const key = read(replacement);
  const tunnelWarning = tunnelOf(s).id ? " " + t.stopBody : "";
  const keyBad = key.length > 0 && !validKey(key.trim());
  return /* @__PURE__ */ jsx(
    Collapsible,
    {
      title: t.keyTitle + " \xB7 " + (s.keyActive ? t.keyActive : t.keyMissing),
      open: read(keyOpen),
      onChange: (open) => {
        set(keyOpen, open);
        if (!open) {
          set(replacement, "");
          set(replaceOpen, false);
          if (c?.kind !== "stopTunnel") set(confirm, null);
        }
      },
      children: /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
        /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: t.keyDesc }),
        c?.kind === "rotate" ? /* @__PURE__ */ jsx(
          ConfirmBox,
          {
            tone: "warning",
            title: t.rotateTitle,
            body: t.rotateBody + tunnelWarning,
            action: t.confirmRotate,
            id: "rotate",
            onConfirm: () => confirmKeyAction("rotate")
          }
        ) : c?.kind === "revoke" ? /* @__PURE__ */ jsx(
          ConfirmBox,
          {
            tone: "danger",
            title: t.revokeTitle,
            body: t.revokeBody + tunnelWarning,
            action: t.confirmRevoke,
            id: "revoke",
            onConfirm: () => confirmKeyAction("revoke")
          }
        ) : read(replaceOpen) ? /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
          /* @__PURE__ */ jsx(
            Field,
            {
              label: t.replaceLabel,
              description: t.replaceHelp,
              error: /^sk-/i.test(key.trim()) ? t.openAiKeyElsewhere : keyBad ? t.replaceError : void 0,
              children: /* @__PURE__ */ jsx(
                Input,
                {
                  label: t.replaceLabel,
                  labelHidden: true,
                  type: "password",
                  value: key,
                  maxLength: 512,
                  invalid: keyBad,
                  disabled: !!b,
                  onChange: (v) => {
                    if (read(confirm)?.kind === "replace") set(confirm, null);
                    set(replacement, v);
                  },
                  onSubmit: () => {
                    if (validKey(read(replacement).trim())) set(confirm, { kind: "replace" });
                  }
                }
              )
            }
          ),
          c?.kind === "replace" ? /* @__PURE__ */ jsx(
            ConfirmBox,
            {
              tone: "warning",
              title: t.replaceConfirmTitle,
              body: t.replaceConfirmBody + tunnelWarning,
              action: t.confirmReplace,
              id: "replace",
              onConfirm: () => confirmKeyAction("replace")
            }
          ) : /* @__PURE__ */ jsxs(Row, { justify: "end", gap: "xs", wrap: true, children: [
            /* @__PURE__ */ jsx(
              Button,
              {
                size: "sm",
                variant: "ghost",
                disabled: !!b,
                onPress: () => {
                  set(replacement, "");
                  set(replaceOpen, false);
                },
                children: t.cancel
              }
            ),
            /* @__PURE__ */ jsx(
              Button,
              {
                size: "sm",
                variant: "outline",
                icon: "upload",
                disabled: !!b || !validKey(key.trim()),
                onPress: () => set(confirm, { kind: "replace" }),
                children: t.replace
              }
            )
          ] })
        ] }) : /* @__PURE__ */ jsxs(Row, { gap: "xs", wrap: true, children: [
          /* @__PURE__ */ jsx(
            Button,
            {
              size: "sm",
              variant: "outline",
              disabled: !!b,
              onPress: () => s.keyActive ? set(confirm, { kind: "rotate" }) : confirmKeyAction("rotate"),
              children: label("rotate", t.rotate, t.working)
            }
          ),
          /* @__PURE__ */ jsx(Button, { size: "sm", variant: "outline", disabled: !!b, onPress: () => set(replaceOpen, true), children: t.replaceTitle }),
          s.keyActive ? /* @__PURE__ */ jsx(
            Button,
            {
              size: "sm",
              variant: "ghost",
              tone: "danger",
              disabled: !!b,
              onPress: () => set(confirm, { kind: "revoke" }),
              children: t.revoke
            }
          ) : null
        ] }),
        /* @__PURE__ */ jsx(Inline, { area: "key" })
      ] })
    }
  );
}
function DiagnosticsView(props) {
  const text = props.s.diagnostics.trim();
  return /* @__PURE__ */ jsx(Collapsible, { title: t.diagnostics, children: /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
    /* @__PURE__ */ jsx(Row, { children: /* @__PURE__ */ jsx(
      Button,
      {
        size: "sm",
        variant: "outline",
        icon: "activity",
        disabled: !!read(busy) || !props.s.online || !props.s.keyActive,
        onPress: () => run("test", "test", { op: "test" }, {}),
        children: label("test", t.test, t.testing)
      }
    ) }),
    /* @__PURE__ */ jsx(Inline, { area: "test" }),
    text ? /* @__PURE__ */ jsx(CodeView, { code: text, label: t.diagnostics, wrap: true, maxHeight: "md" }) : /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: t.noDiagnostics })
  ] }) });
}
function Panel() {
  const s = read(snap);
  const failed = read(loadError);
  if (!s) {
    if (failed)
      return /* @__PURE__ */ jsxs(Stack, { gap: "md", children: [
        /* @__PURE__ */ jsx(Heading, { level: 1, children: t.title }),
        /* @__PURE__ */ jsx(Callout, { tone: "danger", title: t.loadFailed, icon: "error", children: /* @__PURE__ */ jsxs(Stack, { gap: "sm", children: [
          /* @__PURE__ */ jsx(Text, { size: "sm", children: failed }),
          /* @__PURE__ */ jsx(Row, { justify: "end", children: /* @__PURE__ */ jsx(
            Button,
            {
              icon: "refresh",
              variant: "outline",
              disabled: !!read(busy),
              onPress: () => refresh(false),
              children: label("get", t.refresh, t.refreshing)
            }
          ) })
        ] }) })
      ] });
    return /* @__PURE__ */ jsxs(Stack, { gap: "md", children: [
      /* @__PURE__ */ jsx(Heading, { level: 1, children: t.title }),
      /* @__PURE__ */ jsx(Skeleton, { shape: "text", lines: 3, label: t.loading }),
      /* @__PURE__ */ jsx(Skeleton, { shape: "block", label: t.loading })
    ] });
  }
  const d = read(draft) ?? toDraft(s.config);
  const b = read(base);
  const dirty = isDirty();
  const stale = !!b && b.revision !== s.revision && dirty;
  const errors = validate(d);
  const invalid = Object.keys(errors).length > 0;
  return /* @__PURE__ */ jsxs(Box, { paddingX: "xs", paddingY: "sm", gap: "md", children: [
    /* @__PURE__ */ jsx(Header, { s, dirty }),
    /* @__PURE__ */ jsx(Separator, {}),
    s.enabled !== false ? /* @__PURE__ */ jsxs(Stack, { gap: "md", children: [
      /* @__PURE__ */ jsx(ConnectCard, { s }),
      /* @__PURE__ */ jsx(Separator, {})
    ] }) : null,
    /* @__PURE__ */ jsx(NetworkCard, { d, e: errors, show: read(touched) }),
    /* @__PURE__ */ jsx(Separator, {}),
    /* @__PURE__ */ jsx(AccessCard, { d }),
    /* @__PURE__ */ jsx(SaveBar, { dirty, invalid, stale }),
    s.enabled !== false ? /* @__PURE__ */ jsxs(Stack, { gap: "md", children: [
      /* @__PURE__ */ jsx(Separator, {}),
      /* @__PURE__ */ jsx(TunnelCard, { s }),
      /* @__PURE__ */ jsx(Separator, {}),
      /* @__PURE__ */ jsx(DiagnosticsView, { s })
    ] }) : null
  ] });
}
export {
  Panel as default,
  setup
};
