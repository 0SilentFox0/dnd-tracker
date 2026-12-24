import { describe, expect, it } from 'vitest';

import { foreignColumnsOf, statColumnFillOf, statColumnsOf } from '../stats';
import type { RuleSystemDefinition } from '../types';

import { CHARACTER_SYSTEM_COLUMNS } from '@/lib/constants/stat-columns';

const def = (columns?: NonNullable<RuleSystemDefinition['stats']>['columns']) =>
    ({
        key: 't',
        stats: columns && { columns },
    }) as unknown as RuleSystemDefinition;

describe('stat columns helpers', () => {
    it('owned columns are the union of parts', () => {
        const d = def([
            { owns: ['strength'] },
            { owns: ['level', 'strength'] },
        ]);

        expect([...statColumnsOf(d)].sort()).toEqual(['level', 'strength']);
    });

    it('foreign columns are everything not owned', () => {
        const d = def([{ owns: CHARACTER_SYSTEM_COLUMNS }]);

        expect(foreignColumnsOf(d)).toEqual([]);
        expect(foreignColumnsOf(def([{ owns: ['level'] }]))).not.toContain(
            'level'
        );
        expect(foreignColumnsOf(def())).toEqual([...CHARACTER_SYSTEM_COLUMNS]);
    });

    it('fills what nobody owns with neutral values and leaves owned columns out', () => {
        const fill = statColumnFillOf(
            def([{ owns: ['strength', 'level'] }, { owns: ['classes'] }])
        );

        expect(fill).toEqual({
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            armorClass: 10,
            archetype: null,
            class: '',
            initiative: 0,
            speed: 30,
        });
        expect(
            statColumnFillOf(def([{ owns: CHARACTER_SYSTEM_COLUMNS }]))
        ).toEqual({});
    });
});
