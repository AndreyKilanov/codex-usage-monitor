<p align="center"><img src="extension/icon.png" width="96" alt="Codex Usage Monitor"></p>

<h1 align="center">Codex Usage Monitor</h1>

<p align="center">
Your Codex <b>5-hour</b> and <b>weekly</b> limits, tokens by <b>day, model and project</b>,<br>
plus optional sync across computers in VS Code and Antigravity.
</p>

<p align="center">
<a href="https://github.com/AndreyKilanov/codex-usage-monitor/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/AndreyKilanov/codex-usage-monitor?label=release&amp;color=40e0d0"></a>
<a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-7aa2ff"></a>
</p>

<p align="center"><a href="#русская-версия">Русская версия ↓</a></p>

<p align="center"><img src="assets/statusbar.png" width="700" alt="Codex status bar item with two quota windows and today's tokens"></p>
<p align="center"><sub>The status bar item and its hover tooltip.</sub></p>

<p align="center"><img src="assets/panel-dark.png" width="640" alt="Codex usage panel, dark theme"></p>
<p align="center"><sub>Panel previews use the extension's own layout and sample data.</sub></p>

> **Unofficial extension for OpenAI Codex.**

## What you get

| Feature | What it shows |
| --- | --- |
| **Status bar** | 5-hour and weekly quota remaining, plus today's tokens. Yellow at 20% remaining, red at 10% by default. |
| **Hover** | Coloured quota bars, reset countdowns, today's tokens and session count. |
| **Menu** | Open the panel, copy a one-line summary, export CSV, refresh, open the data folder or go to the Codex account usage page. |
| **Device sync** | Compare daily usage across computers via Google Drive or a shared folder. Filter charts and CSV by device. |
| **Panel** | Quota gauges and token charts for today, 7 days and 30 days. Click a bar for its model, project and token breakdown. Switch between all projects and the folder open in the editor. |
| **Token breakdown** | Cache reads, cache writes, new input and output, when Codex reports them. The recent session list shows the latest ten sessions. |
| **Alerts and forecast** | Notifications when tracked limits cross a threshold or reset. A 5-hour pace forecast appears once there are enough measurements and the limit would run out before reset. |
| **CSV export** | Daily model totals, daily project totals, or a long table with daily token breakdowns. |
| **Languages** | English and Russian, following the editor language by default. |

<p align="center"><img src="assets/panel-light.png" width="640" alt="Codex usage panel, light theme, 30 days, one project"></p>

## How it works

There are two sources of data:

