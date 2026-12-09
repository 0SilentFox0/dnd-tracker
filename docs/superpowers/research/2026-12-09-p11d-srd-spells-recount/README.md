# Ч11d — перерахунок SRD 5.2 spells і NONE-рис

Дата: 2026-12-09, main `6bbfd94f0`. Три Opus-агенти звірили 166 не-FULL заклинань і 3 NONE-риси з текстом SRD 5.2 (`description` у `data/templates/srd-5.2/*.json`) і з поточним рушієм. Код не змінювали. Бриф — [BRIEF.md](BRIEF.md), списки рядків — `rows-*.tsv`.

- [group-A.md](group-A.md) — ілюзії, інформація, контроль розуму, примус, charm, NARR (54 рядки);
- [group-B.md](group-B.md) — предмети світу, тераформінг, бар'єри, зони, позавимірні простори, подорожі, падіння (61);
- [group-C.md](group-C.md) — бойові райдери, приклики, cleanse, рятівні кидки, upcast, таймери, 3 риси (51 + 3).

## 1. Метрика і ціль

Зараз spells 340 = FULL 174 / PARTIAL 116 / NONE 38 / NARR 12. Розбіжність із вердиктами (117/37) дає `slow`: `scripts/content/lib/load.ts:46` не читає `modifiers`/`markers` у `grantAbility`, тож рядок класифікується як noteOnly → NONE (CLS-FIX, 3 рядки).

Чесний NARR після перерахунку — 16: +illusory-script, sending, telepathic-bond (A), +create-food-and-water, elementalism, mending (B); −thaumaturgy (→FULL), −speak-with-plants (→P). Знаменник 324.

**Ціль:** FULL ≥ 260 (80 %) і NONE ≤ 16 (F+P > 95 %). Риси: 2 з 3.

## 2. Сценарії (сума груп)

| | FULL | PARTIAL | NONE | NARR | FULL % | F+P % |
|---|---|---|---|---|---|---|
| зараз | 174 | 116 | 38 | 12 | 53,0 | 88,8 |
| (a) лише D (дані, вердикти, `narrative()`→`utility()`, CLS-FIX) | 218 | 105 | 1 | 16 | 67,3 | 99,7 |
| (b) + усі S/XS | **275** | 49 | 0 | 16 | **84,9** | 100 |
| (c) + усі M/L | 322 | 2 | 0 | 16 | 99,4 | 100 |

NONE падає до ~0 уже на D: 15 з 18 NONE групи B — це рядки, записані через `narrative()` (mark+note), які класифікатор рахує NONE незалежно від вердикту. Ціль FULL потребує S-можливостей.

## 3. Можливості

| Група | S/XS (дає сценарій b) | M/L (сценарій c) |
|---|---|---|
| A | A-LINK (6 рядків, `linked-condition.ts`), A-SIGHT (fear, eyebite), A-TICK (weird, phantasmal-killer), A-CHARM-IMM (dominate ×3), одиничні: A-REVEAL, A-MASK, A-FLOOR, A-FIXDC, A-NOREST, A-INDIFF, A-OPT-SUPPRESS, A-ACTSAVE, A-ONSUCCESS | **ILL-1** (M, 5: зона-ілюзія + Study-дія + `seenThroughBy`), A-DIR, A-REACTMOVE, A-AURA, A-MANUAL, POSSESS (L) |
| B | TURNSTART-SKIP (баг `turn/turn-start.ts:421`), ZONE-NOTELEPORT (5), ZONE-SPELLBLOCK, D20-MISSILE, ZONE-DISPERSE, FALL-1, ZONE-BURN, ZONE-DRIFT-CHOICE, GRANT-MOVE-COST, ZONE-PHASE, ZONE-DECAY, SEGMENT-REMNANT | CAST-VARIANT (7), DOOR-1 (3), TERRAIN-CARVE (3), TRAP-ARM (2), MULTI-AREA (2), DISARM-1; STORED-SPELL, PRISM (L) |
| C | CLEANSE-FILTER (8), UPCAST-GRANT (4), RIDER-ON-HIT (3), CHOICE-GRANT (2), CT-WHO, SAVE-VS-CONDITION, SPELL-LEVEL-FILTER, NO-OA, HEAL-POOL, DOT-TIMING …; риси night-spirit (2×S) і grappler (3×S) | ORB-LEAP, DELAYED-BEAD, DISPEL-BY-LEVEL, SIZE-CHANGE, DECOYS, ATTACK-GATE-SAVE, EXTRA-TURNS, SUMMON-COPY, SUPPRESS-BAKED, WISH-PACK, CAST-VIA-COMPANION, MOUNT (L); dimensional-travel (M) |

