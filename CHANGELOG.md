# Changelog

## 0.2.3

- Compare daily token counts and shares in aligned device rows. Last activity appears under each device name, with the last sync time above the list.
- The device selector has a rounded menu in supported editors. Narrow panels move token counts and progress bars below each name.
- Added setup and device screenshots in English and Russian to the repository and extension guides.

## 0.2.2

- Connect Google Drive or run an existing sync directly from the status bar quick menu.

## 0.2.1

- Connect Google Drive from the panel. Setup finds or creates a private spreadsheet and saves device settings automatically.

## 0.2.0

- Optional device sync via a shared folder or Google Sheets through Codex MCP.
- Device selection for charts and CSV, daily totals by device, local exclusions, rename, activity and sync diagnostics.

## 0.1.2

**First public release.** Install the VSIX in Antigravity or VS Code, then open the panel from the Codex status bar item.

- **Remaining limits.** The status bar, tooltip and panel show the remaining 5-hour and weekly quota by default. Set `codexUsage.showRemainingLimits` to `false` to see the used share. The default warning and critical colours appear at 20% and 10% remaining.
- **Account limits.** The extension reads quotas through Codex App Server and can use a recent local snapshot when the account request is unavailable. Reset countdowns, alerts and the 5-hour pace forecast are available for the standard quota windows.
- **Panel.** Charts cover today, 7 days and 30 days. Click a bar to see its model, project and token breakdown, or switch to the open project. Open a recent session for its models, token split and time span.
- **Local token history.** Token totals come from saved Codex sessions, including cache reads and writes where reported. CSV export supports daily totals by model or project and a longer daily breakdown.
- **Russian interface.** Corrected the display of Russian panel captions and settings.
- **Extension icon.** Changed the inner arc to turquoise.
