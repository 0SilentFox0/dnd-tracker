import { describe, expect, it } from 'vitest';

import { SPELLS, wizardOf } from '../../__tests__/mutations/reaction-fixtures';
import {
    interruptSpellsIn,
    reactionSpellsIn,
    reactorSpellIds,
} from '../load-reaction-spells';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rows = Object.values(SPELLS);

describe('spells that may answer', () => {
    it('are looked for only among the fighters who still have a reaction', () => {
        const spent = wizardOf();

        spent.actionFlags = { ...spent.actionFlags, hasUsedReaction: true };

        expect(
            reactorSpellIds([wizardOf('plain', []), spent], DEFAULT_RULES)
        ).toEqual([]);
        expect(
            reactorSpellIds(
                [
                    wizardOf('one', ['shield', 'firebolt']),
                    wizardOf('two', ['shield']),
                ],
                DEFAULT_RULES
            )
        ).toEqual(['shield', 'firebolt']);
    });

    it('a reaction needs an event it answers', () => {
        const found = [...reactionSpellsIn(rows).keys()];

        expect(found).toContain('shield');
        expect(found).not.toContain('counterspell');
        expect(found).not.toContain('firebolt');
    });

    it('an interrupt has the range of the spell, 60 without one', () => {
        const { counterspell } = SPELLS;

        expect(
            interruptSpellsIn([
                ...rows,
                {
                    ...counterspell,
                    id: 'far',
                    targeting: { kind: 'enemy', range: 90 },
                },
            ]).map(({ id, range }) => [id, range])
        ).toEqual([
            ['counterspell', 60],
            ['far', 90],
        ]);
    });
});
