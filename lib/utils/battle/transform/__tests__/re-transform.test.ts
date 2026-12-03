import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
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

const request = (hpMode: 'pool' | 'tempHp', castId: string): TransformRequest => ({
    targetId: 'v',
    casterId: 'c',
    unitId: 'bear',
    ...(hpMode === 'tempHp' && { hpMode }),
    effect: {
        kind: 'transform',
        unitId: 'bear',
        ...(hpMode === 'tempHp' && { hpMode }),
        revertAtZero: true,
        duration: { rounds: 5 },
    },
    spellId: 's',
    spellName: 'Polymorph',
    castId,
    expiresRound: 6,
});

const apply = async (
    v: BattleParticipant,
    hpMode: 'pool' | 'tempHp',
    castId: string
): Promise<BattleParticipant> => {
    const out = await applyTransforms(
        [v, makeParticipant({ id: 'c' })],
        [request(hpMode, castId)],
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

const expire = (v: BattleParticipant) =>
    revertExpiredTransforms([v], 7, DEFAULT_RULES).participants[0];

describe('re-transform across hp modes', () => {
    it('pool form then tempHp form keeps the real HP', async () => {
        const base = makeParticipant({ id: 'v', hp: 30, maxHp: 30 });

        const pool = await apply(base, 'pool', 'cast1');

        expect(pool.combatStats.currentHp).toBe(20);

        const temp = await apply(pool, 'tempHp', 'cast2');

        expect(temp.combatStats.currentHp).toBe(30);
        expect(temp.combatStats.maxHp).toBe(30);
        expect(temp.combatStats.tempHp).toBe(20);

        const back = expire(temp);

        expect(back.battleData.transform).toBeUndefined();
        expect(back.combatStats.currentHp).toBe(30);
        expect(back.combatStats.maxHp).toBe(30);
    });

    it('tempHp form then pool form does not heal on revert', async () => {
        const base = makeParticipant({ id: 'v', hp: 30, maxHp: 30 });

        const hurt = applyRawDamage(await apply(base, 'tempHp', 'cast1'), 25);

        expect(hurt.combatStats.currentHp).toBe(25);

        const pool = await apply(hurt, 'pool', 'cast2');

        expect(pool.combatStats.currentHp).toBe(20);

        const back = expire(pool);

        expect(back.combatStats.currentHp).toBe(25);
        expect(back.combatStats.maxHp).toBe(30);
    });
});
