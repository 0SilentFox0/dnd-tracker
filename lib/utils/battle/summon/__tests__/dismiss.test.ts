import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { textOf } from '@/lib/i18n/test/text';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import { castSpell } from '@/lib/utils/battle/spell';
import { applyAbilitySummons } from '@/lib/utils/battle/summon/ability-summons';
import { dismissExpiredSummons } from '@/lib/utils/battle/summon/dismiss';
import { inlineUnitRow } from '@/lib/utils/battle/summon/inline-summon';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { beginConcentration } from '@/systems/d20/rules/concentration/sustain';
import type { BattleParticipant } from '@/types/battle';

const rules = {
    ...DEFAULT_RULES,
    concentration: { enabled: true, dcCap: null },
};

const caster = () => {
    const c = makeParticipant({ id: 'druid' });

    return {
        ...c,
        spellcasting: {
            ...c.spellcasting,
            spellSlots: { '5': { max: 1, current: 1 } },
        },
    };
};

const wolfRow = inlineUnitRow(
    { name: 'Wolf', size: 'medium', ac: 12, hp: 11 },
    'wolf-unit',
    'c'
);

const run = (requests: SummonRequest[], order: BattleParticipant[]) =>
    applyAbilitySummons(requests, order, {
        campaignId: 'c',
        battleId: 'b',
        rng: () => 0.5,
        rules,
        deps: {
            loadPool: async () => ({ units: [wolfRow], races: [] }),
        },
        round: 1,
    });

const summoned = (order: BattleParticipant[]) =>
    order.filter((p) => p.battleData.summonedBy === 'druid');

const inlineReq = (over: Partial<SummonRequest> = {}): SummonRequest => ({
    ownerId: 'druid',
    count: 1,
    spellId: 'beast',
    castId: 'cast-1',
    inline: { name: 'Beast', size: 'medium', ac: 12, hp: 40 },
    ...over,
});

describe('summonLife', () => {
    it('inline summon with hp expires on the round after expiresRound', async () => {
        const { order } = await run(
            [inlineReq({ expiresRound: 3 })],
            [caster()]
        );

        const [beast] = summoned(order);

        expect(beast.battleData.summonLife).toMatchObject({ expiresRound: 3 });
        expect(beast.battleData.object).toBeUndefined();
        expect(dismissExpiredSummons(order, 3, rules).participants).toBe(order);

        const out = dismissExpiredSummons(order, 4, rules);

        const [gone] = summoned(out.participants);

        expect(gone.combatStats.status).toBe(CombatStatus.DEAD);
        expect(gone.battleData.dismissed).toBe(true);
        expect(textOf(out.messages[0])).toContain('зникає');
    });

    it('concentration inline summon vanishes once the caster stops concentrating', async () => {
        const begun = beginConcentration(
            [caster()],
            'druid',
            'cast-1',
            'Beast',
            10,
            1
        ).participants;

        const tag = { casterId: 'druid', castId: 'cast-1' };

        const { order } = await run(
            [inlineReq({ concentrationOf: tag })],
            begun
        );

        expect(dismissExpiredSummons(order, 2, rules).participants).toBe(order);

        const dropped = order.map((p) =>
            p.basicInfo.id === 'druid'
                ? { ...p, battleData: { ...p.battleData, activeEffects: [] } }
                : p
        );

        const [gone] = summoned(
            dismissExpiredSummons(dropped, 2, rules).participants
        );

        expect(gone.battleData.dismissed).toBe(true);
    });

    it('library summon with a spell duration expires', async () => {
        const { order } = await run(
            [
                {
                    ownerId: 'druid',
                    unitId: 'wolf-unit',
                    count: 1,
                    spellId: 'beast',
                    expiresRound: 3,
                },
            ],
            [caster()]
        );

        const [wolf] = summoned(order);

        expect(wolf.battleData.summonLife).toMatchObject({
            spellId: 'beast',
            expiresRound: 3,
        });

        const [gone] = summoned(
            dismissExpiredSummons(order, 4, rules).participants
        );

        expect(gone.battleData.dismissed).toBe(true);
    });

    it('ability summon without spell or duration lives on', async () => {
        const { order } = await run(
            [{ ownerId: 'druid', unitId: 'wolf-unit', count: 1 }],
            [caster()]
        );

        const [wolf] = summoned(order);

        expect(wolf.battleData.summonLife).toBeUndefined();
        expect(dismissExpiredSummons(order, 99, rules).participants).toBe(
            order
        );
    });

    it('legacy object without summonLife behaves as before', async () => {
        const { order } = await run(
            [
                inlineReq({
                    inline: { name: 'Bush', size: 'small', ac: 10, hp: null },
                    expiresRound: 2,
                }),
            ],
            [caster()]
        );

        const stripped = order.map((p) => {
            const { summonLife: _s, ...battleData } = p.battleData;

            return { ...p, battleData };
        });

        expect(summoned(stripped)[0].battleData.object).toBeDefined();

        const [gone] = summoned(
            dismissExpiredSummons(stripped, 3, rules).participants
        );

        expect(gone.battleData.dismissed).toBe(true);
    });
});

describe('library summon effect in a spell', () => {
    const spell = (
        concentration: boolean,
        withDuration = true
    ): CastableSpell => ({
        id: 'beast',
        name: 'Conjure Beast',
        level: 5,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            concentration,
            targeting: { kind: 'self' },
            resolution: { kind: 'auto' },
            effects: [
                {
                    kind: 'summon',
                    unitId: 'wolf-unit',
                    count: 1,
                    ...(withDuration && { duration: { rounds: 10 } }),
                },
            ],
            raceModifiers: [],
        } as never,
    });

    const cast = (concentration: boolean, withDuration = true) => {
        const c = caster();

        return castSpell({
            caster: c,
            spell: spell(concentration, withDuration),
            targetIds: ['druid'],
            allParticipants: [c],
            currentRound: 2,
            battleId: 'b',
            diceRolls: [],
            rng: () => 0.5,
            castLevel: 5,
            rules,
        });
    };

    it('request carries expiresRound from the effect duration', () => {
        const [req] = cast(false).summons;

        expect(req).toMatchObject({ unitId: 'wolf-unit', expiresRound: 12 });
        expect(req.concentrationOf).toBeUndefined();
    });

    it('a concentration spell tags the request with the concentration', () => {
        const [req] = cast(true).summons;

        expect(req.expiresRound).toBe(12);
        expect(req.concentrationOf).toMatchObject({ casterId: 'druid' });
    });

    it('concentration library summon without duration vanishes on drop', async () => {
        const [req] = cast(true, false).summons;

        expect(req.expiresRound).toBeUndefined();
        expect(req.concentrationOf).toMatchObject({ casterId: 'druid' });

        const { order } = await run([req], [caster()]);

        const dropped = order.map((p) =>
            p.basicInfo.id === 'druid'
                ? { ...p, battleData: { ...p.battleData, activeEffects: [] } }
                : p
        );

        const [gone] = summoned(
            dismissExpiredSummons(dropped, 2, rules).participants
        );

        expect(gone.battleData.dismissed).toBe(true);
    });
});
