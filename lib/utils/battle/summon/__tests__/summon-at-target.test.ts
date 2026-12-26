import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applySummon } from '@/lib/utils/abilities/registry/effects/summon';
import { SummonSchema } from '@/lib/utils/abilities/schema/effects/summon';
import { isAdjacentOnMap } from '@/lib/utils/battle/grid/reach/adjacency';
import {
    applyAbilitySummons,
    type SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const swarm = {
    id: 'u-swarm',
    campaignId: 'c1',
    name: 'Swarm',
    raceId: null,
    level: 1,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 10,
    initiative: 0,
    speed: 30,
    maxHp: 5,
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
} as unknown as UnitFromPrisma;

const deps: SummonDeps = {
    loadPool: async () => ({ units: [swarm], races: [] }),
};

const map: BattleMapConfig = {
    cols: 20,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const at = (p: BattleParticipant, x: number, y: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y } },
});

const caster = at(makeParticipant({ id: 'c' }), 0, 0);

const foe = (id: string, x: number, y: number) =>
    at(makeParticipant({ id, side: ParticipantSide.ENEMY }), x, y);

const emit = (targetIds: string[]) =>
    applySummon({
        participants: [caster],
        ability: resolved({
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [],
        }),
        effectIndex: 0,
        ownerId: 'c',
        effect: { kind: 'summon', unitId: 'u-swarm', at: 'target' },
        targetIds: [],
        event: {
            type: 'spellCast',
            actorId: 'c',
            targetIds,
            spellId: 's',
        } as AbilityEvent,
        ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
    }).summons ?? [];

describe('summon at target', () => {
    it('accepts at: target only', () => {
        const base = { kind: 'summon', unitId: 'u' };

        expect(SummonSchema.safeParse({ ...base, at: 'target' }).success).toBe(
            true
        );
        expect(SummonSchema.safeParse({ ...base, at: 'self' }).success).toBe(
            false
        );
    });

    it('emits one request per target', () => {
        const r = emit(['f1', 'f2']);

        expect(r.map((s) => s.atTargetId)).toEqual(['f1', 'f2']);
        expect(r.every((s) => s.count === 1)).toBe(true);
    });

    it('places each swarm next to its own target', async () => {
        const f1 = foe('f1', 3, 3);

        const f2 = foe('f2', 12, 6);

        const out = await applyAbilitySummons(emit(['f1', 'f2']), [caster, f1, f2], {
            campaignId: 'c1',
            battleId: 'b1',
            rng: () => 0,
            rules: DEFAULT_RULES,
            deps,
            map,
        });

        const swarms = out.order.filter((p) => p.battleData.summonedBy === 'c');

        expect(swarms).toHaveLength(2);
        expect(isAdjacentOnMap(map, swarms[0], f1)).toBe(true);
        expect(isAdjacentOnMap(map, swarms[1], f2)).toBe(true);
        expect(isAdjacentOnMap(map, swarms[0], f2)).toBe(false);
    });
});
