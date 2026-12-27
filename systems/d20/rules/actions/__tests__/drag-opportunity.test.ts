import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { parseRules } from '@/lib/utils/rules/schema';
import { resolveMovement } from '@/systems/d20/rules/actions/movement';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const dnd = parseRules({ system: { key: 'dnd5e' } });

const freeStrikes = mechanicAbilities(
    { customMechanics: { list: [READY_MECHANICS.opportunity.build(dnd)] } },
    'units'
);

const mk = (
    id: string,
    side: 'ally' | 'enemy',
    x: number
): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            id,
            name: id,
            side: side as never,
        },
        combatStats: { ...base.combatStats, currentHp: 50, maxHp: 50 },
        battleData: {
            ...base.battleData,
            position: { x, y: 0 },
            attacks: [sword],
            resolvedAbilities: freeStrikes,
        },
    };
};

const heldBy = (p: BattleParticipant, grappler: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            {
                id: 'g',
                name: 'Grappled',
                abilityKey: `core:grapple:${grappler}`,
                source: { participantId: grappler },
                effects: [{ type: 'grappled' }],
            } as never,
        ],
    },
});

const walk = (participants: BattleParticipant[]) =>
    resolveMovement({
        map: { cols: 10, rows: 3, background: null, opacity: 1 },
        participants,
        mover: participants[0],
        to: { x: 5, y: 0 },
        path: [
            { x: 3, y: 0 },
            { x: 4, y: 0 },
            { x: 5, y: 0 },
        ],
        budget: 12,
        cost: 3,
        strike: resolveServerAttack,
        round: 1,
        battleId: 'b',
        rules: dnd,
        rng: () => 0.99,
    });

const attackers = (out: ReturnType<typeof walk>) =>
    out.participants
        .filter((p) => p.actionFlags.hasUsedReaction)
        .map((p) => p.basicInfo.id);

describe('dragging a grappled creature', () => {
    const grappler = mk('g', 'enemy', 2);

    const held = heldBy(mk('held', 'ally', 1), 'g');

    it('gives the one being carried no strike: the grappler never leaves it', () => {
        const out = walk([grappler, held]);

        expect(attackers(out)).toEqual([]);
        expect(out.participants[1].battleData.position).toEqual({ x: 4, y: 0 });
    });

    it('still lets a bystander strike at the one who walks away', () => {
        const out = walk([grappler, held, mk('other', 'ally', 3)]);

        expect(attackers(out)).toEqual(['other']);
    });
});
