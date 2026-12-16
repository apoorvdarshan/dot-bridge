# dot-bridge

Ask your ChatGPT dot from your phone to read a project file, run a command, or start a Codex task on your Mac. **dot-bridge** runs the tools on your Mac and returns their results to ChatGPT through a custom Model Context Protocol (MCP) plugin. You don't need the ChatGPT desktop app.

<img src="docs/images/dot-bridge.png" width="440" alt="dot-bridge on macOS, showing connection status, an example MCP address, and a hidden pairing code">

## Quick start on macOS

You'll need macOS 15+ for the menu bar app and a ChatGPT workspace that supports custom MCP servers. Homebrew installs the app, Node, and `cloudflared`:

```sh
brew install --cask apoorvdarshan/tap/dot-bridge
open -a dot-bridge
```

The app starts with a temporary Cloudflare URL. Keep your Mac awake and the bridge running. Install the `codex` CLI only if you want to start Codex jobs.

**Before pairing:** File tools can access your home folder by default. To narrow access, enter a project’s absolute path under **Settings → Advanced bridge settings → Allowed folders**, then restart the bridge. This also limits working-directory selection. **Shell commands can still run with your macOS user’s permissions outside those folders.**

## Connect ChatGPT

Keep the bridge running. Copy the MCP URL and six-digit code from the app’s **Connection** section or the interactive CLI terminal.

1. In ChatGPT on the web, open **Plugins → + → Add custom MCP server**.
2. Paste the URL, choose **OAuth**, accept the warning, and select **Create as a plugin**, then install it.
3. Enter the pairing code in the browser. Match its request ID in dot-bridge on your Mac and click **Approve** within 60 seconds. If running in a terminal instead, enter the displayed `approve` command there.
4. Try this read-only request from your phone:

```text
Use the dot-bridge plugin’s computer_info tool. Which Mac am I connected to,
and which folders can the file tools access?
```

Check the hostname and allowed folders against your Mac. You can watch requests in the app’s activity list. If you restart the bridge, the temporary URL changes. Reconnect using the new address or [set up a permanent URL](#keep-the-same-url).

## Tools

Available tools depend on your ChatGPT plan and workspace permissions. OpenAI documents read/fetch access for Pro and write access for Business and Enterprise. Plus support is undocumented.

| Tool | What it does | Read-only |
| --- | --- | --- |
| `computer_info` | Reports hostname, user, OS, architecture, home directory, and allowed folders. | Yes |
| `list_files` | Lists one directory. A leading `d` marks a folder. | Yes |
| `read_file` | Returns the contents of a UTF-8 text file. | Yes |
| `write_file` | Creates or overwrites a text file, creating parent folders as needed. | No |
| `run_command` | Runs a zsh command and returns combined output. Timeout: 120 seconds by default, up to 600. | No |
| `start_codex_task` | Starts a local `codex exec` job and returns its ID. | No |
| `codex_task_status` | Lists jobs without an ID, or returns status and output for a specific ID. | Yes |

## Security

A pairing code alone does not grant access. The Mac owner must approve the matching browser request locally. Approval authorizes that OAuth connection, not a verified individual ChatGPT identity. Earlier code-only sessions must pair again after upgrading. To invalidate a connection’s access and refresh tokens, open **Paired connections → Revoke**, or use the displayed `revoke` command in the local CLI. Revocation blocks future requests; it does not undo actions or stop already-running jobs.

Keep the pairing code and `~/.dot-bridge/state.json` private. Five wrong codes lock pairing until restart. The local activity log (`~/.dot-bridge/activity.log`) can include file paths, shell commands, and the first 200 characters of Codex prompts. Avoid putting secrets in commands or prompts.

## Other installation options

### npm and terminal use

With Node 20+ installed, run `brew install cloudflared` for temporary URLs. To install the native app from npm:

```sh
npm install -g dot-bridge
dot-bridge-install-app
open -a dot-bridge
```

For terminal-only use, skip the last two commands and run `dot-bridge`.
You can also download the `.tgz` from [GitHub Releases](https://github.com/apoorvdarshan/dot-bridge/releases)
and install it locally with `npm install -g ./dot-bridge-0.1.0.tgz`.
The npm installer also accepts a destination directory and does not overwrite an existing app.

To try the CLI with file tools limited to the current project, run this from its root in an interactive terminal:

```sh
DOT_BRIDGE_ROOTS="$PWD" dot-bridge
```

Then [connect ChatGPT](#connect-chatgpt) using the URL and code printed there.

### Build the Mac app

`app/` is a small native SwiftUI app (no Electron). It shows in the Dock and the menu bar by default (either can be hidden), and controls the bridge:

- Start/stop switch, status light, and live activity list
- MCP URL and pairing code with copy buttons
- A separate window you can open or hide
- Settings: show in Dock (on by default), open at login, start on launch, allowed folders, fixed public URL, Node path, port

From the repository root, with Xcode and its Swift toolchain installed:

```sh
npm install
app/build.sh
open build/dot-bridge.app
```

The app bundles `server.mjs` and its dependencies, and uses the `node` and `cloudflared` installed on your Mac. It is ad-hoc signed, so the first launch may need right-click → Open.

### Run from source without the app

From the repository root:

```sh
npm install
npm start
```

## Keep the same URL

Each Mac chooses its own hosting mode under **Settings → Hosting → Address**. Temporary URL is the default. To keep the same address across restarts:

1. In **your own** Cloudflare account, create a [named tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/). Follow Cloudflare's connector installation steps on the Mac running dot-bridge.
2. Add a published application route for a hostname on your domain, e.g. `bridge.example.com`, with service `http://127.0.0.1:8787` (or the local port in Settings). An existing HTTPS reverse proxy can serve the same purpose.
3. Select **My permanent URL**, enter `https://bridge.example.com`, then stop and start the bridge. The app checks that the hostname reaches this specific Mac before showing it as connected.
4. Connect the new `https://bridge.example.com/mcp` address in ChatGPT once. The Mac and its connector must be running for it to work. Switching back to **Temporary URL** preserves the saved hostname.

For the CLI, set `PUBLIC_URL=https://your-host` and optionally `DOT_BRIDGE_CHECK_ROUTE=1` to verify the route on startup.

## CLI settings

| Variable | Default |
| --- | --- |
| `PORT` | `8787` |
| `PUBLIC_URL` | starts a Cloudflare quick tunnel |
| `DOT_BRIDGE_CHECK_ROUTE` | off (set to `1` to check a permanent URL at startup) |
| `DOT_BRIDGE_ROOTS` | your home folder (`:`-separated list) |
| `DOT_BRIDGE_DIR` | `~/.dot-bridge` (tokens and activity log) |
