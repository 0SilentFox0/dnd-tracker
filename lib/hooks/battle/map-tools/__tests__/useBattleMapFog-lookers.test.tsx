// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { useBattleMapFog } from '@/lib/hooks/battle/map-tools/useBattleMapFog';
import type { BattleMapScene } from '@/lib/hooks/battle/scene/battle-map-scene';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { visibleToViewer } from '@/lib/utils/battle/interaction';
import { deriveMazeView } from '@/lib/utils/battle/modes/maze';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, FogState, GridPoint } from '@/types/battle-grid';

afterEach(cleanup);

const { ALLY, ENEMY } = ParticipantSide;

const token = (
    id: string,
    controlledBy: string,
    at: GridPoint,
    data: Partial<BattleParticipant['battleData']> = {}
): BattleParticipant => {
    const p = placed(id, {
        side: controlledBy === CONTROLLED_BY_DM ? ENEMY : ALLY,
        at,
    });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy },
        battleData: { ...p.battleData, facing: 'e', ...data },
    };
};

const status = (
    p: BattleParticipant,
    to: BattleParticipant['combatStats']['status'],
    dying = false
): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, status: to },
    battleData: { ...p.battleData, ...(dying && { dying: true as const }) },
});

const dead = (p: BattleParticipant) => status(p, CombatStatus.DEAD);

const hero = token('hero', 'u1', { x: 1, y: 1 });

const mate = token('mate', 'u2', { x: 1, y: 8 });

const guard: BattleParticipant = {
    ...mate,
    basicInfo: { ...mate.basicInfo, controlledBy: CONTROLLED_BY_DM },
};

const foes = [
    token('by-hero', CONTROLLED_BY_DM, { x: 2, y: 1 }),
    token('by-mate', CONTROLLED_BY_DM, { x: 2, y: 8 }),
    token('far', CONTROLLED_BY_DM, { x: 14, y: 4 }),
];

const VEIL = {
    activeEffects: [
        makeEffect('veil', { effects: [{ type: 'invisible', value: 0 }] }),
    ],
};

const veiled = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, ...VEIL },
});

const DARK = testMap(16, 10, { ambientLight: 'darkness' });

const FOG: FogState = { mode: 'vision', revealed: [], visionRadius: 3 };

const WALLS = Array.from({ length: 16 }, (_, x) => `${x}:5:s`);

/** Who looks, the party, whom nobody sees */
const CASES: [string, string | null, BattleParticipant[], string[]][] = [
    ['the hero is dead', 'u1', [dead(hero), mate], ['by-hero', 'far']],
    [
        'the hero is in the reserve',
        'u1',
        [
            {
                ...hero,
                battleData: {
                    ...hero.battleData,
                    position: undefined,
                    reserved: true,
                },
            },
            mate,
        ],
        ['by-hero', 'far'],
    ],
    ['no hero in the battle', 'u3', [hero, mate], ['far']],
    ["the DM's player view", null, [hero, mate], ['far']],
    [
        'the only one standing is invisible',
        'u1',
        [dead(hero), veiled(mate)],
        ['by-hero', 'far'],
    ],
    [
        'an ally of the DM stands alone',
        'u1',
        [dead(hero), guard],
        ['by-hero', 'far'],
    ],
    [
        'nobody of the party stands',
        'u1',
        [dead(hero), dead(mate)],
        ['by-hero', 'by-mate', 'far'],
    ],
    [
        'the hero is dying',
        'u1',
        [status(hero, CombatStatus.UNCONSCIOUS, true)],
        ['by-mate', 'far'],
    ],
];

const drawn = (
    map: BattleMapConfig,
    fog: FogState | undefined,
    ps: BattleParticipant[],
    userId: string | null,
    dm: { isDM?: boolean; dmUserIds?: string[]; as?: string } = {}
) => {
    const scene = {
        map,
        battle: {
            id: 'b1',
            initiativeOrder: ps,
            mapState: { fog },
            rules: DEFAULT_RULES,
        },
        viewer: {
            userId,
            isDM: dm.isDM ?? false,
            dmUserIds: dm.dmUserIds,
        },
        // as `deriveMapScene` hands it over
        participants: ps.filter(
            (p) =>
                !p.battleData.reserved &&
                (p.basicInfo.controlledBy === userId ||
                    !p.battleData.activeEffects.length)
        ),
    } as unknown as BattleMapScene;

    const { result } = renderHook(() => useBattleMapFog(scene));

    if (dm.as) act(() => result.current.preview.setParticipantId(dm.as!));

    return result.current.visibleParticipants;
};

