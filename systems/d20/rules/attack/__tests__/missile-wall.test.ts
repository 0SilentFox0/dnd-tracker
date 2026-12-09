import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { resolveD20Attack } from '@/systems/d20/rules/attack';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const at = (id: string, x: number, side: ParticipantSide): BattleParticipant => {
    const p = makeParticipant({ id, side });

    return { ...p, battleData: { ...p.battleData, position: { x, y: 0 } } };
};

const map = {
    cols: 40,
    rows: 5,
    background: null,
    opacity: 0.3,
    terrain: Object.fromEntries(['10:0', '11:0'].map((k) => [k, { kind: 'hazard', zoneId: 'z' }])),
    spellZones: {
        z: {
            casterId: 'c',
            spellId: 'wind-wall',
            spellName: 'Wind Wall',
            side: 'all',
            triggers: {},
            blocksMissiles: { groups: ['ammunition', 'thrown'] },
        },
    },
} as unknown as BattleMapConfig;

const shoot = (attack: Partial<BattleAttack>, withMap: BattleMapConfig | null = map) => {
    const attacker = at('a', 2, ParticipantSide.PLAYER);

    const target = at('t', 20, ParticipantSide.ENEMY);

    const ctx: ResolveAttackCtx = {
        attacker,
        target,
        attack: {
            name: 'Atk',
            attackBonus: 99,
            damageDice: '1d6',
            damageType: 'piercing',
            type: AttackType.RANGED,
            ...attack,
        } as BattleAttack,
        participants: [attacker, target],
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        map: withMap,
        manualRoll: 15,
    };

    return resolveD20Attack(ctx);
};

describe('wind wall against d20 attacks', () => {
    it('an arrow through the wall misses; the line is reported', () => {
        const r = shoot({ traits: ['ammunition'] });

        expect(r.isHit).toBe(false);
        expect(JSON.stringify(r.lines)).toContain('missileBlocked');
    });

    it('thrown weapons are stopped, melee and trait-less shots are not', () => {
        expect(shoot({ traits: ['thrown'] }).isHit).toBe(false);
        expect(shoot({ type: AttackType.MELEE, traits: ['thrown'] }).isHit).toBe(false);
        expect(shoot({ type: AttackType.MELEE }).isHit).toBe(true);
    });

    it('a trait-less statblock bow shot is stopped, a non-physical ranged attack is not', () => {
        expect(shoot({ name: 'Longbow', traits: undefined }).isHit).toBe(false);
        expect(shoot({ damageType: 'acid' }).isHit).toBe(true);
    });

    it('without the zone the arrow lands', () => {
        expect(shoot({ traits: ['ammunition'] }, null).isHit).toBe(true);
    });
});
