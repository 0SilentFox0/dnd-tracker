import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { wfrpLoreAttribute } from '@/systems/wfrpmagic/rules/attribute/attribute';

const magic = (condition: string): SpellMagic => ({
    cn: 4,
    kind: 'arcane',
    overcast: null,
    attribute: { condition, levels: 1 },
});

const ps = [
    makeParticipant({ id: 'a' }),
    makeParticipant({ id: 'b' }),
    makeParticipant({ id: 'c' }),
];

describe('wfrpLoreAttribute', () => {
    it('applies the condition to every listed target', () => {
        const r = wfrpLoreAttribute(ps, ['a', 'b'], magic('ablaze'), 1);

        expect(r.participants.map((p) => conditionLevel(p, 'ablaze'))).toEqual([
            1, 1, 0,
        ]);
        expect(r.messages).toHaveLength(2);
        expect(
            r.messages.every(
                (m) =>
                    typeof m === 'object' &&
                    m.message === 'battleWfrp.log.applied'
            )
        ).toBe(true);
    });

    it('ignores an unknown key', () => {
        const r = wfrpLoreAttribute(ps, ['a'], magic('nonsense'), 1);

        expect(r.participants).toBe(ps);
        expect(r.messages).toEqual([]);
    });

    it('does nothing without an attribute', () => {
        const r = wfrpLoreAttribute(
            ps,
            ['a'],
            { cn: 4, kind: 'arcane', overcast: null },
            1
        );

        expect(r.participants).toBe(ps);
        expect(r.messages).toEqual([]);
    });

    const listed = (attribute: SpellMagic['attribute']): SpellMagic => ({
        cn: 4,
        kind: 'arcane',
        overcast: null,
        attribute,
    });

    it('applies every condition of a list', () => {
        const r = wfrpLoreAttribute(
            ps,
            ['a'],
            listed([{ condition: 'ablaze' }, { condition: 'stunned' }]),
            1
        );

        expect(conditionLevel(r.participants[0], 'ablaze')).toBe(1);
        expect(conditionLevel(r.participants[0], 'stunned')).toBe(1);
    });

    it('scales levels by cast SL with a minimum of one', () => {
        const m = listed([{ condition: 'ablaze', perSl: 2 }]);

        const at = (sl: number) =>
            conditionLevel(
                wfrpLoreAttribute(ps, ['a'], m, 1, undefined, { sl })
                    .participants[0],
                'ablaze'
            );

        expect(at(5)).toBe(2);
        expect(at(0)).toBe(1);
    });

    it('times the condition by a number of rounds', () => {
        const r = wfrpLoreAttribute(
            ps,
            ['a'],
            listed({ condition: 'stunned', rounds: 3 }),
            1
        );

        const effect = r.participants[0].battleData.activeEffects.find(
            (e) => e.abilityKey === 'wfrp:cond:stunned'
        );

        expect(effect?.duration).toBe(3);
    });

    it('evaluates a rounds formula for the caster', () => {
        const r = wfrpLoreAttribute(
            ps,
            ['a'],
            listed({ condition: 'stunned', rounds: { formula: '4' } }),
            1,
            undefined,
            { casterId: 'b' }
        );

        const effect = r.participants[0].battleData.activeEffects.find(
            (e) => e.abilityKey === 'wfrp:cond:stunned'
        );

        expect(effect?.duration).toBe(4);
    });
});
