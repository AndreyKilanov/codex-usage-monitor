<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/extension/icon.png" width="96" alt="Codex Usage Monitor"></p>

<h1 align="center">Codex Usage Monitor</h1>

<p align="center">
Your Codex <b>5-hour</b> and <b>weekly</b> limits, tokens by <b>day, model and project</b>,<br>
alerts and a pace forecast in the status bar of VS Code and Antigravity.
</p>

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/statusbar.png" width="700" alt="Status bar item and quota tooltip"></p>
<p align="center"><sub>The status bar item and its hover tooltip.</sub></p>

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/panel-dark.png" width="640" alt="Codex usage panel in a dark theme"></p>
<p align="center"><sub>The panel follows your editor theme. Previews use sample data.</sub></p>

> **Unofficial extension for OpenAI Codex.**

## What you get

| Feature | What it shows |
| --- | --- |
| **Status bar and hover** | 5-hour and weekly quota remaining, reset countdowns and today's tokens. Yellow at 20% remaining and red at 10% by default. |
| **Panel** | Token charts for today, 7 days and 30 days. Click a bar for its breakdown, or switch between all projects and the open folder. |
| **Token breakdown** | Cache reads, cache writes, new input and output, plus the ten most recent sessions. |
| **Alerts and forecast** | Threshold and reset notifications, with a 5-hour forecast when there are enough readings. |
| **CSV export** | Daily totals by model or project, or a long table of daily breakdowns. |
| **Languages** | English and Russian. |

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/panel-light.png" width="640" alt="Codex usage panel in a light theme"></p>

## Setup

Sign in with ChatGPT in the official Codex IDE extension or in Codex CLI. Open **Codex Usage: Open Panel** from the Command Palette, or click the **Codex** status bar item and choose **Open panel**.

The extension reads local Codex session counters for token totals. Account limits are refreshed using your existing Codex sign-in through Codex App Server. Set `codexUsage.showRemainingLimits` to `false` to show the quota used.

See the [full documentation](https://github.com/AndreyKilanov/codex-usage-monitor#readme) and [русскую версию](https://github.com/AndreyKilanov/codex-usage-monitor#русская-версия).

## Device sync (optional)

Connect Google Drive in Codex on each computer using the same Google account. Click the status bar indicator and choose **Connect Google Drive** in the quick menu or panel on each device. Once connected, the menu offers **Sync now**. The extension finds your private **Codex Usage Monitor** spreadsheet or creates it and saves the settings automatically. Finish setup on the first device before connecting the next. If there are multiple matches or the sheet is shared, setup stops. Existing configurations keep working.

Google Drive requires a local Codex App Server with direct MCP calls and Sheets read/write access. Each device owns a Codex-UUID tab. Leave those tabs unchanged. To hide your hostname, set `codexUsage.sync.deviceName` before connecting.

**Shared folder option** — in User Settings set `codexUsage.sync.provider` to `folder` and set `codexUsage.sync.directory` to the absolute path of an existing shared folder on each computer. Each device replaces its own JSON snapshot under CodexUsageSync. Your file provider handles replication.

For folder sync turn on `codexUsage.sync.enabled`. To disconnect either provider, turn it off. Sync runs every 60 seconds (`codexUsage.sync.interval`, minimum 30) while the extension runs. The panel shows last sync and activity, lets you retry, rename this computer, exclude peers locally or select one device for charts and CSV. Account quotas remain unchanged. The combined view counts the latest copy of each session once. A failed connection keeps the last successful view in memory and retries automatically.

Snapshots contain up to 36 days of hourly token counts, models, activity times, device ID and name, hashed session and project IDs. Project folder names require `codexUsage.sync.includeProjectNames` on the sending computer for cross-device project matching. Session text, full paths and credentials are excluded. The 4 MiB limit applies before compression. Compression does not encrypt data. Keep the destination private. Disabling sync stops updates and leaves existing snapshots and provider history in place.
