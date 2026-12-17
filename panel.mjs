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
import { jsx, jsxs } from "orca/jsx-runtime";
var TUNNELS_URL = "https://platform.openai.com/settings/organization/tunnels";
var KEYS_URL = "https://platform.openai.com/settings/organization/api-keys";
var en = {
  title: "MCP Bridge for Orca",
  loading: "Loading MCP Bridge for Orca\u2026",
  loadFailed: "Could not reach the MCP Bridge for Orca worker",
  online: "Running",
  offline: "Stopped",
  unsaved: "Unsaved changes",
  activeJobs: "active jobs",
  pending: "pending approvals",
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
    unavailable: "The MCP Bridge for Orca worker is not running. Check that the plugin is enabled.",
    unknown_method: "This version of the worker does not support the control panel.",
    capability_denied: "Orca denied the request. Check the plugin permissions.",
    bad_reply: "The worker sent an unexpected reply.",
    generic: "The request failed."
  }
};
var zh = {
  title: "MCP Bridge for Orca",
  loading: "\u6B63\u5728\u52A0\u8F7D MCP Bridge for Orca\u2026",
  loadFailed: "\u65E0\u6CD5\u8FDE\u63A5 MCP Bridge for Orca \u540E\u53F0\u8FDB\u7A0B",
  online: "\u8FD0\u884C\u4E2D",
  offline: "\u5DF2\u505C\u6B62",
  unsaved: "\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539",
  activeJobs: "\u8FD0\u884C\u4E2D\u7684\u4EFB\u52A1",
  pending: "\u5F85\u5BA1\u6279",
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
    unavailable: "MCP Bridge for Orca \u540E\u53F0\u8FDB\u7A0B\u672A\u8FD0\u884C\u3002\u8BF7\u786E\u8BA4\u63D2\u4EF6\u5DF2\u542F\u7528\u3002",
    unknown_method: "\u5F53\u524D\u540E\u53F0\u8FDB\u7A0B\u7248\u672C\u4E0D\u652F\u6301\u6B64\u63A7\u5236\u9762\u677F\u3002",
    capability_denied: "Orca \u62D2\u7EDD\u4E86\u8BE5\u8BF7\u6C42\u3002\u8BF7\u68C0\u67E5\u63D2\u4EF6\u6743\u9650\u3002",
    bad_reply: "\u540E\u53F0\u8FDB\u7A0B\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u54CD\u5E94\u3002",
    generic: "\u8BF7\u6C42\u5931\u8D25\u3002"
  }
};
var t = /^zh\b/i.test(env.locale || "") ? zh : en;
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
    const text = opts.okText ?? (t === zh && r.toolCount !== void 0 ? "\u672C\u673A\u670D\u52A1\u6B63\u5E38\uFF0C\u5F53\u524D\u6743\u9650\u4E0B\u53EF\u7528 " + r.toolCount + " \u4E2A\u5DE5\u5177\u3002" : r.message || t.ok);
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
      okText: kind === "rotate" ? t.keyUpdated : zhUI ? "\u5BC6\u94A5\u5DF2\u540A\u9500" : "Key revoked",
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
var zhUI = t === zh;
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
        label: zhUI ? "\u542F\u7528 MCP \u670D\u52A1" : "Enable MCP server",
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
    s.enabled === false ? /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: zhUI ? "\u5DF2\u6682\u505C\u8FDE\u63A5\u3001\u4EFB\u52A1\u6D3E\u53D1\u548C\u4E8B\u4EF6\u63A8\u9001\u3002\u6B63\u5728\u8FD0\u884C\u7684\u4EE3\u7406\u4E0D\u53D7\u5F71\u54CD\u3002" : "Connections, queued jobs and event delivery are paused. Running agents continue." }) : null,
    s.active || s.pending ? /* @__PURE__ */ jsx(Text, { size: "sm", muted: true, children: [
      s.active && s.active + " " + (s.active === 1 && !zhUI ? "active job" : t.activeJobs),
      s.pending && s.pending + " " + (s.pending === 1 && !zhUI ? "pending approval" : t.pending)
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
    tn.enabled ? /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: zhUI ? "\u63D2\u4EF6\u52A0\u8F7D\u65F6\u81EA\u52A8\u8FDE\u63A5\uFF0C\u65AD\u7EBF\u540E\u81EA\u52A8\u91CD\u8BD5\u3002" : "Auto-connects on startup and retries after a disconnect." }) : null,
    /* @__PURE__ */ jsx(Inline, { area: "tunnel" }),
    /* @__PURE__ */ jsx(
      Collapsible,
      {
        title: !tn.id ? zhUI ? "\u914D\u7F6E\u96A7\u9053" : "Set up tunnel" : (zhUI ? "\u96A7\u9053\u8BBE\u7F6E" : "Tunnel settings") + " \xB7 " + t[key],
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
              "3 \xB7",
              " ",
              tn.oauth ? zhUI ? "\u9009\u62E9 OAuth\uFF0C\u5728\u672C\u673A\u6D4F\u89C8\u5668\u8F93\u5165 Orca API \u5BC6\u94A5\u3002" : "Select OAuth and enter the Orca API key in a browser on this computer." : t.finish3
            ] }),
            /* @__PURE__ */ jsxs(Text, { size: "xs", muted: true, children: [
              tn.oauth ? zhUI ? "\u6743\u9650\u4E0A\u9650" : "Access limit" : t.finishNote,
              " ",
              /* @__PURE__ */ jsx(Badge, { tone: s.config.policy === "full" ? "warning" : "neutral", children: policyName(s.config.policy) })
            ] })
          ] }) }) : null,
          !tn.enabled ? /* @__PURE__ */ jsxs(Stack, { gap: "xs", children: [
            /* @__PURE__ */ jsx(
              Select,
              {
                label: zhUI ? "ChatGPT \u8BA4\u8BC1\u65B9\u5F0F" : "ChatGPT authentication",
                value: oauth ? "oauth" : "shared",
                options: [
                  { value: "shared", label: "No authentication" },
                  { value: "oauth", label: zhUI ? "OAuth\uFF08\u5B9E\u9A8C\uFF09" : "OAuth (experimental)" }
                ],
                disabled: !!b,
                onChange: (v) => set(oauthChoice, v === "oauth")
              }
            ),
            /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: oauth ? zhUI ? "\u8BF7\u5728\u8FD0\u884C Orca \u7684\u7535\u8111\u4E0A\u6253\u5F00\u6388\u6743\u9875\uFF0C\u8F93\u5165 Orca API \u5BC6\u94A5\u3002" : "Authorize in a browser on this computer using the Orca API key." : zhUI ? "\u96A7\u9053\u81EA\u52A8\u8BA4\u8BC1\u3002\u6240\u6709\u4F7F\u7528\u8005\u5171\u4EAB\u5F53\u524D\u6743\u9650\u3002" : "The tunnel authenticates to Orca. Users share the saved permissions." })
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
              /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: oauth ? zhUI ? "\u9700\u8981\u5728\u672C\u673A\u6D4F\u89C8\u5668\u5B8C\u6210\u6388\u6743\u3002" : "Browser authorization must happen on this computer." : t.step3Body }),
              /* @__PURE__ */ jsx(Text, { size: "sm", weight: "medium", children: policyName(s.config.policy) }),
              !s.keyActive || !s.online ? /* @__PURE__ */ jsx(Text, { tone: "danger", size: "sm", children: t === zh ? "\u8BF7\u5148\u542F\u52A8\u670D\u52A1\u5E76\u751F\u6210 API \u5BC6\u94A5\u3002" : "Start the server and generate an API key first." }) : null,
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
        ) : /* @__PURE__ */ jsx(Button, { size: "sm", disabled: !!b, onPress: () => set(keyOpen, true), children: zhUI ? "\u8BBE\u7F6E\u5BC6\u94A5" : "Set up key" })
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
      /* @__PURE__ */ jsx(Text, { size: "xs", muted: true, children: zhUI ? "\u8D85\u51FA\u4E0A\u9650\u7684\u4EFB\u52A1\u4F1A\u6392\u961F\u3002\u540C\u4E00\u5DE5\u4F5C\u533A\u4E00\u6B21\u53EA\u8FD0\u884C\u4E00\u4E2A\u4EFB\u52A1\u3002" : "Extra jobs wait in line. Each workspace runs one job at a time." })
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
              error: /^sk-/i.test(key.trim()) ? zhUI ? "OpenAI \u5BC6\u94A5\u8BF7\u586B\u5728 ChatGPT \u96A7\u9053\u8BBE\u7F6E\u4E2D\u3002" : "Enter OpenAI keys in ChatGPT Tunnel settings." : keyBad ? t.replaceError : void 0,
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
