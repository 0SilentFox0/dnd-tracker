import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { parseRules } from '@/lib/utils/rules/schema';
import {
    carriesColumn,
    columnMirror,
    columnValueOf,
    MODULE_COLUMN_SELECT,
    MODULE_COLUMN_SQL_TYPES,
    moduleColumnsOf,
    slotWithColumns,
    withColumnValue,
} from '@/lib/utils/rules/systems/columns/participant-columns';
import type { BattleParticipant } from '@/types/battle';

const slot = (entry?: object) => ({
    key: 'd20',
    data: { hp: 1, ...(entry && { ext: { other: 1, morale: entry } }) },
});

const foreign = { key: 'wfrp', data: { sin: 1 } };

const withSlot = (
    system: { key: string; data: unknown } | undefined
): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, battleData: { ...p.battleData, system } };
};

const rulesOf = (key: string, modules?: string[]) =>
    parseRules({ system: { key, ...(modules && { modules }) } });

describe('module columns of battle_participants', () => {
    it('the select and the SQL types come from the metas', () => {
        expect(MODULE_COLUMN_SELECT).toEqual({ morale: true });
        expect(MODULE_COLUMN_SQL_TYPES).toEqual({ morale: 'int' });
    });

    it.each([
        ['no slot', undefined, 0],
        ['no entry', slot(), 0],
        ['the cap alone', slot({ cap: 3 }), 0],
        ['a value', slot({ cap: 3, value: -2 }), -2],
        [
            'a fraction is rounded for the integer column',
            slot({ value: 1.6 }),
            2,
        ],
        ['a slot of another base', foreign, 0],
    ])('column value: %s', (_name, system, morale) => {
        expect(moduleColumnsOf(system)).toEqual({ morale });
    });
});

describe('slotWithColumns', () => {
    it('release 1: the column wins over the slot', () => {
        expect(slotWithColumns(undefined, { morale: 1 })).toEqual({
            key: 'd20',
            data: { ext: { morale: { value: 1 } } },
        });
        expect(
            slotWithColumns(slot({ cap: 2, value: 2 }), { morale: 1 })
        ).toEqual(slot({ cap: 2, value: 1 }));
        expect(
            slotWithColumns(slot({ cap: 2, value: 2 }), { morale: 0 })
        ).toEqual(slot({ cap: 2, value: 0 }));
    });

    it('release 2: the column only fills a value the slot lacks', () => {
        const full = slot({ cap: 2, value: 2 });

        expect(slotWithColumns(full, { morale: 1 }, 'slot')).toBe(full);
        expect(
            slotWithColumns(slot({ cap: 2 }), { morale: 1 }, 'slot')
        ).toEqual(slot({ cap: 2, value: 1 }));
        expect(slotWithColumns(undefined, { morale: 1 }, 'slot')).toEqual({
            key: 'd20',
            data: { ext: { morale: { value: 1 } } },
        });
    });

    it('keeps the reference when there is nothing to write', () => {
        const settled = slot({ cap: 2, value: 1 });

        const bare = slot({ cap: 2 });

        expect(slotWithColumns(settled, { morale: 1 })).toBe(settled);
        expect(slotWithColumns(settled, {})).toBe(settled);
        expect(slotWithColumns(bare, { morale: 0 })).toBe(bare);
        expect(slotWithColumns(foreign, { morale: 1 })).toBe(foreign);
        expect(slotWithColumns(undefined, { morale: 0 })).toBeUndefined();
    });
});

describe('a column of a live participant', () => {
    it('is read unrounded and written next to the other keys of the slot', () => {
        const p = withSlot(slot({ cap: 3, value: 0.4 }));

        expect(columnValueOf(p, 'morale')).toBe(0.4);
        expect(withColumnValue(p, 'morale', 2).battleData.system).toEqual(
            slot({ cap: 3, value: 2 })
        );
    });

    it('has no value and takes none in a slot of another base or under an unknown name', () => {
        const p = withSlot(foreign);

        expect(columnValueOf(p, 'morale')).toBe(0);
        expect(withColumnValue(p, 'morale', 2)).toBe(p);

        const own = withSlot(slot({ value: 1 }));

        expect(columnValueOf(own, 'nope')).toBe(0);
        expect(withColumnValue(own, 'nope', 2)).toBe(own);
    });

    it('is carried only when the module has an entry', () => {
        expect(carriesColumn(withSlot(slot({ cap: 3 })), 'morale')).toBe(true);
        expect(carriesColumn(withSlot(slot()), 'morale')).toBe(false);
        expect(carriesColumn(withSlot(undefined), 'morale')).toBe(false);
        expect(carriesColumn(withSlot(foreign), 'morale')).toBe(false);
    });
});

describe('columnMirror', () => {
    const p = withSlot(slot({ cap: 3, value: 2 }));

    it.each([
        ['homm', rulesOf('homm')],
        ['dnd5e with the module', rulesOf('dnd5e', ['morale'])],
    ])('%s: responses keep the copy old tabs read', (_name, rules) => {
        const mirrored = columnMirror(rules)(p);

        expect(mirrored).toEqual({
            ...p,
            combatStats: { ...p.combatStats, morale: 2 },
        });
        expect(p.combatStats).not.toHaveProperty('morale');
        expect(
            columnMirror(rules)(createMockParticipant()).combatStats
        ).toMatchObject({ morale: 0 });
    });

    it.each(['dnd5e', 'wfrp'])('%s: the participant stays as it is', (key) => {
        expect(columnMirror(rulesOf(key))(p)).toBe(p);
    });
});
