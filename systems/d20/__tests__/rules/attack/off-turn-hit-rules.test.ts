import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { resolveD20Attack } from '@/systems/d20/rules/attack';
import type { BattleAttack } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const flagged = (flag: 'critImmunity' | 'autoCritAdjacent') =>
    resolved({
        id: flag,
        name: flag,
        trigger: { event: 'passive' },
        effects: [{ kind: 'flag', flag }],
    } as never);

const BLADE = {
    id: 'sw',
    name: 'Blade',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
} as BattleAttack;

const offTurn = (
    over: Partial<ResolveAttackCtx>,
    target: ReturnType<typeof flagged>[] = [],
    die = 0.5
) => {
    const attacker = makeParticipant({ id: 'a', side: ParticipantSide.ENEMY });

    const victim = makeParticipant({
        id: 't',
        side: ParticipantSide.ALLY,
        abilities: target,
    });

    return resolveD20Attack({
        attacker,
        target: victim,
        attack: BLADE,
        participants: [attacker, victim],
        rules: DEFAULT_RULES,
        rng: () => die,
        offTurn: { noun: 'noun' } as never,
        ...over,
    });
};

describe('attacks outside the own turn follow the hit rules of any attack', () => {
    it('a hit on a helpless creature next to the attacker is a critical', () => {
        const r = offTurn({}, [flagged('autoCritAdjacent')]);

        expect(r.isHit).toBe(true);
        expect(r.attackRoll.isCritical).toBe(true);
    });

    it('immunity to critical hits turns a natural 20 into a normal hit', () => {
        const r = offTurn({}, [flagged('critImmunity')], 0.999);

        expect(r.isHit).toBe(true);
        expect(r.attackRoll.isCritical).toBe(false);
        expect(r.attackRoll.criticalEffect).toBeUndefined();
    });

    it('a missile wall stops a shot made outside the own turn', () => {
        const attacker = makeParticipant({ id: 'a' });

        const target = makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
        });

        attacker.battleData.position = { x: 2, y: 0 };
        target.battleData.position = { x: 20, y: 0 };

        const map = {
            cols: 40,
            rows: 5,
            background: null,
            opacity: 0.3,
            terrain: { '10:0': { kind: 'hazard', zoneId: 'z' } },
            spellZones: {
                z: {
                    casterId: 'c',
                    spellId: 'wind-wall',
                    spellName: 'Wind Wall',
                    side: 'all',
                    triggers: {},
                    blocksMissiles: { groups: ['ammunition'] },
                },
            },
        } as unknown as BattleMapConfig;

        const r = offTurn({
            attacker,
            target,
            participants: [attacker, target],
            attack: {
                ...BLADE,
                type: AttackType.RANGED,
                damageType: 'piercing',
                attackBonus: 99,
            },
            map,
        });

        expect(r.isHit).toBe(false);
    });
});
