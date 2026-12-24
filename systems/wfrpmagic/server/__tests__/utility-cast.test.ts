import { describe, expect, it } from 'vitest';

import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpUtilityCast } from '@/systems/wfrpmagic/server/utility-cast';

const run = (effects: Record<string, unknown>[], resources = {}, sl = 2) =>
    wfrpUtilityCast({
        participant: caster(),
        effects: effects as { kind: string }[],
        sl,
        resources,
        rules: WFRP_RULES,
    });

describe('wfrpUtilityCast', () => {
    it('queues corruption relief with the SL bonus', () => {
        const r = run([{ kind: 'wfrpCorruption', delta: -1, perSl: 2 }]);

        const id = caster().basicInfo.id;

        expect(r).toEqual({ [id]: { wfrpPending: { corruption: -2 } } });
    });

    it('adds to the stored queue', () => {
        const r = run(
            [{ kind: 'wfrpAilment', ailment: 'festering', op: 'inflict' }],
            { wfrpPending: { corruption: 1 } }
        );

        const id = caster().basicInfo.id;

        expect(r?.[id]).toEqual({ wfrpPending: {
            corruption: 1,
            ailments: [{ kind: 'festering', op: 'inflict' }],
        } });
    });

    it('returns nothing for spells without body effects', () => {
        expect(run([{ kind: 'damage' }])).toBeUndefined();
    });

    describe('targets and backfire', () => {
        const hero = caster();

        const ally = withWfrpState(
            { ...caster(), basicInfo: { ...caster().basicInfo, id: 'ally', name: 'Ally' } },
            {}
        );

        const clean = [{ kind: 'wfrpCorruption', delta: -1, perSl: 2 }];

        const cast = (over: Record<string, unknown>) =>
            wfrpUtilityCast({
                participant: hero,
                effects: clean as { kind: string }[],
                sl: 2,
                resources: {},
                rules: WFRP_RULES,
                targets: [
                    { participant: ally, resources: { wfrpPending: { corruption: 3 } } },
                ],
                ...over,
            });

        it('queues the relief on the ally and leaves the caster alone', () => {
            const r = cast({});

            expect(r).toEqual({ ally: { wfrpPending: { corruption: 1 } } });
        });

        it('a mishap queues the roll on caster and ally; no mishap queues nothing extra', () => {
            const effects = [
                { ...clean[0], onFumble: { roll: '1d10', who: 'casterAndTargets' } },
            ];

            const r = cast({ effects, mishap: true, sl: -1 });

            const heroId = hero.basicInfo.id;

            const heroQ = (r?.[heroId] as { wfrpPending: { corruption: number } }).wfrpPending
                .corruption;

            const allyQ = (r?.ally as { wfrpPending: { corruption: number } }).wfrpPending
                .corruption;

            expect(heroQ).toBeGreaterThanOrEqual(1);
            expect(heroQ).toBeLessThanOrEqual(10);
            expect(allyQ).toBe(heroQ + 3);
            expect(cast({ effects, sl: 2 })?.[heroId]).toBeUndefined();
        });

        it('a mishap without an onFumble row does nothing', () => {
            expect(cast({ mishap: true })).toBeUndefined();
        });
    });
});
