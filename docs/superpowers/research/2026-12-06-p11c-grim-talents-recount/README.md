# Ч11c — перерахунок талантів Grim і межа частини

Дата: 2026-12-08, main `2861c3e88`. Три Opus-агенти перерахували 169 не-FULL рядків за каноном `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`. Код не змінювався. Таблиці рядків і дизайни можливостей:

- [group-A.md](group-A.md) — тести навичок: SK_SITUATIONAL, SK, ключ NARR, TRADE (56 рядків);
- [group-B.md](group-B.md) — бій: OPT, ATKPEN, TERRAIN, DMG, CG, IMM, HEALMOD, CM_DERIVED, DR-1 (54 рядки);
- [group-C.md](group-C.md) — NARRATIVE, вибір заклинань, ADVANCE_FREE, ONCE, CASTMOD, SENSE і поодинокі рядки (59 рядків).

77 FULL-рядків не перевіряли повторно. Виняток — баг SIT нижче, який зачіпає й частину з них.

## 1. Метрика зараз і ціль

`pnpm content:coverage --template grim-d100` → talents 246 = FULL 77 / PARTIAL 55 / NONE 82 / NARR 32. Знаменник 214, FULL 36,0 %, F+P 61,7 %. 79 NONE-рядків мають порожні `abilities`. Три DMG-рядки мають вердикт PARTIAL, але без ефектів, тому метрика рахує їх як NONE.

Чесний NARR після перерахунку — 28 рядків:
- −9 нечесних: dutiful-aide, face-changer, jack-of-repairs, lawless-earner, memory-palace, minor-gift, saddle-hardened, tongue-for-tongues, wild-spark;
- +5 нових: lip-reader, tail-master, quibbler, always-ready, roadside-brewer (предметів і крафту в Grim немає);
- підсумок: 32 − 9 + 5 = NARR 28, знаменник 218.

**Ціль:** FULL ≥ 175 (80 % від 218) і F+P ≥ 208, тобто NONE ≤ 10.

## 2. Знахідки поза метрикою

1. **Баг SIT (A §0).** `wfrpTestMod` безумовний: `systems/wfrp/rules/percentile/test-bonus.ts:116` фільтрує лише ключ тесту. Через це ситуативні бонуси діють у кожному тесті навички. Наприклад, steel-nerves і unbowed-will дають Advantage на кожен тест Cool у бою. SIT-1 виправляє це.
2. **Баг даних artist-s-gift ×4:** у даних `sl:1`, а за каноном має бути `advantage` (C).
3. **Lore Casting через `wfrpSpellList` видає весь список Lore.** За каноном (p115) дається 1 заклинання, а решта купується за XP (C, SPELL-2).
4. **Тести зняття стану (Poisoned) і хвороб не читають `wfrpTestMod`** (C, TG-1).
5. **WFRP не накладає штраф за темряву** (канон p130). Через це darkvision у deep-sight і twilight-eyes нічого не дає в кидках (C, DARK-1).
6. **Ручна кнопка Frenzy доступна всім персонажам,** а не лише тим, хто має талант (B).

## 3. Спільні можливості

