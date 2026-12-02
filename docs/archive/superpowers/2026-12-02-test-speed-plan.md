# План: прискорення тестів

Spec: `docs/superpowers/specs/2026-12-02-test-speed.md`. Виконую сам (конфіг + заміри), без SDD-агентів.

1. `vitest.config.mts`: `test.projects` = `unit` / `dom` / `isolated` / `ratchets`; класифікатор `vitest.projects.ts` (regex по вмісту; ratchets — явний список шляхів). Скрипти: `test:changed`/`test:related` з `--project '!ratchets'`, новий `test:ratchets`.
2. `vitest-setup.ts`: реєстр систем лише коли `!isolate` (env-прапорець проєкту); `beforeAll` — скидання DOM/storage.
3. `lib/test/install-systems.ts` + імпорт у файли `isolated`, що впали без реєстру.
4. Прогін `isolated` → дописати імпорти до нуля падінь; `unit`/`dom` з `--sequence.shuffle` ×3.
5. Топ повільних файлів — кеш спільних сканів (без зменшення `it`).
6. Навмисні поломки (3 шт.) → падіння в кожному проєкті; повний прогін, цифри «після» у spec; docs (`docs/architecture/testing` або CLAUDE.md Testing), STATUS.
