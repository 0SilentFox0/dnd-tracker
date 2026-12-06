import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { resolveWfrpAttack } from '@/systems/wfrp/rules/combat/resolve-attack';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const unit = (
    id: string,
    x: number,
    side: 'ally' | 'enemy'
): BattleParticipant => {
    const p = makeParticipant({ id, hp: 20, maxHp: 20 });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, side },
        battleData: { ...p.battleData, position: { x, y: 0 } },
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, bs: 99 },
                skillAdvances: {
                    'ranged:bow': 5,
                    'ranged:crossbow': 5,
                    'ranged:sling': 5,
                    'ranged:blackpowder': 5,
                },
            }),
        },
    };
};

const shotWith = (group: string): BattleAttack =>
    ({
        id: 'a',
        name: 'Shot',
        type: AttackType.RANGED,
        range: '150/450 ft',
        attackBonus: 0,
        damageDice: '',
        damageType: 'physical',
        system: ATTACK_SLOT.write({ qualities: [], flaws: [], group }),
    }) as unknown as BattleAttack;

const zoneMap = (cells: string[]): BattleMapConfig => ({
    cols: 100,
    rows: 5,
    background: null,
    opacity: 0.3,
    terrain: Object.fromEntries(
        cells.map((k) => [k, { kind: 'hazard' as const, zoneId: 'z' }])
    ),
    spellZones: {
        z: {
            casterId: 'c',
            spellId: 's',
            spellName: 'Shaft Turning',
            side: 'all',
            triggers: {},
            blocksMissiles: { groups: ['bow', 'crossbow'] },
        },
    },
});

const run = (group: string, targetX: number, cells: string[]) => {
    const attacker = unit('a', 0, ParticipantSide.ENEMY);

    const target = unit('t', targetX, ParticipantSide.ALLY);

    const ctx: ResolveAttackCtx = {
        attacker,
        target,
        attack: shotWith(group),
        participants: [attacker, target],
        rules,
        rng: () => 0.5,
        map: zoneMap(cells),
        manualRoll: 5,
    };

    return resolveWfrpAttack(ctx);
};

const blocked = (r: ReturnType<typeof run>) =>
    JSON.stringify(r.lines).includes('missileBlocked');

describe('arrow shield zone', () => {
    it('stops a bow shot at a target inside the zone', () => {
        const r = run('bow', 6, ['5:0', '6:0', '7:0']);

        expect(r.isHit).toBe(false);
        expect(blocked(r)).toBe(true);
    });

    it('stops a shot whose line crosses the zone', () => {
        expect(blocked(run('crossbow', 10, ['5:0', '6:0']))).toBe(true);
    });

    it('lets a shot past when the line misses the zone', () => {
        const r = run('bow', 10, ['5:3', '6:3']);

        expect(blocked(r)).toBe(false);
        expect(JSON.stringify(r.lines)).not.toContain('groupForbidden');
    });

    it('does not stop blackpowder or sling', () => {
        for (const g of ['blackpowder', 'sling']) {
            const r = run(g, 6, ['5:0', '6:0']);

            expect(blocked(r)).toBe(false);
            expect(JSON.stringify(r.lines)).not.toContain('groupForbidden');
        }
    });

    it('does not stop an archer standing inside the zone', () => {
        expect(blocked(run('bow', 10, ['0:0', '1:0', '2:0']))).toBe(false);
    });

    it('still stops a shot aimed into the zone from outside it', () => {
        expect(blocked(run('bow', 10, ['9:0', '10:0']))).toBe(true);
    });
});