/** Whose place the marks of the map may show */
const marked = (ps: BattleParticipant[], userId: string | null, isDM = false) =>
    idsOf(
        visibleToViewer({
            map: DARK,
            participants: ps,
            modeView: null,
            actor: {
                isDM,
                viewer: {
                    userId,
                    isDM,
                    readOnly: false,
                    canSeeEnemyHp: false,
                },
            },
            rules: DEFAULT_RULES,
        })
    );

const hiddenFoes = (seen: Iterable<string>) => {
    const ids = new Set(seen);

    return foes.map((p) => p.basicInfo.id).filter((id) => !ids.has(id));
};

const idsOf = (ps: BattleParticipant[]) => ps.map((p) => p.basicInfo.id);

const sentTo = (
    ctx: { map: BattleMapConfig; fog?: FogState },
    ps: BattleParticipant[]
) => {
    const { hiddenIds } = partySightOf(
        { ...ctx, dmUserIds: null, cellFeet: 5 },
        ps
    );

    return idsOf(ps).filter((id) => !hiddenIds.has(id));
};

describe.each(CASES)('%s', (_name, userId, party, expected) => {
    const ps = [...party, ...foes];

    it.each([
        ['in the dark', DARK, undefined],
        ['in the fog', testMap(16, 10), FOG],
        ['in both', DARK, FOG],
    ])('the server and the client hide the same: %s', (_where, map, fog) => {
        expect(hiddenFoes(sentTo({ map, fog }, ps))).toEqual(expected);
        expect(hiddenFoes(idsOf(drawn(map, fog, ps, userId)))).toEqual(
            expected
        );
    });

    it('the marks of the map hide the same', () => {
        expect(hiddenFoes(marked(ps, userId))).toEqual(expected);
    });

    it('the server and the client hide the same in a maze', () => {
        const map = mazeMap({ walls: WALLS }, 16, 10);

        const view = deriveMazeView({
            map,
            participants: ps,
            userId: userId ?? '',
            isDM: false,
            cellFeet: 5,
        });

        expect(hiddenFoes(sentTo({ map }, ps))).toEqual(expected);
        expect(hiddenFoes(view!.visibleIds)).toEqual(expected);
    });
});

it('the DM sees everybody', () => {
    expect(marked([dead(hero), dead(mate), ...foes], 'dm', true)).toHaveLength(
        5
    );
});

it('the fallen and the allies stay known when nobody stands', () => {
    expect(marked([dead(hero), dead(mate), ...foes], 'u3')).toEqual([
        'hero',
        'mate',
    ]);
});

it('an invisible enemy is hidden from the players also when nobody stands', () => {
    const map = testMap(16, 10);

    const { hiddenIds } = partySightOf({ map, dmUserIds: null, cellFeet: 5 }, [
        dead(hero),
        veiled(foes[2]),
        foes[0],
    ]);

    expect([...hiddenIds]).toEqual(['far']);
});

describe.each([
    ['in the dark', DARK, undefined],
    ['in the fog', testMap(16, 10), FOG],
])(
    "the DM's own heroes, whose owner is the id of the DM, %s",
    (_w, map, fog) => {
        const DM = 'dm-user';

        const owned = (p: BattleParticipant): BattleParticipant => ({
            ...p,
            basicInfo: { ...p.basicInfo, controlledBy: DM },
        });

        const boss = owned(token('boss', CONTROLLED_BY_DM, { x: 13, y: 4 }));

        const all = [...foes, boss];

        const unseenBy = (
            party: BattleParticipant[],
            userId: string | null,
            dm?: Parameters<typeof drawn>[4]
        ) => {
            const seen = new Set(
                idsOf(drawn(map, fog, [...party, ...all], userId, dm))
            );

            return idsOf(all).filter((id) => !seen.has(id));
        };

        it('the boss lends the player view of the DM no eyes', () => {
            expect(unseenBy([hero, mate], null, { dmUserIds: [DM] })).toEqual([
                'far',
                'boss',
            ]);
        });

        it('with nobody but heroes of the DM the player view is theirs', () => {
            expect(unseenBy([owned(hero)], null, { dmUserIds: [DM] })).toEqual([
                'by-mate',
                'far',
                'boss',
            ]);
        });

        it('a preview as such a hero is the view of the party', () => {
            expect(
                unseenBy([hero, owned(mate)], DM, {
                    isDM: true,
                    dmUserIds: [DM],
                    as: 'mate',
                })
            ).toEqual(['far', 'boss']);
        });
    }
);
