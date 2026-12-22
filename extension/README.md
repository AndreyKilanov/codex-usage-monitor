<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/extension/icon.png" width="96" alt="Codex Usage Monitor"></p>

<h1 align="center">Codex Usage Monitor</h1>

<p align="center">
Your Codex <b>5-hour</b> and <b>weekly</b> limits, tokens by <b>day, model and project</b>,<br>
plus optional sync across computers in VS Code and Antigravity.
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
| **Device sync** | Compare daily usage across computers via Google Drive or a shared folder. Filter charts and CSV by device. |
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

Compare today's usage across computers. Each row shows the token count, share of the daily total and last activity. **All devices** counts each session once. Select a computer to filter charts and CSV exports. Account limits stay the same.

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/devices-en.png" width="640" alt="Daily tokens on two computers with activity times, usage shares and device controls"></p>

### Connect Google Drive

1. Connect Google Drive in Codex on each computer using the same Google account. Codex App Server needs direct MCP calls and read/write access to Google Sheets.
2. Click the **Codex** status bar item and choose **Connect Google Drive** in the quick menu or panel. The extension finds or creates a private spreadsheet named **Codex Usage Monitor**. If matching sheets are duplicated or shared, check their names and permissions before retrying.
3. Wait for the first sync, then repeat on the next computer. Each device writes to its own tab. Leave the tabs unchanged.

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/connect-en.png" width="640" alt="Connect Google Drive button with a preview of the device name and data to be synced"></p>

**Sync now** refreshes the list. **Rename** changes this device's label. **Exclude** removes a device from totals on this computer and keeps its data intact. The panel shows the last sync time and adapts to narrow editor columns.

### Shared folder and privacy

For a shared folder, set `codexUsage.sync.provider` to `folder`, point `codexUsage.sync.directory` at an existing synchronized folder on each computer and enable `codexUsage.sync.enabled`. Your file provider replicates the JSON snapshots in `CodexUsageSync`.

- Sync is off by default. While the extension runs, it checks every 60 seconds by default (`codexUsage.sync.interval`, minimum 30). On connection failure it keeps the last view in memory and retries.
- Snapshots contain up to 36 days of hourly token counts, models, activity times, device ID and name, and hashed session and project IDs. Session text, full paths and credentials stay local.
- Set `codexUsage.sync.deviceName` before connecting to hide your hostname. Enable `codexUsage.sync.includeProjectNames` on sending devices for cross-device project matching.
- Keep the destination private. Snapshots are limited to 4 MiB before compression. Compression does not encrypt data. Turning off `codexUsage.sync.enabled` leaves existing snapshots and provider history in place.

## Синхронизация устройств

В режиме **Все устройства** видно, сколько токенов за сегодня потратил каждый компьютер и когда он был активен. Одна и та же сессия учитывается один раз. Выберите устройство в списке, чтобы отфильтровать графики и экспорт CSV. Лимиты остаются общими для аккаунта.

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/devices-ru.png" width="640" alt="Расход за сегодня, доля и время активности двух компьютеров"></p>

### Подключение Google Диска

1. Подключите Google Диск в Codex на обоих компьютерах через один аккаунт Google. Нужна поддержка прямых вызовов MCP и доступ к Google Таблицам на чтение и запись.
2. Нажмите на индикатор **Codex** и выберите **Подключить Google Drive** в быстром меню или панели. Расширение найдёт или создаст личную таблицу **Codex Usage Monitor**. Если найдено несколько таблиц или включён общий доступ, проверьте названия и права доступа.
3. Дождитесь первой синхронизации и повторите подключение на другом компьютере. Каждое устройство записывает данные на свой лист. Не меняйте эти листы вручную.

<p align="center"><img src="https://raw.githubusercontent.com/AndreyKilanov/codex-usage-monitor/main/assets/connect-ru.png" width="640" alt="Кнопка подключения Google Drive и перечень передаваемых данных"></p>

Кнопка **Синхронизировать** обновляет данные вручную. **Переименовать** меняет имя текущего компьютера. **Исключить** убирает устройство из общей статистики на этом компьютере, сохраняя данные. На узкой панели расход и шкала переходят на отдельную строку.

### Общая папка и приватность

Для обмена через общую папку выберите `folder` в `codexUsage.sync.provider`, укажите путь к существующей синхронизируемой папке в `codexUsage.sync.directory` и включите `codexUsage.sync.enabled` на каждом компьютере.

- По умолчанию обмен выключен. После подключения расширение обновляет данные каждые 60 секунд. Интервал задаёт `codexUsage.sync.interval`, минимум 30 секунд.
- Передаются почасовые счётчики за 36 дней, модели, время активности, имя и идентификатор устройства, хеши идентификаторов сессий и проектов. Переписка, полные пути и данные авторизации остаются на компьютере.
- Чтобы скрыть имя компьютера, заранее задайте `codexUsage.sync.deviceName`. Для сопоставления проектов на разных устройствах включите `codexUsage.sync.includeProjectNames` на отправляющих компьютерах.
- Храните данные в личной папке или таблице. Сжатие не шифрует данные. Отключение `codexUsage.sync.enabled` оставляет ранее переданные данные в хранилище.
