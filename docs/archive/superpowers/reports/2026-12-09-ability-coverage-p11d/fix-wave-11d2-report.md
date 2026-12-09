# 11d-2 fix wave
- I1 fixed (c9c37a51a): systems/d20/rules/attack/missile.ts: ranged physical (piercing/bludgeoning/slashing) attack = ammunition by default, `thrown` trait/property = thrown, melee `thrown` beyond reach = thrown. Non-physical ranged (acid spit) not stopped. Test in missile-wall.test.ts.
- I2 downgraded: dream -> PARTIAL, key REST_DENIAL (verdicts.json). sheetEffect is utility-only; dream is a battle spell, so a real fix means a mode split. Spells 275/49/0/16 -> 274/50/0/16.
- I3 fixed: studiableZones skips hidden zones (+ test).
- I4 fixed: fog-view `bySide: shareAllies` (+ test on/off).
- M6 fixed (map-less noSightOfSource rolls each turn end, + test).
- Skipped: M1, M2, M3, M4, M5, M7, M8, M9, M10, M11, M12 (not cheap/clearly local; tails).
- Budgets (c0a1099a1): toolResultChars 31_500 (measured 31_458), uk scope-size spells/[spellId] 74.2, edit 82.7, units/[unitId]/edit 89.5, units/new 88.9. OpenAPI unchanged (238_400, no schema change).
