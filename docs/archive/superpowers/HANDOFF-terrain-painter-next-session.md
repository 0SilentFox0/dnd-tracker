# Handoff: terrain painter — виконання (нова сесія)

Гілка `feat/terrain-painter` (spec 3e4aca5c5, плани 0b56f0fe7). Нічого не пушити.
Власник обрав **subagent-driven**: виконавці — Sonnet, без рев'ю кожної задачі, один фінальний рев'ю (Opus) на частину. Тести — повний suite раз у кінці частини, ніколи паралельно.

## Що робити

1. Прочитати `docs/archive/superpowers/2026-12-17-terrain-painter-README.md` і план частини 1 (`…-part1-core.md`); spec — `docs/archive/superpowers/2026-12-17-terrain-painter-design.md`.
2. Запустити частину 1 (ядро) через superpowers:subagent-driven-development в основній папці на `feat/terrain-painter`.
3. Паралельно **стежити за генерацією штампів** (нижче); коли вона завершиться — виконати частину 5 (`…-part5-assets.md`) у worktree `../dnd-tracker-terrain-assets`, Task 4 імпортує готовий результат замість нової генерації.
4. Частини 2–4 — лише після злиття ядра, у власних worktree.

## Генерація штампів (стан 2026-12-17 ~15:00)

`SP=/private/tmp/claude-501/-Users-silentfox-Work-dnd-tracker/1c0ef44d-9a87-456c-885c-a5ea9b54465b/scratchpad`

- Color: 72/72 аркуші згенеровано й нарізано, рев'ю контакт-аркушів не зроблено.
- Ink: ~13/72 (tree 4/4, pine 2/4, mountain/mountain-snow частково). Ще не почато: pine-snow, palm, tree-dead, hill, volcano, mountain-range, village, town, city, castle, tower, ruins. Орієнтовно 1.5–2 год.
- Процеси: `python3 run3.py` (PID 1323, resumable) + watcher (PID 8958), який один раз перезапускає `run3.py` після 1323, щоб дозаповнити ink mountain/mountain-snow. Перевірка: `pgrep -fl run3.py`. API — Draw Things :7860.
- Сирі аркуші: `$SP/raw/r3/{style}__{cat}__{n}.png`; лог `$SP/raw/r3.log`; стан `$SP/world-proto/stamps/state.json`.
- Нарізані: `$SP/world-proto/stamps/{color,ink}/{cat}/NN.png` + `manifest.json` (переписується `slice3.py`).
- **Ознака завершення:** нема процесу `run3.py`, у `$SP/raw/r3` 144 PNG (72 color + 72 ink), лог не росте.

### Як стежити

- Генерацію веде сесія-teammate `stamp-gen` (з сесії `world-map-brush-research`). Якщо вона жива (`ListAgents`) — її фінальне повідомлення і є сигналом «готово»; до нього не імпортувати.
- Якщо `stamp-gen` уже нема — стежити самостійно через `Monitor` з until-циклом (`until ! pgrep -f run3.py >/dev/null; do sleep 300; done`), без частого опитування. Після завершення виконати кроки:
  1. `cd $SP/stampgen && python3 slice3.py` (ідемпотентний).
  2. Контакт-аркуші для власника: `python3 contact3.py <style> <cat>` → `$SP/contact/r3_{style}-{cat}.png`; показати власнику.
  3. Якщо після дедупу в категорії/стилі < ~10 штампів — `EXTRA=2 python3 run3.py` (resumable), потім ще раз `slice3.py`.
  4. Скопіювати в `docs/research/terrain-painter-spike/{stamps,stampgen}` (окремий docs-коміт), далі — частина 5.
- Scratchpad старої сесії може зникнути: скопіювати результати в репо одразу після завершення.