- **Account limits** come from [Codex App Server](https://learn.chatgpt.com/docs/app-server), using the existing Codex sign-in. The monitor asks for a fresh reading every two minutes. When account limits are unavailable, it can show a recent snapshot from a local session and labels it accordingly.
- **Token counts** come from local files in `sessions` and `archived_sessions` under `CODEX_HOME` (usually `~/.codex`). The extension reads the counters and builds the summaries in memory. Session files stay on disk and the extension never uploads them.

## Install

1. Sign in with ChatGPT in the official Codex IDE extension or in Codex CLI.
2. Install from [Open VSX](https://open-vsx.org/extension/andreykilanov/codex-usage-monitor) or download `codex-usage-monitor-<version>.vsix` from [Releases](https://github.com/AndreyKilanov/codex-usage-monitor/releases). In the editor, open **Extensions → ⋯ → Install from VSIX…**.
3. Click the **Codex** item in the status bar and choose **Open panel**. The Command Palette command is **Codex Usage: Open Panel**.

### Updates

Install the newer VSIX over the previous version. Reload the editor window if it still shows the old version.

## Device sync (optional)

Compare today's usage across computers. Each row shows the token count, share of the daily total and last activity. **All devices** counts each session once. Select a computer to filter charts and CSV exports. Account limits stay the same.

<p align="center"><img src="assets/devices-en.png" width="640" alt="Daily tokens on two computers with activity times, usage shares and device controls"></p>

### Connect Google Drive

1. Connect Google Drive in Codex on each computer using the same Google account. Codex App Server needs direct MCP calls and read/write access to Google Sheets.
2. Click the **Codex** status bar item and choose **Connect Google Drive** in the quick menu or panel. The extension finds or creates a private spreadsheet named **Codex Usage Monitor**. If matching sheets are duplicated or shared, check their names and permissions before retrying.
3. Wait for the first sync, then repeat on the next computer. Each device writes to its own tab. Leave the tabs unchanged.

<p align="center"><img src="assets/connect-en.png" width="640" alt="Connect Google Drive button with a preview of the device name and data to be synced"></p>

**Sync now** refreshes the list. **Rename** changes this device's label. **Exclude** removes a device from totals on this computer and keeps its data intact. The panel shows the last sync time and adapts to narrow editor columns.

### Shared folder and privacy

For a shared folder, set `codexUsage.sync.provider` to `folder`, point `codexUsage.sync.directory` at an existing synchronized folder on each computer and enable `codexUsage.sync.enabled`. Your file provider replicates the JSON snapshots in `CodexUsageSync`.

- Sync is off by default. While the extension runs, it checks every 60 seconds by default (`codexUsage.sync.interval`, minimum 30). On connection failure it keeps the last view in memory and retries.
- Snapshots contain up to 36 days of hourly token counts, models, activity times, device ID and name, and hashed session and project IDs. Session text, full paths and credentials stay local.
- Set `codexUsage.sync.deviceName` before connecting to hide your hostname. Enable `codexUsage.sync.includeProjectNames` on sending devices for cross-device project matching.
- Keep the destination private. Snapshots are limited to 4 MiB before compression. Compression does not encrypt data. Turning off `codexUsage.sync.enabled` leaves existing snapshots and provider history in place.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `codexUsage.language` | `auto` | Follow the editor language, or choose `en` or `ru`. |
| `codexUsage.clickAction` | `menu` | Open the `menu` or the `panel` directly. |
| `codexUsage.showRemainingLimits` | `true` | Show quota remaining. Set to `false` to show quota used. |
| `codexUsage.showFiveHour`, `codexUsage.showWeek`, `codexUsage.showToday` | `true` | Choose which values appear in the status bar. |
| `codexUsage.showResetTimer`, `codexUsage.showWeekResetTimer` | `false` | Show the reset countdown beside the corresponding status bar value. |
| `codexUsage.warnAt`, `codexUsage.critAt` | `80`, `90` | Warning and critical thresholds measured as percentages of quota used. |
| `codexUsage.notifications`, `codexUsage.notifyOnReset` | `true` | Notify when a tracked limit crosses a threshold or a previously high limit resets. |
| `codexUsage.accountLimits` | `true` | Refresh account limits through Codex App Server. |
| `codexUsage.refreshIntervalSeconds` | `30` | How often to check local session files. |
| `codexUsage.csvDelimiter` | `auto` | Use a semicolon in Russian and a comma in English, or choose comma, semicolon or tab. |
| `codexUsage.numberGrouping` | `auto` | Follow the language, or choose space, dot, comma or none. |

Commands: **Codex Usage: Open Panel**, **Refresh**, **Export CSV**, **Open data folder** and **Open account limits**.

## Good to know

- **Quotas are account-wide.** Token counts cover the selected devices.
- Large token totals often come from cache reads. Use the quota percentages to see how much of a limit remains.
- Each project is identified by its session's working folder. Same-named folders are distinguished by their parent folder or a short identifier.
- A token category with zero usage is hidden. Some versions of Codex record cache writes as zero.

## Troubleshooting

1. **The status bar says “no data.”** Check the folder shown in the tooltip and make sure Codex has written a local session there.
2. **There are tokens but a quota shows “—.”** Check the Codex sign-in and whether the account reports that window. Use **Codex Usage: Refresh** to request a fresh reading.
3. **Using WSL, SSH, or a remote editor window?** Check that the extension host can see the same Codex binary and `CODEX_HOME` as the sessions you want to monitor.

## Build from source

```bash
git clone https://github.com/AndreyKilanov/codex-usage-monitor.git
cd codex-usage-monitor
npm test
npm run typecheck
npm run build
```

The Bash build uses Python 3 and zip and writes `dist/codex-usage-monitor-<version>.vsix`. Alternatively, run `npx @vscode/vsce package --no-dependencies` from `extension`.

## License

[MIT](LICENSE) © 2026 Andrey Kilanov

---

# Русская версия

<p align="center"><b>Codex Usage Monitor</b> показывает остаток лимитов Codex на <b>5 часов</b> и на <b>неделю</b>, а также расход токенов по <b>дням, моделям и проектам</b>. В VS Code и Antigravity можно объединить статистику нескольких компьютеров.</p>

> **Неофициальное расширение для OpenAI Codex.**

<p align="center"><img src="assets/statusbar-ru.png" width="700" alt="Индикатор Codex и подсказка с лимитами и расходом токенов"></p>
<p align="center"><img src="assets/panel-ru.png" width="640" alt="Панель расхода Codex на русском языке"></p>
<p align="center"><sub>На изображениях показана панель расширения с тестовыми данными.</sub></p>

## Что умеет

| Возможность | Что показывает |
| --- | --- |
| **Строка состояния** | Остаток 5-часового и недельного лимитов, расход токенов за сегодня. При остатке 20% индикатор становится жёлтым, при 10% — красным. |
| **Подсказка** | Цветные шкалы, время до сброса, токены и число сессий за сегодня. |
| **Меню** | Панель, копирование сводки, экспорт CSV, обновление, папка с данными, настройки и страница лимитов Codex. |
| **Устройства** | Синхронизация через Google Диск или общую папку, расход по компьютерам и фильтр для графиков и CSV. |
| **Панель** | Графики за сегодня, 7 и 30 дней. Клик по столбцу показывает разбивку за этот час или день. Переключатель позволяет смотреть все проекты или только открытую папку. |
| **Состав токенов** | Чтение и запись кэша, новый запрос и ответ, если Codex передал эти значения. Можно открыть подробности последних десяти сессий. |
| **Оповещения и прогноз** | Уведомления при достижении порога и сбросе лимита. Прогноз показывает, когда закончится 5-часовой лимит, если измерений достаточно и это произойдёт до сброса. |
| **Экспорт CSV** | По дням и моделям, по дням и проектам или построчная разбивка. |
| **Языки** | Русский и английский. По умолчанию используется язык редактора. |

## Как это устроено

- **Лимиты аккаунта** обновляются каждые две минуты через [Codex App Server](https://learn.chatgpt.com/docs/app-server). Он использует существующий вход в Codex. Если получить лимиты аккаунта не удалось, расширение может показать свежий снимок из локальной сессии и укажет источник.
- **Токены** берутся из локальных журналов `sessions` и `archived_sessions` в папке `CODEX_HOME` (обычно `~/.codex`). Расширение считает статистику в памяти и не выгружает журналы.

## Установка

1. Войдите через ChatGPT в официальном расширении Codex или в Codex CLI.
2. Установите расширение из [Open VSX](https://open-vsx.org/extension/andreykilanov/codex-usage-monitor) или скачайте `codex-usage-monitor-<version>.vsix` из [релизов](https://github.com/AndreyKilanov/codex-usage-monitor/releases). В редакторе откройте **Extensions → ⋯ → Install from VSIX…**.
3. Нажмите на индикатор **Codex** и выберите **Открыть панель**. Через палитру команд панель открывается командой **Codex Usage: открыть панель**.

Для обновления установите новый VSIX поверх предыдущей версии. Перезагрузите окно редактора, если оно ещё показывает старую версию.

## Синхронизация устройств

В режиме **Все устройства** видно, сколько токенов за сегодня потратил каждый компьютер и когда он был активен. Одна и та же сессия учитывается один раз. Выберите устройство в списке, чтобы отфильтровать графики и экспорт CSV. Лимиты остаются общими для аккаунта.

<p align="center"><img src="assets/devices-ru.png" width="640" alt="Расход за сегодня, доля и время активности двух компьютеров"></p>

### Подключение Google Диска

1. Подключите Google Диск в Codex на обоих компьютерах через один аккаунт Google. Нужна поддержка прямых вызовов MCP и доступ к Google Таблицам на чтение и запись.
2. Нажмите на индикатор **Codex** и выберите **Подключить Google Drive** в быстром меню или панели. Расширение найдёт или создаст личную таблицу **Codex Usage Monitor**. Если найдено несколько таблиц или включён общий доступ, проверьте названия и права доступа.
3. Дождитесь первой синхронизации и повторите подключение на другом компьютере. Каждое устройство записывает данные на свой лист. Не меняйте эти листы вручную.

<p align="center"><img src="assets/connect-ru.png" width="640" alt="Кнопка подключения Google Drive и перечень передаваемых данных"></p>

Кнопка **Синхронизировать** обновляет данные вручную. **Переименовать** меняет имя текущего компьютера. **Исключить** убирает устройство из общей статистики на этом компьютере, сохраняя данные. На узкой панели расход и шкала переходят на отдельную строку.

### Общая папка и приватность

Для обмена через общую папку выберите `folder` в `codexUsage.sync.provider`, укажите путь к существующей синхронизируемой папке в `codexUsage.sync.directory` и включите `codexUsage.sync.enabled` на каждом компьютере.

- По умолчанию обмен выключен. После подключения расширение обновляет данные каждые 60 секунд. Интервал задаёт `codexUsage.sync.interval`, минимум 30 секунд.
- Передаются почасовые счётчики за 36 дней, модели, время активности, имя и идентификатор устройства, хеши идентификаторов сессий и проектов. Переписка, полные пути и данные авторизации остаются на компьютере.
- Чтобы скрыть имя компьютера, заранее задайте `codexUsage.sync.deviceName`. Для сопоставления проектов на разных устройствах включите `codexUsage.sync.includeProjectNames` на отправляющих компьютерах.
- Храните данные в личной папке или таблице. Сжатие не шифрует данные. Отключение `codexUsage.sync.enabled` оставляет ранее переданные данные в хранилище.

## Настройки

| Настройка | По умолчанию | Что делает |
| --- | --- | --- |
| `codexUsage.showRemainingLimits` | `true` | Показывает остаток. При `false` отображается израсходованная доля. |
| `codexUsage.warnAt`, `codexUsage.critAt` | `80`, `90` | Пороги жёлтой и красной подсветки в процентах использованного лимита. |
| `codexUsage.accountLimits` | `true` | Обновляет лимиты аккаунта через Codex App Server. |
| `codexUsage.language` | `auto` | Выбирает язык редактора, русский (`ru`) или английский (`en`). |

Остальные параметры перечислены в [полной таблице настроек](#settings).

## Что важно знать

- Лимиты относятся ко всему аккаунту. Расход токенов зависит от выбранных устройств.
- Чтение кэша входит в общий расход токенов. Остаток лимита смотрите по процентам.
- Проект определяется по рабочей папке сессии. Одноимённые папки различаются по имени родительской папки или короткому идентификатору.
- Категории с нулевым расходом скрыты. Если Codex вернул ноль токенов записи в кэш, эта строка не появится.

## Если в строке состояния «нет данных»

1. Посмотрите, какую папку ищет расширение. Путь указан в подсказке индикатора. Проверьте, что Codex уже сохранил в неё локальную сессию.
2. Если токены есть, а вместо лимита отображается «—», проверьте вход в Codex и выполните **Codex Usage: обновить**.
3. В WSL, SSH или другом удалённом окне убедитесь, что расширению видны тот же исполняемый файл Codex и тот же `CODEX_HOME`.
