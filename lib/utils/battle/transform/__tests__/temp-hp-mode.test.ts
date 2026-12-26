import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { applyTransforms } from '@/lib/utils/battle/transform/apply-transforms';
import { revertExpiredTransforms } from '@/lib/utils/battle/transform/revert';
import type { TransformRequest } from '@/lib/utils/battle/transform/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const bear = {
    id: 'bear',
    campaignId: 'c',
    name: 'Bear',
    raceId: null,
    level: 1,
    strength: 19,
    dexterity: 10,
    constitution: 16,
    intelligence: 2,
    wisdom: 13,
    charisma: 7,
    armorClass: 12,
    initiative: 0,
    speed: 40,
    gridSize: 1,
    maxHp: 20,
    proficiencyBonus: 2,
    attacks: [],
    knownSpells: [],
    avatar: null,
    createdAt: new Date(),
    immunities: [],
    morale: 0,
    maxTargets: 1,
    minTargets: 1,
    abilities: [],
    levelScaling: null,
    cr: 1,
    xp: null,
    multiattack: 1,
    legendaryActions: 0,
    legendaryResistances: 0,
    saveProficiencies: [],
    statblock: { movement: { walk: 40 }, creatureType: 'beast' },
    spellcasting: {},
    sourceId: null,
    sourceHash: null,
};

const deps = { loadPool: async () => ({ units: [bear as never], races: [] }) };

const req: TransformRequest = {
    targetId: 'v',
    casterId: 'c',
    unitId: 'bear',
    hpMode: 'tempHp',
    effect: {
        kind: 'transform',
        unitId: 'bear',
        hpMode: 'tempHp',
        revertAtZero: true,
        duration: { rounds: 5 },
    },
    spellId: 's',
    spellName: 'Polymorph',
    castId: 'cast1',
    expiresRound: 6,
};

const shaped = async (): Promise<BattleParticipant> => {
    const v = makeParticipant({ id: 'v', hp: 30, maxHp: 30 });

    const out = await applyTransforms(
        [v, makeParticipant({ id: 'c' })],
        [req],
        {
            campaignId: 'c',
            battleId: 'b',
            rules: DEFAULT_RULES,
            deps,
            round: 1,
        }
    );

    return out.order.find((p) => p.basicInfo.id === 'v') as BattleParticipant;
};

const hit = (before: BattleParticipant, amount: number) => {
    const after = applyRawDamage(before, amount);

    return applyDamageConsequences({
        before,
        after,
        amount,
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        participants: [after],
        crit: undefined,
        round: 1,
        map: null,
    }).participant;
};

describe('transform hpMode tempHp', () => {
    it('keeps own HP and grants the form HP as temp HP', async () => {
        const v = await shaped();

        expect(v.combatStats.currentHp).toBe(30);
        expect(v.combatStats.maxHp).toBe(30);
        expect(v.combatStats.tempHp).toBe(20);
        expect(v.combatStats.armorClass).toBe(12);
        expect(v.battleData.transform?.hpMode).toBe('tempHp');
    });

    it('drops the form when temp HP run out, overflow hits real HP', async () => {
        const out = hit(await shaped(), 25);

        expect(out.battleData.transform).toBeUndefined();
        expect(out.combatStats.tempHp).toBe(0);
        expect(out.combatStats.currentHp).toBe(25);
        expect(out.combatStats.armorClass).not.toBe(12);
    });

    it('holds the form while temp HP remain', async () => {
        const out = hit(await shaped(), 10);

        expect(out.battleData.transform).toBeDefined();
        expect(out.combatStats.tempHp).toBe(10);
        expect(out.combatStats.currentHp).toBe(30);
    });

    it('expiry keeps current HP', async () => {
        const v = await shaped();

        const { participants } = revertExpiredTransforms(
            [applyRawDamage(v, 5)],
            7,
            DEFAULT_RULES
        );

        expect(participants[0].battleData.transform).toBeUndefined();
        expect(participants[0].combatStats.currentHp).toBe(30);
        expect(participants[0].combatStats.tempHp).toBe(15);
    });

    it('drops the form when temp HP vanish outside damage', async () => {
        const v = await shaped();

        const { participants } = revertExpiredTransforms(
            [{ ...v, combatStats: { ...v.combatStats, tempHp: 0 } }],
            2,
            DEFAULT_RULES
        );

        expect(participants[0].battleData.transform).toBeUndefined();
    });

    it('keeps a higher pre-existing temp HP', async () => {
        const v = makeParticipant({ id: 'v', hp: 30, maxHp: 30 });

        const out = await applyTransforms(
            [
                { ...v, combatStats: { ...v.combatStats, tempHp: 50 } },
                makeParticipant({ id: 'c' }),
            ],
            [req],
            {
                campaignId: 'c',
                battleId: 'b',
                rules: DEFAULT_RULES,
                deps,
                round: 1,
            }
        );

        expect(
            out.order.find((p) => p.basicInfo.id === 'v')?.combatStats.tempHp
        ).toBe(50);
    });
});
