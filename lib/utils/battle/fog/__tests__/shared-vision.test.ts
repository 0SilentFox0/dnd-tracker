import { describe, expect, it } from 'vitest';

import {
    fogHiddenIds,
    fogSightOfPlayers,
    fogViewOf,
} from '../participant-visibility';

import { EffectMarker, ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, FogState, GridPoint } from '@/types/battle-grid';

const { ALLY, ENEMY } = ParticipantSide;

const token = (
    id: string,
    controlledBy: string,
    at: GridPoint,
    side: ParticipantSide = ALLY,
    effects: ActiveEffect[] = []
): BattleParticipant => {
    const p = placed(id, { side, at });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy },
        battleData: { ...p.battleData, activeEffects: effects },
    };
};

const FOG: FogState = { mode: 'vision', revealed: [], visionRadius: 5 };

// two rooms split by a wall with a closed door at y = 2
const rooms = (over: Partial<BattleMapConfig> = {}): BattleMapConfig =>
    testMap(12, 5, {
        walls: [0, 1, 3, 4].map((y) => `5:${y}:e`),
        doors: { '5:2:e': { open: false } },
        ...over,
    });

const LEFT = { x: 3, y: 2 };

const RIGHT = { x: 8, y: 2 };

const ids = (set: ReadonlySet<string>) => [...set].sort();

describe('players with different vision on one map', () => {
    const order = [
        token('a1', 'ann', LEFT),
        token('b1', 'bob', RIGHT),
        token('near-a', CONTROLLED_BY_DM, { x: 4, y: 2 }, ENEMY),
        token('near-b', CONTROLLED_BY_DM, { x: 9, y: 2 }, ENEMY),
    ];

    const seenBy = (
        map: BattleMapConfig,
        viewerId: string,
        shareAllies = false
    ) =>
        fogViewOf({ map, fog: FOG, dmUserIds: null, cellFeet: 5 }, order, {
            viewerId,
            isDM: false,
            shareAllies,
        });

    it('what one player sees never reaches the other, whoever is asked first', () => {
        for (const first of ['ann', 'bob']) {
            const map = rooms();

            seenBy(map, first);

            expect(ids(seenBy(map, 'ann').visibleIds)).toEqual([
                'a1',
                'near-a',
            ]);
            expect(ids(seenBy(map, 'bob').visibleIds)).toEqual([
                'b1',
                'near-b',
            ]);
            expect(seenBy(map, 'ann').visible.has('8:2')).toBe(false);
            expect(seenBy(map, 'bob').visible.has('3:2')).toBe(false);
        }
    });

    it('a shared view does not widen a later private one', () => {
        const map = rooms();

        expect(ids(seenBy(map, 'ann', true).visibleIds)).toEqual([
            'a1',
            'b1',
            'near-a',
            'near-b',
        ]);
        expect(ids(seenBy(map, 'ann').visibleIds)).toEqual(['a1', 'near-a']);
        expect(
            ids(
                fogHiddenIds(
                    { map, fog: FOG, dmUserIds: null, cellFeet: 5 },
                    order,
                    ['bob']
                )
            )
        ).toEqual(['a1', 'near-a']);
    });

    it('an illusion studied by one side hides the target from the other on the same cell', () => {
        const map = testMap(12, 5, {
            terrain: Object.fromEntries(
                [0, 1, 2, 3, 4].map((y) => [
                    `5:${y}`,
                    {
                        kind: 'hazard' as const,
                        zoneId: 'ill',
                        blocksSight: true,
                    },
                ])
            ),
            spellZones: {
                ill: {
                    casterId: 'c',
                    spellId: 's',
                    spellName: 'Silent Image',
                    side: 'all',
                    triggers: {},
                    illusion: { study: 'investigation' },
                    seenThroughBy: ['a1'],
                },
            },
        });

        const both = [
            token('a1', 'ann', LEFT),
            token('e1', 'eve', LEFT, ENEMY),
            token('far', CONTROLLED_BY_DM, RIGHT, ENEMY),
        ];

        const see = (viewerId: string) =>
            fogViewOf({ map, fog: FOG, dmUserIds: null, cellFeet: 5 }, both, {
                viewerId,
                isDM: false,
            }).visibleIds.has('far');

        expect([see('ann'), see('eve'), see('ann')]).toEqual([
            true,
            false,
            true,
        ]);
    });
});

describe('fogSightOfPlayers', () => {
    it('follows a door opened between two calls with the same participants', () => {
        const order = [
            token('a1', 'ann', LEFT),
            token('foe', CONTROLLED_BY_DM, RIGHT, ENEMY),
        ];

        const shut = rooms();

        const open = rooms({ doors: { '5:2:e': { open: true } } });

        const hidden = (map: BattleMapConfig) =>
            ids(
                fogSightOfPlayers(
                    { map, fog: FOG, dmUserIds: null, cellFeet: 5 },
                    order
                ).hiddenIds
            );

        expect([hidden(shut), hidden(open), hidden(shut)]).toEqual([
            ['foe'],
            [],
            ['foe'],
        ]);
    });

    it('equals the union of every player asked alone', () => {
        const rng = (
            (s: number) => () =>
                (s = (s * 48271) % 2147483647) / 2147483647
        )(11);

        const roll = (n: number) => Math.floor(rng() * n);

        const hiddenEffect = makeEffect('h', {
            effects: [{ type: EffectMarker.HIDDEN }] as never,
        });

        const ethereal = makeEffect('o', {
            offMap: { mode: 'ethereal' } as never,
        });

        for (let round = 0; round < 60; round++) {
            const owners = ['ann', 'bob', 'cid', CONTROLLED_BY_DM];

            const order = Array.from({ length: 9 }, (_, i) =>
                token(
                    `p${i}`,
                    owners[roll(4)],
                    { x: roll(12), y: roll(8) },
                    roll(3) ? ALLY : ENEMY,
                    [[], [], [hiddenEffect], [ethereal]][roll(4)]
                )
            );

            const map = testMap(12, 8, {
                walls: Array.from(
                    { length: 14 },
                    () => `${roll(11)}:${roll(7)}:${roll(2) ? 'e' : 's'}`
                ),
                sensors: {
                    eye: {
                        casterId: `p${roll(9)}`,
                        spellId: 'eye',
                        spellName: 'Eye',
                        kind: roll(2) ? 'sight' : 'tokens',
                        anchor: { cell: { x: roll(12), y: roll(8) } },
                        radius: 2,
                        untilRound: 9,
                        tokenIds: ['p1', 'p2'],
                    },
                },
            });

            const ctx = {
                map,
                fog: { ...FOG, visionRadius: 3 },
                dmUserIds: null,
                cellFeet: 5,
            };

            const players = [
                ...new Set(order.map((p) => p.basicInfo.controlledBy)),
            ].filter((id) => id !== CONTROLLED_BY_DM);

            // a fresh copy per player: the reference shares nothing between viewers
            const alone = players.map(
                (viewerId) =>
                    fogViewOf(structuredClone(ctx), order, {
                        viewerId,
                        isDM: false,
                        shareAllies: true,
                    }).visibleIds
            );

            const unseen = order
                .map((p) => p.basicInfo.id)
                .filter((id) => !alone.some((seen) => seen.has(id)));

            expect(ids(fogSightOfPlayers(ctx, order).hiddenIds)).toEqual(
                unseen.sort()
            );
        }
    });
});