Перетини: A-ONSUCCESS/A-FIXDC ↔ C (модифікатори рятівних кидків), A-TICK ↔ C DOT-TIMING, A-AURA і anchored terrain (conjure-minor-elementals) ↔ B, CT-WHO корисний усім. Об'єднати в спеці.

## 4. Знахідки поза метрикою (баги даних і рушія)

- Рушій: TURNSTART-SKIP (стан «без дії» від зони на початку ходу б'є наступний хід); `cleanse` знімає всі стани й дебафи без фільтра; `applyCharm` ігнорує імунітет до charmed.
- Дані A: dominate ×3 мають saveEnds (за каноном повтор лише від шкоди); suggestion/mass-suggestion без breakOnDamage; phantasmal-force — куб і шкода на касті; phantasmal-killer дає frightened замість disadvantage; antipathy вішає frightened на якір; project-image note «500 ft, can cast»; irresistible-dance з автосейвом.
- Дані B: prismatic-wall без override і з хибними даними; divine-word — одна ціль замість усіх обраних; wind-wall дає difficult terrain і блокує заклинання; storm-of-vengeance, раунд 3, б'є союзників; animate-dead +1 істота за рівень (канон +2).
- Дані C: conjure-minor-elementals за версією 2014; produce-flame б'є на бонусній дії касту; prayer-of-healing додає модифікатор (не канон); wish має неканонні опції; prismatic-spray = лише 1d8 lightning; globe дає імунітет до всіх заклинань; aura-of-life лікує всіх союзників на 1 HP щоходу; mass-heal — 700 HP кожній цілі.
- Застарілі вердикти: bless записаний як bane (FULL); dice bonus, тригери grantAbility і scaling призову вже є.

## 5. Межа і розподіл (пропозиція)

Сценарій (b) досягає цілі із запасом +15 FULL. Обсяг — ~40 S/XS-можливостей + D-правки трьох груп, тобто дві сесії, як 11c:

- **11d-1:** усі D-правки й баги даних (A, B, C), CLS-FIX, `narrative()`→`utility()`, нові NARR, TURNSTART-SKIP, S-пакет групи C (CLEANSE-FILTER, UPCAST-GRANT, RIDER-ON-HIT, CHOICE-GRANT, …) і риси night-spirit + grappler. Очікувано FULL ≈ 246, NONE ≈ 0 → замір.
- **11d-2:** S-пакети A і B + ILL-1 (M, ключ роадмапу ILLUSION_INFO; без нього справжні ілюзії лишаються PARTIAL). Очікувано FULL ≈ 280.
- **Поза 11d (хвости):** решта M/L (CAST-VARIANT, DOOR-1, TERRAIN-CARVE, DISARM-1, STORED-SPELL, PRISM, POSSESS, MOUNT, SUMMON-COPY …), dimensional-travel.

## 6. Рішення власника (за замовчуванням)

Повні формулювання — §5 у кожному group-файлі. Рекомендовано прийняти всі:

1. Утиліті FULL за прецедентом `water-walk`: disguise-self, seeming, hallucinatory-terrain, alter-self, mirage-arcane (A); guards-and-wards як підготовка мапи (B; arcane-lock/knock — ні, вони йдуть у DOOR-1); phantom-steed, planar-ally, reincarnate (C; simulacrum — ні).
2. Правило «†» для позавимірних просторів і подорожей (rope-trick, demiplane, mansion, astral-projection, plane-shift, gate) і для висоти/падіння (jump, levitate, feather-fall); FALL-1 усе одно робимо.
3. Перегляд NARR, як у §1 (16 рядків); speak-with-dead лишається NARR.
4. dominate: перехід на інший бік через `charm`; suggestion/mass-suggestion — пресети наказів + askDm.
5. Трупи/об'єкти як ціль — матеріальний компонент, рушій не перевіряє.
6. conjure-celestial: союзник = Healing, ворог = Searing; goodberry — ягоди роздаються на касті; аури holy-aura/globe — цілі фіксуються на касті; remove-curse — явний список `spellIds`; conjure-animals — Adv без перевірки 5 фт.
7. heat-metal / telekinesis лишаються PARTIAL до DISARM-1 (поза 11d).
8. Риси: night-spirit + grappler; dimensional-travel лишається NONE.
9. Розподіл 11d-1 / 11d-2, як у §5; решта M/L — у хвости.