| ID | Розмір | Що | Рядки |
|---|---|---|---|
| SIT-1 | M | `wfrpTestMod.when` — закритий перелік ситуацій (~29 ключів, i18n). Рушій зараховує бонус, коли збігається група тесту (`fear` нова). На аркуші — галочки ситуацій у діалозі кидку | A 27, B 2, C ~2 |
| UNITS-1 | S | `wfrpTestMod.unitsSl` — на успіху SL = max(SL, одиниці кубика). Логіка вже є в `downtime/roll.ts:51` | A 4+, C |
| COND-1 = CG-1 | M | Одна точка `applyWfrpConditionTo`: `wfrpConditionGuard` (на −N рівнів стану або тест, щоб уникнути) | B 4, A 2 (spring-back, danger-sense) |
| B S-пакет | S | VAL-1 (валідатор пускає `wfrpReroll`), TAL-1 (10 `TALENT_KINDS` із гачками), ATK-1 `wfrpAttackModFloor`, ATK-2, IMM-1 `wfrpFearless {group}`, DMG-1, HEAL-1, CMD-1 | B ~32 |
| C S-пакет | S | CAST-1, CORR-1, DT-1, EXCL-1, TG-1 | C ~8 |
| ADV-1 | M | Талант робить навичку кар'єрною або дає фіксовану ціну підвищення | C 11 (ADVANCE_FREE ×10, Linguistics) |
| SPELL-1/2 | M+M | `wfrpSpellPick {spellLists, count}` (minor-gift, wild-spark) і докупівля заклинань за XP | C |
| ONCE-1 | M | `wfrpSessionPower` + `resources.sessionUsed`, скидання на початку сесії | C |
| OPT-2/3/4 | M–L | Вибір «пожертвуй шкодою» після кидка через `ctx.crit.negate`; реактивні удари (Riposte, Reaction Strike, Fast Shot, Relentless — найдорожчі); Distract/In-fighter | B ~10 |
| TER-1 | M | Біом на карті + параметр `ignoreDifficultTerrain` | B 9 |
| DR-1 | M | `wfrpTalent drilled`: вільний Disengage + перенесення Momentum; steadfast-ranks дає його через `grantAbility` | B formation-drill + заклинання steadfast-ranks |
| RES-1, CAST-2, DARK-1 | M | Fortune's Favour; War Wizard; штраф за темряву | C |

## 4. Межа й розподіл (пропозиція)

| | FULL | PARTIAL | NONE | NARR | FULL % | F+P % |
|---|---|---|---|---|---|---|
| зараз | 77 | 55 | 82 | 32 | 36,0 | 61,7 |
| після 11c-1 | ≈188 | ≈6 | ≈24 | 28 | ≈86,2 | ≈89,0 |
| після 11c-2 | **≈215** | ≈2 | **≈1** | 28 | **≈98,6** | **≈99,5** |

- **11c-1** (одна сесія, переважно дані + S): усі D-правки й вердикти, баг artist-s-gift, SIT-1, UNITS-1, COND-1/CG-1, B S-пакет, C S-пакет, ADV-1. FULL-ціль досягнуто, але NONE ≈ 24 > 10.
- **11c-2** (друга сесія): SPELL-1/2 (minor-gift, wild-spark, Lore Casting), ONCE-1, OPT-2/3/4, TER-1, DR-1 (разом із заклинанням steadfast-ranks), RES-1, CAST-2, DARK-1, Forge-Fathers. Мінімум для цілі NONE ≤ 10 — закрити ≥ 14 із ~23 NONE-рядків, що лишаються (B 14, C 9).
- Поза межею: page-turner (extended-тести, L) лишається NONE; stacked-deck — PARTIAL (на аркуші немає опозиційного Gamble).

## 5. Рішення власника (за замовчуванням)

1. 9 нечесних NARR повертаються в знаменник. 5 нових NARR: lip-reader, tail-master, quibbler, always-ready, roadside-brewer.
2. Правило «†»: другорядні речення про підсистеми, яких немає (Pursuit, падіння, Silent Takedown), не блокують FULL.
3. Ручна кнопка Frenzy лишається лише для персонажів із талантом.
4. Fearless діє і проти Terror (B — перевірити канон під час спеки).
5. Forge-Fathers: канон p215 каже, що предки-боги дварфів не дають благословень. **За замовчуванням — прибрати рядок,** альтернатива — написати Rites.
6. Lore Casting за каноном: 1 заклинання + докупівля за XP. Наявні персонажі зберігають вже вивчені заклинання (без міграції, що відбирає).
7. Описи helm-craft і trouble-sniffer звужують канонний бонус. Виправляємо текст, а не дані.
