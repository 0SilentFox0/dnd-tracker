import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { duel, duelist } from './fixtures';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { chooseMove } from '@/lib/utils/battle/simulation/tactics';
import { copyKey, MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { DEFAULT_PRICES } from '@/lib/utils/rules/magic-layers/defaults';
import { actionsOf } from '@/lib/workers/battle-sim/actions';
import { Table } from '@/lib/workers/battle-sim/table';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

const BOLT = {
    id: 's1',
    campaignId: 'c1',
    name: 'Bolt',
    level: 1,
    groupId: null,
    icon: null,
    dice: 1,
    dieSides: 6,
    cost: 'action',
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
    spellEffects: [
        {
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType: 'fire',
        },
    ],
    raceModifiers: [],
} as unknown as Spell;

const reserve = (max: number) => ({ label: '', max, rest: 'long' as const });

function caster(
    pay: CastLayer['pay'],
    { hp = 40, pools = {} } = {}
): BattleParticipant {
    const base = duelist('a', ParticipantSide.ALLY, { attacks: [] });

    return {
        ...base,
        combatStats: { ...base.combatStats, maxHp: 40, currentHp: hp },
        spellcasting: {
            spellSlots: {},
            knownSpells: [BOLT.id],
            layer: {
                pay,
                prices: [...DEFAULT_PRICES],
                healthPrices: [...DEFAULT_PRICES],
                shortfall: 'refuse',
                top: 9,
                raise: false,
            },
        },
        battleData: { ...base.battleData, pools },
    };
}

async function castOnce(fighter: BattleParticipant) {
    const side = duel({
        fighters: [fighter, duelist('b', ParticipantSide.ENEMY, { hp: 100 })],
    });

    const table = new Table(side, 'c1');

    const move = chooseMove(
        {
            actor: table.of('a'),
            order: table.ctx.participants,
            round: 1,
            rules: side.rules,
            spells: new Map([[BOLT.id, BOLT]]),
        },
        new Set()
    );

    await table.start();

    if (move) await table.apply(actionsOf(side, [BOLT], 'c1').move(move));

    return { move, after: table.of('a') };
}

describe('the payment of a simulated cast', () => {
    it('takes mana', async () => {
        const { after } = await castOnce(
            caster('mana', { pools: { [MANA_KEY]: reserve(10) } })
        );

        expect(
            after.battleData.abilityUsage?.[MANA_KEY]?.battle
        ).toBeGreaterThan(0);
    });

    it('takes health, but not below a quarter', async () => {
        const { after } = await castOnce(caster('health'));

        expect(after.combatStats.currentHp).toBeLessThan(40);

        const { move } = await castOnce(caster('health', { hp: 10 }));

        expect(move).toBeNull();
    });

    it('takes a copy', async () => {
        const key = copyKey(1, BOLT.id);

        const { after } = await castOnce(
            caster('copies', { pools: { [key]: reserve(2) } })
        );

        expect(after.battleData.abilityUsage?.[key]?.battle).toBe(1);
    });
});
