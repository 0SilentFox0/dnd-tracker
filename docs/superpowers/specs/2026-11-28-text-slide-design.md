# 2.16 Текстовий слайд у «Показі» — design

**Що.** Новий вид слайда `kind: 'text'`: заголовок + простий текст (рендер `MarkdownLite` — абзаци й таблиці), великим шрифтом по центру сцени на темному HUD-тлі, без зображення. ДМ додає в колоді кнопкою «Текст», гравець бачить синхронно, як будь-який слайд.

**Дані.** Без міграції (слайди — JSON у `slide_decks.slides`, копія — у `campaign_shows.slide`; рядки `campaign_shows` не видаляються, `seq` лише росте — не міняємо).
- `types/show.ts` `Slide`: `kind?: 'puzzle' | 'text'`, `text?: string`, `imageUrl` стає опційним (обов'язковий для image/puzzle). Хелпер `isTextSlide(slide)` у `lib/utils/show`.
- `lib/schemas/show.ts` `slideSchema`: `kind` — enum; refine: `text` ⇒ є `text` (1..`SLIDE_TEXT_MAX`) і немає `imageUrl`/`puzzle`; не-text ⇒ є `imageUrl`. `SLIDE_TEXT_MAX = 1500` у `lib/constants/show.ts` (ліміт Pusher 10 КБ на payload). `audience` дозволено, обкладинка — так само, як для звичайного слайда.

**Сервер.** `deck-store.ts`: `persistSlideImages` і збір URL для очистки пропускають слайди без `imageUrl`; `toDeckSummary.coverUrl` — перший слайд із зображенням. `show-command.ts`: `nextImageUrl` = `null` для текстового; `sameSlide` порівнює `text`. AI: `assistant/actions/show.ts` перевірку `publicUrl` — лише для слайдів із зображенням; `assistant/reads/show.ts` віддає `text` поточного слайда. AI-оп `addSlide` не розширюємо.

**UI.**
- Гравець/ДМ-сцена: `stageMode()` → `'text'`; `ShowStage` малює `TextSlideView` (`components/show/stage/`); `useSlideLayers` ключує шари за `slide.id` (кросфейд працює і для тексту); preload пропускає текст. `SlideCaption` для текстового не показується (заголовок у самому слайді).
- Редактор: `AddSlidesBar` — кнопка «Текст» (lucide `Type`), `useDeckEditor.upload.addText()` (за зразком `addPuzzle`) додає слайд і відкриває `SlideDialog`; у `SlideDialog` для text — `Textarea` з лічильником замість прев'ю зображення.
- Мініатюри: спільний `SlideThumb` (іконка тексту + заголовок/перші слова) у `SlideGrid`, `ShowDeckStrip`, `SlidePickerDialog`, `SlideTrack`, `ScenarioShowDock`.

**Reuse.** `MarkdownLite`, `addPuzzle`-шлях, `SlideDialog`, `AudiencePicker`, `publicSlide`/`playerShowView` (поле `text` іде гравцю як є, фільтр аудиторії працює автоматично).

**Тести.** Схема: text без imageUrl ок; text без тексту/задовгий/з imageUrl — помилка; image без imageUrl — помилка. `sameSlide` бачить зміну тексту; `nextImageUrl` null; `persistSlideImages` пропускає текст; `stageMode` 'text'; рендер `TextSlideView` (таблиця, абзаци); редактор додає текстовий слайд; мініатюра; AI-дія не відхиляє колоду з текстовим слайдом.
