import { describe, expect, it } from 'vitest';

import spells from '@/data/templates/grim-d100/spells.json';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { settleWalk } from '@/lib/server/battles/mutations/move/settle-walk';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import {
    barrierCrossingTest,
    barrierStepper,
} from '@/lib/utils/battle/spell/zones/barrier';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint, SpellZoneRuntime } from '@/types/battle/grid';

const RULES = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const PASS = () => 0.0;

const FAIL = () => 0.99;

const barrier = (
    (spells as unknown as Array<{ slug: string; targeting: { zone: SpellZoneRuntime } }>).find(
        (s) => s.slug === 'threshold-line'
    ) as { targeting: { zone: SpellZoneRuntime } }
).targeting.zone.barrier;

const map = testMap(8, 1, {
    terrain: { '3:0': { kind: 'hazard' as const, zoneId: 'z' } },
    spellZones: {
        z: { casterId: 'c', spellId: 's', spellName: 'S', side: 'all', triggers: {}, barrier },
    },
});

const unit = (id: string, traitKey?: string): BattleParticipant => {
    const p = makeParticipant({
        id,
        side: ParticipantSide.ENEMY,
        hp: 10,
        maxHp: 10,
        abilities: traitKey ? [trait([{ kind: 'wfrpCreature', trait: traitKey }])] : [],
    });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.UNIT },
        battleData: { ...p.battleData, position: { x: 4, y: 0 } },
    } as BattleParticipant;
};

const START: GridPoint = { x: 2, y: 0 };

const PATH: GridPoint[] = [{ x: 3, y: 0 }, { x: 4, y: 0 }];

const cross = (mover: BattleParticipant, rng: () => number) => {
    const out = barrierCrossingTest({
        map,
        participants: [mover],
        mover,
        start: START,
        path: PATH,
        rules: RULES,
        rng,
    });

    return {
        failed: out.participants[0].battleData.position?.x === START.x,
        lines: out.lines,
    };
};

describe('threshold-line: crossing test', () => {
    it('an undead that fails Cool is turned back, one that passes crosses', () => {
        const dead = unit('u', 'undead');

        expect(barrierStepper(map, [dead], dead, RULES)).toBeNull();
        expect(cross(dead, FAIL).failed).toBe(true);
        expect(cross(dead, PASS).failed).toBe(false);
        expect(cross(dead, FAIL).lines.length).toBeGreaterThan(0);
    });

    it('a construct is blocked outright and never rolls', () => {
        const golem = unit('g', 'construct');

        const step = barrierStepper(map, [golem], golem, RULES);

        expect(step?.({ x: 2, y: 0 }, { x: 3, y: 0 })).toBe(true);
        expect(cross(golem, PASS)).toEqual({ failed: false, lines: [] });
    });

    it('a living creature is untouched', () => {
        const human = unit('h');

        expect(barrierStepper(map, [human], human, RULES)).toBeNull();
        expect(cross(human, FAIL)).toEqual({ failed: false, lines: [] });
    });
});

describe('threshold-line: stopping before the line', () => {
    const long: GridPoint[] = [
        { x: 2, y: 0 },
        { x: 3, y: 0 },
        { x: 4, y: 0 },
    ];

    const run = (rng: () => number) => {
        const dead = unit('u', 'undead');

        return barrierCrossingTest({
            map,
            participants: [dead],
            mover: dead,
            start: { x: 1, y: 0 },
            path: long,
            rules: RULES,
            rng,
        });
    };

    it('a failed test stops the mover on the last cell before the line, not on the start', () => {
        const out = run(FAIL);

        expect(out.walked).toBe(1);
        expect(out.participants[0].battleData.position).toEqual({ x: 2, y: 0 });
    });

    it('a passed test leaves the walk whole', () => {
        const out = run(PASS);

        expect(out.walked).toBeUndefined();
        expect(out.participants[0].battleData.position).toEqual({ x: 4, y: 0 });
    });

    it('the move-end hooks run for the cell the mover actually reached', () => {
        const dead = unit('u', 'undead');

        const ctx = context({ participants: [dead] });

        const from = { ...dead, battleData: { ...dead.battleData, position: { x: 1, y: 0 } } };

        const out = settleWalk({
            ctx: { ...ctx, rng: FAIL, meta: { ...ctx.meta, rules: RULES } },
            map,
            participants: [from],
            mover: from,
            moved: dead,
            path: long,
            cost: 3,
        });

        expect(out.landed.battleData.position).toEqual({ x: 2, y: 0 });
        expect(out.messages.length).toBeGreaterThan(0);
    });
});
