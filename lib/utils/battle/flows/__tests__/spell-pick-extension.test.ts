import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { buildSpellPick } from '@/lib/utils/battle/flows';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/spell-targeting';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import type { CastTargeting } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { BookSpell } from '@/types/content/spells';

const MAP = {
    cols: 40,
    rows: 40,
    background: null,
    opacity: 0.3,
} as unknown as BattleMapConfig;

const at = (id: string, side: ParticipantSide, x: number) => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id, side, name: id },
        battleData: { ...p.battleData, position: { x, y: 0 } },
    } as BattleParticipant;
};

const me = at('me', ParticipantSide.ALLY, 0);

const foes = [1, 2, 3, 4, 5].map((x) =>
    at(`e${x}`, ParticipantSide.ENEMY, x)
);

const order = [me, ...foes];

const spell = (targeting: object, level = 1) =>
    ({
        id: 's',
        name: 's',
        level,
        dice: 0,
        targeting,
        resolution: { kind: 'auto' },
    }) as unknown as BookSpell;

const pickOf = (
    targeting: object,
    extension?: CastExtension,
    map: BattleMapConfig | null = MAP,
    level = 1
) =>
    buildSpellPick(order, me, spell(targeting, level), DEFAULT_RULES, map, {
        castTest: true,
        extension,
    });

const accepts = (
    targeting: object,
    extension: CastExtension | undefined,
    count: number,
    map: BattleMapConfig | null,
    level = 1
) =>
    resolveSpellTargets(
        order,
        me,
        { id: 's', groupId: null, level },
        targeting as CastTargeting,
        foes.slice(0, count).map((p) => p.basicInfo.id),
        { map, rules: DEFAULT_RULES, extension }
    ).ok;

const KINDS: [string, object, number][] = [
    ['enemy', { kind: 'enemy', range: 60 }, 1],
    ['enemy, a shot', { kind: 'enemy', range: 60, projectiles: true }, 1],
    [
        'area',
        { kind: 'area', side: 'enemy', maxTargets: 2, range: 60 },
        2,
    ],
    [
        'area of shots',
        {
            kind: 'area',
            side: 'enemy',
            maxTargets: 2,
            range: 60,
            projectiles: true,
        },
        2,
    ],
];

describe.each([
    ['on the map', MAP],
    ['without a map', null],
])('the aim asks for as many targets as the server takes: %s', (_n, map) => {
    it.each(KINDS)('%s', (_name, targeting, base) => {
        const one = pickOf(targeting, undefined, map);

        expect(one.maxTargets ?? 1).toBe(base);

        for (const extraTargets of [1, 2]) {
            const pick = pickOf(targeting, { extraTargets }, map);

            const cap = base + extraTargets;

            expect(pick).toMatchObject({
                targetMode: 'multi',
                maxTargets: cap,
                reach: { targets: cap },
            });
            expect(accepts(targeting, { extraTargets }, cap, map)).toBe(true);
            expect(accepts(targeting, { extraTargets }, cap + 1, map)).toBe(
                false
            );
        }
    });
});

describe('the declared extension of the pick', () => {
    it('stretches the range, a touch only by the flat addition', () => {
        const bolt = { kind: 'enemy', range: 60 };

        const touch = { kind: 'enemy', range: 5 };

        expect(pickOf(bolt, { rangeMul: 2 }).range).toBe(120);
        expect(pickOf(bolt, { rangeMul: 2 }).reach?.range).toBe(120);
        expect(pickOf(bolt, { rangeAddFt: 18 }).range).toBe(78);
        expect(pickOf(touch, { rangeMul: 2 }).range).toBe(5);
        expect(pickOf(touch, { rangeAddFt: 18 }).range).toBe(23);
    });

    it('widens the area', () => {
        const blast = {
            kind: 'template',
            shape: 'circle',
            size: 10,
            side: 'enemy',
            maxTargets: 10,
            range: 60,
        };

        const pick = pickOf(blast, { areaMul: 2, extraTargets: 1 });

        expect(pick.template?.size).toBe(20);
        expect(pick.reach).toEqual({ targets: 1, range: 60, size: 20 });
        expect(pickOf(blast, { extraTargets: 1 }).reach).toEqual(
            pickOf(blast).reach
        );
    });

    it('without a map only the number of targets matters', () => {
        expect(
            pickOf({ kind: 'enemy', range: 60 }, { rangeMul: 2 }, null).reach
        ).toEqual({ targets: 1 });
    });

    it('a fallen ally and the caster stay one', () => {
        for (const targeting of [{ kind: 'allyDead' }, { kind: 'self' }])
            expect(
                pickOf(targeting, { extraTargets: 1 }).maxTargets
            ).toBeUndefined();
    });

    it('a spell without a casting test has no reach to compare', () => {
        const pick = buildSpellPick(
            order,
            me,
            spell({ kind: 'enemy' }),
            DEFAULT_RULES,
            MAP
        );

        expect(pick).not.toHaveProperty('reach');
    });
});
