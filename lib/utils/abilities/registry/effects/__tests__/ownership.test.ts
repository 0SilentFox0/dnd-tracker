import { describe, expect, it } from 'vitest';

import {
    effectKey,
    effectKindsOf,
    filterEffectsInComposition,
    isEffectInComposition,
    isEffectInSystem,
    ownershipOf,
} from '../ownership';
import { SYSTEM_EFFECT_OWNERSHIP, SYSTEM_EFFECT_ROWS } from '../system-rows';

const own = ownershipOf(
    [
        { kind: 'wfrpWard', system: 'wfrp' },
        { kind: 'stabilize', system: 'deathsaves' },
    ],
    { deathSaveAdvantage: 'deathsaves' }
);

describe('effect ownership', () => {
    it('every generated row carries its owning module', () => {
        expect(
            SYSTEM_EFFECT_ROWS.filter((r) => r.kind.startsWith('wfrp')).every(
                (r) => r.system === 'wfrp'
            )
        ).toBe(true);
        expect(SYSTEM_EFFECT_OWNERSHIP.kinds.wfrpWard).toBe('wfrp');
    });

    it('module effects are owned by their modules', () => {
        expect(SYSTEM_EFFECT_OWNERSHIP.kinds.stabilize).toBe('deathsaves');
        expect(SYSTEM_EFFECT_OWNERSHIP.kinds.changeScale).toBeUndefined();
    });

    it('module flags are owned by their modules', () => {
        expect(SYSTEM_EFFECT_OWNERSHIP.flags).toMatchObject({
            deathSaveAdvantage: 'deathsaves',
            saveProficiency: 'd20',
            proficiency: 'd20',
        });
        expect(SYSTEM_EFFECT_OWNERSHIP.flags.advantage).toBeUndefined();
        expect(SYSTEM_EFFECT_OWNERSHIP.flags.noRetaliation).toBeUndefined();
    });

    it('effectKindsOf lists only the owned keys of active modules', () => {
        expect(
            [
                ...effectKindsOf({ base: 'd20', modules: ['deathsaves'] }, own),
            ].sort()
        ).toEqual(['flag:deathSaveAdvantage', 'stabilize']);
        expect([...effectKindsOf({ base: 'd20', modules: [] }, own)]).toEqual(
            []
        );
        expect([...effectKindsOf({ base: 'wfrp', modules: [] }, own)]).toEqual([
            'wfrpWard',
        ]);
    });

    it('unowned (core) effects are always in, owned ones need their module', () => {
        const bare = { base: 'd20', modules: [] };

        expect(isEffectInComposition({ kind: 'heal' }, bare, own)).toBe(true);
        expect(
            isEffectInComposition(
                { kind: 'flag', flag: 'advantage' },
                bare,
                own
            )
        ).toBe(true);
        expect(
            isEffectInComposition(
                { kind: 'flag', flag: 'deathSaveAdvantage' },
                bare,
                own
            )
        ).toBe(false);
        expect(
            isEffectInComposition(
                { kind: 'flag', flag: 'deathSaveAdvantage' },
                { base: 'd20', modules: ['deathsaves'] },
                own
            )
        ).toBe(true);
        expect(isEffectInComposition({ kind: 'wfrpWard' }, bare, own)).toBe(
            false
        );
    });

    it('filter drops inactive effects without touching the input', () => {
        const effects = [
            { kind: 'heal' },
            { kind: 'flag', flag: 'deathSaveAdvantage' },
        ];

        expect(
            filterEffectsInComposition(
                effects,
                { base: 'd20', modules: [] },
                own
            )
        ).toEqual([{ kind: 'heal' }]);
        expect(effects).toHaveLength(2);
        expect(effectKey(effects[1])).toBe('flag:deathSaveAdvantage');
    });
});

describe('effects that need temporary hit points', () => {
    const inSystem = (effect: { kind: string }, key: string) =>
        isEffectInSystem(effect, { key }, SYSTEM_EFFECT_OWNERSHIP);

    const needy = [
        { kind: 'tempHp', amount: 5 },
        { kind: 'hot', temp: true },
        { kind: 'flag', flag: 'thorns', whileTempHp: true },
    ];

    it('do nothing in a base without them', () => {
        for (const effect of needy) {
            expect(inSystem(effect, 'wfrp'), effect.kind).toBe(false);
            expect(inSystem(effect, 'd20'), effect.kind).toBe(true);
            expect(inSystem(effect, 'dnd5e'), effect.kind).toBe(true);
        }
    });

    it('the same kinds without them work everywhere', () => {
        expect(inSystem({ kind: 'hot' }, 'wfrp')).toBe(true);
        expect(inSystem({ kind: 'heal' }, 'wfrp')).toBe(true);
    });
});
