# Ч11b — перерахунок заклинань Grim (усі PARTIAL/NONE) і межа частини

Дата: 2026-12-05, main `91ed7d118`. Перерахунок робили три Opus-агенти за каноном `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`. Код не змінювався. Таблиці рядків і дизайни можливостей:

- [group-A.md](group-A.md): призов, бар'єри за тегом, ручні NONE (35 рядків: P 9 / N 26);
- [group-B.md](group-B.md): бойові PARTIAL (AR, MC, COND, FACE, залишок TT; 34 рядки, усі P);
- [group-C.md](group-C.md): utility і хвости 11a-2, разом із M3/M7 (25 рядків: P 24 / N 1).

## 1. Метрика зараз і ціль

`pnpm content:coverage --template grim-d100` → spells 252 = FULL 126 / PARTIAL 67 / NONE 27 / NARR 32. Знаменник 220, FULL 57,3 %, F+P 87,7 %.

Чесні NARRATIVE: honest-tongue, truth-bind (обидва — соціальний допит). Тоді знаменник 218. **Ціль:** FULL ≥ 175 (+49) і NONE ≤ 10 (F+P ≥ 208 = 95,4 %).

Ключі `NARR` у slip-grip, shame-ward-boon, threshold-line і stag-leap неправильні: це бойові механіки. Ключ `MC` у shaft-turning теж неправильний. Ключі виправляються в `verdicts.json`.

## 2. Межа 11b (рішення 2026-12-05)

Беремо всі D- і S-рядки трьох груп, S–M з групи A, plague-mist (хвіст 11a-2, єдиний шлях N→F у групі C) і дві M-можливості для запасу за NONE: INV-1 (cloak-of-nothing) і AS-1 (shaft-turning). Без них NONE = 11, і ціль не досягається.

| | FULL | PARTIAL | NONE | NARR | FULL % | F+P % |
|---|---|---|---|---|---|---|
| зараз | 126 | 67 | 27 | 32 | 57,3 | 87,7 |
| після 11b-1 | ≈162 | ≈31 | 25 | 34 | ≈74,3 | ≈88,5 |
| після 11b-2 | **≈183** | ≈27 | **8** | 34 | **≈83,9** | **≈96,3** |

### 11b-1: хвости 11a-2 + бойовий S-пакет (≈ +36 FULL)

- **Рушій-хвости:** M3 (черга `wfrpPending` пишеться, навіть коли `persistResources` вимкнено; робити першим), M7 (бейдж черги для ДМа), SB-log (лог festering на NPC).
- **Група C, D:** leaf-light-tread, hush-field, surface-stride, beastsense. FULL за прецедентом SRD utility (`water-walk`, `locate-object`).
- **Група C, S:** CT (mending-gleam), CAR (honeyed-surrender), FPG (loaded-fate), CLN (cradle-relief), TS (warding-knot), ARM (quick-mould), CH (gentle-hands), PSY (soothing-hush, hearth-cheer), UT+FUM (cleansed-slate на союзників + бекфайр), AIL+SD (draw-the-poison).
- **Група C, M:** ZONE+NAU (plague-mist, N→F).
- **Група B, D/V:** gloom-sight, lattice-snare, flare-flash. Також виправлення даних (static-cage, gilded-javelin, scale-mirage, carrion-cloud, briar-thicket, betrayal-whisper) і ключів.
- **Група B, S:** SUF (throttling-dark, ore-wrench), AURA (soil-vigour, scale-mirage), ZSTR (briar-thicket), ATTRSL (blinding-standard), CASTAURA (spellward-shout), TAG (spirit-pyre), KILL (hate-the-wicked), ADV (reaper-blade), BEL (feral-surge), TAL (stag-leap), SIZE (gentle-beast), CHAN (soul-draw), WARD (cinder-mantle), ONHIT (frostbite-bolt), WL (brow-blaze).

### 11b-2: призов, бар'єри, телепорти, страта (≈ +21 FULL, NONE 25 → 8)

- **Група A, D:** night-mount (юніт `shadow-steed`), pack-howl (юніт `white-wolf`), wild-ally (`fb*6`), steadfast-ranks (грант `note` → P); NARR для honest-tongue і truth-bind.
- **Група A, S:** TAG-1 (теги WFRP `daemonic`, `bestial`, `construct`, `mutant`, `unstable`, `ethereal`), TB-1, TB-3, LINE-1, DMGTAG-1, EXEC-1, RIDER-1, CASTSL-1, DT-1, SM-2, DIS-1, GS-1 (fickle-gift → P).
- **Група A, S–M:** SM-1 (crawling-plague), RDR-1 (shouldered-pain), CB-1 (acid-veins), TB-2 (threshold-line). burrow-pool → P (тільки DT-1).
- **Група A, M:** INV-1 (cloak-of-nothing), AS-1 (shaft-turning).

### Поза 11b (лишаються P/N; за потреби — 11e)

- **Група A, N (8):** ill-starred-mark (FP-2), wild-shape (TF-1), fiend-sunder і purging-halo (CMP-1, UNST-1), rend-the-veil (SM-3), vigour-of-the-dead (VC-1), shame-ward-boon (AG-1), fickle-omen (FP-1).
- **Група A, P:** herd-command (CTL-1), fickle-gift (GS-2), burrow-pool (DT-2), steadfast-ranks (DR-1, разом з 11c).
- **Група B, P (14):** M-пакети VAR/AR/LOC/AMP, ZDMG/CTR/ZMOVE, CHAIN, PICK, ZWARD, MAT, ONHIT+tag, DELAY, SUS, CRITRED.
- **Група C, P (8):** E-SENS ×3, FR, QM, SMELT, BRIDGE, PQ (charged-draught), DOOM.

## 3. Рішення за замовчуванням (власник може змінити)

1. Utility-рядки поза боєм (surface-stride, beastsense, leaf-light-tread) — FULL за прецедентом SRD, без нової механіки карти.
2. «Нещодавно отримана» порча (cleansed-slate, mending-gleam) — FULL з `note`. Рушій не відстежує, коли отримано очки порчі.
3. soothing-hush: сон після дії поза боєм лишається в `note`.
4. howling-skull: тест `cool`, якщо ключа `psychology` немає у `WFRP_TEST_KEYS`.
5. Нові юніти (`shadow-steed`, `white-wolf`) і риси-теги в `units.json` не входять у метрику юнітів. Юніти — окремий епік.
