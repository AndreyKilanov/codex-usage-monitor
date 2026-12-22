<p align="center"><img src="extension/icon.png" width="96" alt="Codex Usage Monitor"></p>

<h1 align="center">Codex Usage Monitor</h1>

<p align="center">
Your Codex <b>5-hour</b> and <b>weekly</b> limits, tokens by <b>day, model and project</b>,<br>
alerts and a pace forecast in the status bar of VS Code and Antigravity.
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
2. Download `codex-usage-monitor-<version>.vsix` from [Releases](https://github.com/AndreyKilanov/codex-usage-monitor/releases). In the editor, open **Extensions → ⋯ → Install from VSIX…**.
3. Click the **Codex** item in the status bar and choose **Open panel**. The Command Palette command is **Codex Usage: Open Panel**.

### Updates

Install the newer VSIX over the previous version. Reload the editor window if it still shows the old version.

## Device sync (optional)

Connect Google Drive in Codex on each computer using the same Google account. Click the status bar indicator and choose **Connect Google Drive** in the quick menu or panel on each device. Once connected, the menu offers **Sync now**. The extension finds your private **Codex Usage Monitor** spreadsheet or creates it and saves the settings automatically. Finish setup on the first device before connecting the next. If there are multiple matches or the sheet is shared, setup stops. Existing configurations keep working.

Google Drive requires a local Codex App Server with direct MCP calls and Sheets read/write access. Each device owns a Codex-UUID tab. Leave those tabs unchanged. To hide your hostname, set `codexUsage.sync.deviceName` before connecting.

**Shared folder option** — in User Settings set `codexUsage.sync.provider` to `folder` and set `codexUsage.sync.directory` to the absolute path of an existing shared folder on each computer. Each device replaces its own JSON snapshot under CodexUsageSync. Your file provider handles replication.

For folder sync turn on `codexUsage.sync.enabled`. To disconnect either provider, turn it off. Sync runs every 60 seconds (`codexUsage.sync.interval`, minimum 30) while the extension runs. The panel shows last sync and activity, lets you retry, rename this computer, exclude peers locally or select one device for charts and CSV. Account quotas remain unchanged. The combined view counts the latest copy of each session once. A failed connection keeps the last successful view in memory and retries automatically.

Snapshots contain up to 36 days of hourly token counts, models, activity times, device ID and name, hashed session and project IDs. Project folder names require `codexUsage.sync.includeProjectNames` on the sending computer for cross-device project matching. Session text, full paths and credentials are excluded. The 4 MiB limit applies before compression. Compression does not encrypt data. Keep the destination private. Disabling sync stops updates and leaves existing snapshots and provider history in place.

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

<p align="center"><b>Codex Usage Monitor</b> показывает остаток лимитов Codex на <b>5 часов</b> и на <b>неделю</b>, а также расход токенов по <b>дням, моделям и проектам</b>. Всё это в строке состояния VS Code и Antigravity.</p>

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
2. Скачайте `codex-usage-monitor-<version>.vsix` из [релизов](https://github.com/AndreyKilanov/codex-usage-monitor/releases). В редакторе откройте **Extensions → ⋯ → Install from VSIX…**.
3. Нажмите на индикатор **Codex** и выберите **Открыть панель**. Через палитру команд панель открывается командой **Codex Usage: открыть панель**.

Для обновления установите новый VSIX поверх предыдущей версии. Перезагрузите окно редактора, если оно ещё показывает старую версию.

## Синхронизация устройств

Подключите Google Диск в Codex с одним аккаунтом Google на всех компьютерах. Нажмите на индикатор в строке состояния и выберите **Подключить Google Drive** в быстром меню или панели. После подключения в меню появится **Синхронизировать**. Расширение найдёт вашу личную таблицу **Codex Usage Monitor** или создаст её. После первого подключения повторите на другом компьютере. При совпадении нескольких таблиц или общем доступе подключение остановится.

По умолчанию синхронизация выключена. При подключении передаются имя устройства, модели, время активности, почасовые счётчики за 36 дней и хеши идентификаторов сессий и проектов. Названия проектов передаются только при включённом `codexUsage.sync.includeProjectNames`. Чтобы скрыть имя компьютера, заранее задайте `codexUsage.sync.deviceName`. Отключить обмен можно через `codexUsage.sync.enabled`. Сохранённые данные останутся в таблице.

В панели можно выбрать устройство для графиков и CSV, исключить его из общей статистики или обновить данные вручную. Для обмена через общую папку выберите `folder` в `codexUsage.sync.provider`, задайте путь в `codexUsage.sync.directory` и включите синхронизацию.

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
