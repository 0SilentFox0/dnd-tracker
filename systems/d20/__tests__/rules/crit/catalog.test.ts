import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyCriticalEffect } from '@/lib/utils/battle/attack/crit/critical';
import { critCatalogOf } from '@/lib/utils/battle/attack/crit/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { CRITICAL_FAIL_EFFECTS, CRITICAL_SUCCESS_EFFECTS } from '@/systems/d20/rules/crit/attack-table';
import { critEffectsFor, d20CritCatalog } from '@/systems/d20/rules/crit/catalog';
import {
    SAVE_FAIL_EFFECTS,
    SAVE_SUCCESS_EFFECTS,
} from '@/systems/d20/rules/crit/save-table';
import type { CriticalEffect } from '@/types/battle/crits';

const HANDLED_IN_SPELL = ['negate_damage', 'negate_effects', 'double_damage'];

describe('таблиці ефектів спасків', () => {
    it.each([
        ['success', SAVE_SUCCESS_EFFECTS],
        ['fail', SAVE_FAIL_EFFECTS],
    ] as const)(
        '%s: id 1..N унікальні, тип збігається, flavorCount >= 2',
        (kind, table) => {
            expect(table.map((e) => e.id)).toEqual(table.map((_, i) => i + 1));
            expect(table).toHaveLength(6);

            for (const e of table) {
                expect(e.type).toBe(kind);
                expect(e.flavorCount).toBeGreaterThanOrEqual(2);
            }
        }
    );

    it('містить задуману розкладку типів', () => {
        expect(SAVE_SUCCESS_EFFECTS.map((e) => e.effect.type)).toEqual([
            'negate_damage',
            'advantage_next_attack',
            'extra_action',
            'ac_buff',
            'negate_effects',
            'extra_action',
        ]);
        expect(SAVE_FAIL_EFFECTS.map((e) => e.effect.type)).toEqual([
            'double_damage',
            'prone',
            'disadvantage_next_attack',
            'ac_debuff',
            'lose_reaction',
            'block_bonus_action',
        ]);
    });
});

describe('catalog', () => {
    it('critEffectsFor вибирає таблицю за джерелом і видом', () => {
        expect(critEffectsFor('attack', 'success')).toBe(
            CRITICAL_SUCCESS_EFFECTS
        );
        expect(critEffectsFor('attack', 'fail')).toBe(CRITICAL_FAIL_EFFECTS);
        expect(critEffectsFor('save', 'success')).toBe(SAVE_SUCCESS_EFFECTS);
        expect(critEffectsFor('save', 'fail')).toBe(SAVE_FAIL_EFFECTS);
    });

    it('id критичних ефектів незмінні: на них вказують збережені правила', () => {
        const byId = (list: readonly CriticalEffect[], id: number) =>
            list.find((e) => e.id === id)?.effect.type;

        expect(byId(CRITICAL_FAIL_EFFECTS, 5)).toBe('weakened_next_hit');
        expect(byId(SAVE_FAIL_EFFECTS, 2)).toBe('prone');
    });

    it('старі правила: вимкнені id прибрано з атак, таблиці рятунків цілі', () => {
        const rules = parseRules({
            system: { key: 'homm' },
            criticals: { disabledSuccess: ['1', '3'], disabledFail: ['5'] },
        });

        const { effects } = d20CritCatalog(rules);

        expect(effects('attack', 'success').map((e) => e.id)).toEqual(
            CRITICAL_SUCCESS_EFFECTS.map((e) => e.id).filter(
                (id) => id !== 1 && id !== 3
            )
        );
        expect(effects('attack', 'fail').map((e) => e.id)).not.toContain(5);
        expect(effects('save', 'success')).toBe(SAVE_SUCCESS_EFFECTS);
        expect(effects('save', 'fail')).toBe(SAVE_FAIL_EFFECTS);
    });

    it('ядро дістає каталог через правила кампанії', () => {
        expect(
            critCatalogOf(parseRules({ system: { key: 'dnd5e' } }))?.effects('attack', 'fail')
        ).toBe(CRITICAL_FAIL_EFFECTS);
        expect(critCatalogOf(undefined)).toBeUndefined();
        expect(
            critCatalogOf(parseRules({ system: { key: 'wfrp' } }))
        ).toBeUndefined();
    });

    it('кожен не-спелівський тип змінює учасника в applyCriticalEffect', () => {
        const target = createMockParticipant();

        for (const e of [...SAVE_SUCCESS_EFFECTS, ...SAVE_FAIL_EFFECTS]) {
            if (HANDLED_IN_SPELL.includes(e.effect.type)) {
                expect(
                    applyCriticalEffect(target, e, 1, DEFAULT_RULES, { table: 'save' })
                ).toEqual(target);
            } else {
                expect(
                    applyCriticalEffect(target, e, 1, DEFAULT_RULES, { table: 'save' }),
                    String(e.id)
                ).not.toEqual(target);
            }
        }
    });
});
