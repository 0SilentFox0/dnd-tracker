# 8.10 Нотатка ДМ у знайомствах — design

**Що.** Опційне поле «Нотатка ДМ» в обох видах знайомств (мікро-NPC і персонаж), окремо від публічного `description`. ДМ бачить і редагує його у формі, а в картці знайомства — блок із позначкою «Тільки ДМ». Гравцям не віддається ніколи.

**Дані.** `Acquaintance.dmNote String?` (`prisma/schema/core.prisma`), міграція expand-only `20261228000000_acquaintance_dm_note`: `ALTER TABLE "acquaintances" ADD COLUMN "dmNote" TEXT;` (RLS на таблиці вже є). Ліміт `ACQUAINTANCE_LIMITS.dmNote = 2000`.

**API.** Zod `createAcquaintanceSchema`/`updateAcquaintanceSchema`: `dmNote` — trimmed string ≤ ліміт, `nullable().optional()` (порожнє → `null`). `service.ts` `CreateAcquaintanceInput`/`createAcquaintance` передають поле. Маршрути запису вже `requireDM`.
**Гейт для гравця:** єдина точка мапінгу — `lib/utils/acquaintances/visibility.ts` `viewOne()` (whitelist): `dmNote` додається **лише** коли `viewer.isDM`; для гравця ключа немає взагалі. Це покриває GET-список, PrefetchedQuery сторінки і відповіді POST/PATCH (вони завжди DM-view). Інші шляхи перевірено: AI-інструменти лише створюють мікро-NPC (поле не додаємо), MCP/копіювання/експорт/Pusher знайомств не торкаються, mentions/index читають тільки id/name/avatar.

**UI.** `AcquaintanceForm` — `Textarea` «Нотатка ДМ (гравці не бачать)» для обох видів; `acquaintance-fields.ts` `payload()` шле `dmNote` для обох; `AcquaintanceEditBody` сіє початкове значення. `AcquaintanceCard` — якщо `item.dmNote`, блок з іконкою замка й підписом «Тільки ДМ». Тексти в `messages/{uk,en}/acquaintances.json`.

**Reuse.** Прецедент `WorldMarker.dmNote` (схема, i18n-ключ `world.dmNote`, тест на відсутність у гравця).

**Тести.** API: GET гравця — у кожному елементі немає ключа `dmNote`; GET ДМ — є; PATCH ДМ зберігає/очищує; гравець не може PATCH (вже 403). Unit `viewOne`. Картка: ДМ бачить блок, гравець — ні. Форма: поле для обох видів, payload містить `dmNote`.
