import { describe, expect, it } from 'vitest';

import {
    at,
    CLUB,
    MapFight,
    marked,
    presetRules,
    type Seat,
    seated,
} from './opportunity/kit';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import type { Ability } from '@/lib/utils/abilities/schema';
import { CustomMechanicSchema } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const mechanic = (id: string, ability: object) =>
    CustomMechanicSchema.parse({
        id,
        name: id,
        enabled: true,
        appliesTo: 'all',
        ability: { id, name: id, rolls: 'auto', ...ability },
    });

const leaving = {
    event: 'opportunity',
    on: 'leaveReach',
} as Ability['trigger'];

const strikes = (id: string, usesReaction = true, over: object = {}) =>
    mechanic(id, {
        trigger: leaving,
        effects: [{ kind: 'freeStrike', usesReaction }],
        ...over,
    });

function rulesWith(...list: ReturnType<typeof mechanic>[]): Ruleset {
    const rules = presetRules('dnd5e');

    return {
        ...rules,
        customMechanics: { list },
    };
}

const fight = (rules: Ruleset, foe: Partial<Seat> = {}) =>
    new MapFight(rules, [
        seated(rules, { id: 'a', hero: true, hp: 200, at: at(2, 2) }),
        seated(rules, {
            id: 'd',
            enemy: true,
            hp: 200,
            at: at(2, 3),
            attacks: [CLUB],
            ...foe,
        }),
    ]);

const struck = (f: MapFight) =>
    f.steps.flatMap((s) => s.events).filter((e) => e.actorId === 'd').length;

const usesOf = (f: MapFight) =>
    Object.values(f.get('d').battleData.abilityUsage ?? {}).map(
        (u) => u.battle
    );

const leaveTwice = async (f: MapFight) => {
    await f.move(at(4, 2), 'a');
    await f.move(at(2, 2), 'a');
    await f.move(at(4, 2), 'a');
};

describe('a foe leaves the reach', () => {
    it('fires a mechanic that makes no strike', async () => {
        const f = fight(
            rulesWith(
                mechanic('hobble', {
                    trigger: leaving,
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'no_reaction',
                            duration: { rounds: 1 },
                            target: 'eventTarget',
                        },
                    ],
                })
            )
        );

        await f.move(at(5, 2), 'a');

        expect(struck(f)).toBe(0);
        expect(f.get('a').battleData.activeEffects).not.toHaveLength(0);
        expect(f.get('a').battleData.position).toEqual(at(5, 2));
        expect(f.get('d').actionFlags.hasUsedReaction).toBe(false);
    });

    it('stops a mover the mechanic leaves unable to move', async () => {
        const f = fight(
            rulesWith(
                mechanic('sentinel', {
                    trigger: leaving,
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'restrained',
                            duration: { rounds: 1 },
                            target: 'eventTarget',
                        },
                    ],
                })
            )
        );

        await f.move(at(5, 2), 'a');

        // the last cell inside the reach
        expect(f.get('a').battleData.position).toEqual(at(3, 2));
        expect(f.get('a').battleData.movementUsed).toBe(1);
    });

    it('strikes once per reaction', async () => {
        const f = fight(rulesWith(strikes('s')));

        await leaveTwice(f);

        expect(struck(f)).toBe(1);
        expect(f.get('d').actionFlags.hasUsedReaction).toBe(true);
    });

    it('strikes twice a round without the reaction', async () => {
        const f = fight(rulesWith(strikes('s', false)), {
            reactionSpent: true,
        });

        await leaveTwice(f);

        expect(struck(f)).toBe(2);
    });

    it('makes one strike for two mechanics and gives the second its use back', async () => {
        const once = { limits: { perBattle: 1 } };

        const f = fight(
            rulesWith(strikes('s', false, once), strikes('t', false, once))
        );

        await f.move(at(5, 2), 'a');

        expect(struck(f)).toBe(1);
        expect(usesOf(f).sort()).toEqual([0, 1]);
    });

    it('gives the use back when the foe may not strike', async () => {
        const f = fight(
            rulesWith(strikes('s', true, { limits: { perBattle: 1 } })),
            { change: marked('no_free_attacks') }
        );

        await f.move(at(5, 2), 'a');

        expect(struck(f)).toBe(0);
        expect(usesOf(f)).toEqual([0]);
    });

    it('is silent without a melee weapon', async () => {
        const f = fight(rulesWith(strikes('s')), { attacks: [] });

        await f.move(at(5, 2), 'a');

        expect(struck(f)).toBe(0);
        expect(usesOf(f)).toEqual([]);
    });
});

describe('the free strike effect', () => {
    const effect = { kind: 'freeStrike', usesReaction: true };

    it('is no spell effect', () => {
        expect(SpellEffectSchema.safeParse(effect).success).toBe(false);
    });

    it('is refused outside the opportunity trigger', () => {
        expect(() =>
            mechanic('s', {
                trigger: { event: 'turnStart' },
                effects: [effect],
            })
        ).toThrow('freeStrikeTrigger');
    });
});

describe('a base offers the trigger', () => {
    const bases = (SYSTEM_META as readonly SystemMeta[]).filter(
        (m) => m.kind === 'base'
    );

    it.each(bases)('exactly when $module has the seam', (meta) => {
        const { actions } = ruleSystemOf({
            system: { key: meta.keys[0] },
        }).combat;

        expect(!!meta.freeStrikes).toBe(!!actions?.meleeStrike);
    });
});
