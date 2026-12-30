import { describe, expect, it } from 'vitest';

import {
    ally,
    by,
    change,
    data,
    foeAt,
    get,
    loadedOf,
    NOWHERE,
    placeOf,
    type State,
    torch,
    unseen,
    wire,
} from './support/unseen-world';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { AttackType, CombatStatus } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { readBattleScene } from '@/lib/server/battles/read/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import {
    diffParticipants,
    type StoredBattleEvent,
} from '@/lib/utils/battle/store';
import {
    actorEvent,
    eventToBattleAction,
} from '@/lib/utils/battle/store/event-mapping';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { lightHiddenIds } from '@/lib/utils/battle/vision/light-hidden';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

const FAR = { x: 13, y: 4 };

const FARTHER = { x: 14, y: 3 };

const NEAR = { x: 2, y: 2 };

const hero = ally('hero', { x: 1, y: 2 }, 'u1');

const mate = ally('mate', { x: 1, y: 4 }, 'u2');

const guard = ally('guard', { x: 1, y: 0 }, CONTROLLED_BY_DM);

const DARK = testMap(16, 6, { ambientLight: 'darkness' });

const LAMP = {
    ...FAR,
    radius: 2,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
};

const WALL = ['0', '1', '2', '3', '4', '5'].map((y) => `6:${y}:e`);

const MAZE = mazeMap({ walls: WALL }, 16, 6);

const CAUSES: [string, State][] = [
    ['darkness', { map: DARK, ps: [hero, mate, guard, foeAt(FAR)] }],
    ['the maze', { map: MAZE, ps: [hero, mate, guard, foeAt(FAR)] }],
    [
        'invisibility',
        { map: testMap(16, 6), ps: [hero, mate, guard, unseen(foeAt(FAR))] },
    ],
];

const patchFoe = (
    ps: BattleParticipant[],
    over: Partial<BattleParticipant['battleData']>
) => ps.map((p) => (p.basicInfo.id === 'foe' ? data(p, over) : p));

const AIM = actorEvent(1, foeAt(FAR), 'spell', {
    actionDetails: { aimCell: FAR },
});

const askedBy = ({ map, ps }: State, isDM: boolean) => {
    const { deps } = memoryPipeline(loadedOf({ map, ps }, isDM));

    return {
        ...deps,
        getUserId: async () => (isDM ? 'dm' : 'u1'),
        loadRecentEvents: async () => [
            eventToBattleAction({ ...AIM, seq: 4 } as StoredBattleEvent, 'b1'),
        ],
    };
};

describe.each(CAUSES)('an enemy hidden from the party by %s', (_, state) => {
    it('has no place in the answer of GET, which is also the first HTML', async () => {
        const body = async (isDM: boolean) =>
            (
                await readBattleScene(
                    { id: 'c1', battleId: 'b1' },
                    askedBy(state, isDM)
                )
            ).text();

        expect(await body(false)).toContain('"foe"');
        expect(await body(false)).not.toContain('"x":13');
        expect(await body(true)).toContain('"aimCell":{"x":13,"y":4}');
    });

    it('leaves no cell in the log of its spell', async () => {
        const sent = await change(state, {}, { over: { events: [AIM] } });

        expect(sent.public.log).toHaveLength(1);
        expect(JSON.stringify(sent.public)).not.toContain('"x":13');
        expect(JSON.stringify(sent.dm.log)).toContain('"x":13');
    });

    it('has no place in the full scene of a player', () => {
        const ps = patchFoe(state.ps, {
            turnStartPosition: FARTHER,
            airborne: { landAt: FARTHER, round: 2 } as never,
        });

        const scene = get({ ...state, ps });

        expect(placeOf(scene.initiativeOrder)).toEqual(NOWHERE);
        expect(JSON.stringify(scene.initiativeOrder)).not.toMatch(/"x":1[34]/);
    });

    it('keeps it for the DM, and the party keeps its own', () => {
        const dm = get(state, { isDM: true });

        const player = get(state);

        expect(placeOf(dm.initiativeOrder).position).toEqual(FAR);

        for (const id of ['hero', 'mate', 'guard'])
            expect(placeOf(player.initiativeOrder, id)).toEqual(
                placeOf(dm.initiativeOrder, id)
            );
    });

    it('moves unseen: neither the channel nor the answer tells where, the DM is told', async () => {
        const ps = patchFoe(state.ps, {
            position: FARTHER,
            turnStartPosition: FAR,
            movementUsed: 1,
        });

        for (const isDM of [true, false]) {
            const sent = await change(state, { ps }, { isDM });

            expect(JSON.stringify(sent.public)).not.toMatch(
                /"x":1[34]|movementUsed/
            );
            expect(JSON.stringify(sent.dm)).toContain(JSON.stringify(FARTHER));
            expect(JSON.stringify(sent.reply).includes('"x":14')).toBe(isDM);
            expect(sent.cached).toHaveProperty(
                'initiativeOrder',
                wire(get({ ...state, ps }, undefined, 2).initiativeOrder)
            );
        }
    });

    it('is born without a place: a summoned creature nobody sees', async () => {
        const born =
            state.ps[3].battleData.activeEffects.length > 0
                ? unseen(foeAt(FARTHER, 'imp'))
                : foeAt(FARTHER, 'imp');

        const sent = await change(state, { ps: [...state.ps, born] });

        expect(placeOf(sent.public.upserted, 'imp')).toEqual(NOWHERE);
        expect(placeOf(sent.dm.upserted, 'imp').position).toEqual(FARTHER);
    });

    it('a rollback does not bring the place back', async () => {
        const moved = {
            ...state,
            ps: patchFoe(state.ps, { position: FARTHER }),
        };

        const rows = state.ps.map((p, orderIndex) =>
            splitParticipant(p, { orderIndex, isPending: false })
        );

        const sent = await change(
            moved,
            {},
            {
                mutate: (ctx) => {
                    const old = buildSnapshotState(
                        ctx.scene,
                        rows,
                        diffParticipants(rows, rows),
                        ctx.meta.map
                    );

                    return createRollbackMutation(
                        async () => [{ seq: 4, state: old }],
                        async () => true
                    )(ctx, { actionIndex: 4 });
                },
            }
        );

        expect(JSON.stringify(sent.public)).not.toMatch(/"x":1[34]/);
        expect(sent.public.cancelledFrom).toBe(4);
        expect(sent.dm).toBeDefined();
    });
});

const darkState = (ps: BattleParticipant[], over = {}): State => ({
    map: { ...DARK, ...over },
    ps,
});

const near = data(foeAt(FAR), { position: NEAR });

const scout = ally('hero', { x: 5, y: 2 }, 'u1');

const LIT_BY_HERO = torch(ally('hero', { x: 1, y: 2 }, 'u1'), 90);

const APPEARS: [string, State, State][] = [
    [
        'an enemy steps up to a hero in the dark',
        darkState([hero, mate, foeAt(FAR)]),
        darkState([hero, mate, near]),
    ],
    [
        'a lamp is lit over it',
        darkState([hero, mate, foeAt(FAR)]),
        darkState([hero, mate, foeAt(FAR)], { lights: [LAMP] }),
    ],
    [
        'a hero lights a torch',
        darkState([hero, mate, foeAt(FAR)]),
        darkState([LIT_BY_HERO, mate, foeAt(FAR)]),
    ],
    [
        'the day breaks',
        darkState([hero, mate, foeAt(FAR)]),
        { map: testMap(16, 6), ps: [hero, mate, foeAt(FAR)] },
    ],
    [
        'its invisibility ends',
        { map: testMap(16, 6), ps: [hero, mate, unseen(foeAt(FAR))] },
        { map: testMap(16, 6), ps: [hero, mate, foeAt(FAR)] },
    ],
    [
        'a wall of the maze opens',
        { map: MAZE, ps: [scout, mate, foeAt({ x: 7, y: 2 })] },
        {
            map: mazeMap({ walls: WALL.filter((w) => w !== '6:2:e') }, 16, 6),
            ps: [scout, mate, foeAt({ x: 7, y: 2 })],
        },
    ],
];

describe.each([
    ...APPEARS.map(
        ([name, hidden, shown]) => [name, hidden, shown, true] as const
    ),
    ...APPEARS.map(
        ([name, hidden, shown]) =>
            [`undone: ${name}`, shown, hidden, false] as const
    ),
])('%s', (_, before, after, appears) => {
    const changed = {
        ps: after.ps,
        ...(after.map !== before.map && { map: after.map }),
    };

    it('the players get it with the same change, as a small patch', async () => {
        const sent = await change(before, changed);

        expect(sent.public).not.toHaveProperty('refetch');
        expect(sent.cached).not.toBe('refetch');

        const fresh = wire(get(after, undefined, 2));

        expect(placeOf(fresh.initiativeOrder).position !== undefined).toBe(
            appears
        );
        expect(sent.cached).toHaveProperty(
            'initiativeOrder',
            fresh.initiativeOrder
        );
        expect(sent.public.upserted.map((p) => p.basicInfo.id)).toEqual(
            sent.dm?.upserted.map((p) => p.basicInfo.id) ?? []
        );
    });
});

describe('a real action of a player', () => {
    const veil = (p: BattleParticipant) => {
        const { activeEffects } = unseen(p).battleData;

        return data(p, {
            activeEffects: activeEffects.map((e) => ({
                ...e,
                armed: true,
                expireAtTurnEnd: true,
            })),
        });
    };

    it('the end of the turn that ends an invisibility shows the enemy', async () => {
        const state = {
            map: testMap(16, 6),
            ps: [veil(foeAt(FAR)), hero, mate],
        };

        expect(placeOf(get(state).initiativeOrder)).toEqual(NOWHERE);

        const sent = await change(
            state,
            {},
            { mutate: (ctx) => nextTurnMutation(ctx) }
        );

        const { initiativeOrder } = sent.cached as ReturnType<typeof get>;

        expect(placeOf(initiativeOrder)).toMatchObject({
            position: FAR,
            facing: 'e',
        });
    });

    it('an attack in the dark tells nothing of the enemies further off', async () => {
        const sword = {
            id: 'sword',
            name: 'Sword',
            type: AttackType.MELEE,
            attackBonus: 5,
            damageDice: '1d8',
            damageType: 'slashing',
        };

        const sent = await change(
            darkState([
                data(hero, { attacks: [sword] }),
                data(foeAt(NEAR, 'near'), { position: NEAR }),
                foeAt(FAR),
            ]),
            {},
            {
                isDM: false,
                mutate: (ctx) =>
                    attackMutation(
                        ctx,
                        attackBodySchema.parse({
                            attackerId: 'hero',
                            attackId: 'sword',
                            targetId: 'near',
                            d20Roll: 15,
                            damageRolls: [8],
                        })
                    ),
            }
        );

        expect(sent.public.patched?.map((p) => p.id)).toContain('near');

        for (const part of [sent.public, sent.reply])
            expect(JSON.stringify(part)).not.toContain('"x":13');
    });
});

describe('an enemy in the light of a carrier nobody sees', () => {
    const bearer = (at: GridPoint) => unseen(torch(foeAt(at, 'bearer'), 10));

    const party = (at: GridPoint) =>
        darkState([hero, mate, foeAt(FAR), bearer(at)]);

    const drawn = (scene: ReturnType<typeof get>) =>
        lightHiddenIds(
            scene.map,
            scene.initiativeOrder,
            {
                userIds: ['u1'],
                shareAllies: true,
                dmUserIds: null,
            },
            5
        );

    it('is shown, and the carrier is not', () => {
        const scene = get(party(FARTHER));

        expect(placeOf(scene.initiativeOrder).position).toEqual(FAR);
        expect(placeOf(scene.initiativeOrder, 'bearer')).toEqual(NOWHERE);
        expect([...drawn(scene)]).toEqual([]);
    });

    it('is gone with the light', async () => {
        const away = party({ x: 15, y: 0 }).ps.map((p) =>
            p.basicInfo.id === 'bearer' ? data(p, { resolvedAbilities: [] }) : p
        );

        for (const [before, after] of [
            [party(FARTHER).ps, away],
            [away, party(FARTHER).ps],
        ]) {
            const sent = await change(darkState(before), { ps: after });

            const scene = wire(get(darkState(after), undefined, 2));

            const cached = sent.cached as typeof scene;

            expect(placeOf(cached.initiativeOrder)).toEqual(
                placeOf(scene.initiativeOrder)
            );
            expect(JSON.stringify(sent.public)).not.toMatch(/"x":1[45]/);
        }
    });
});

describe('who is one of the party', () => {
    const lit = { x: 12, y: 4 };

    it('an enemy only a teammate or an ally of the DM sees is known to all', () => {
        for (const eyes of [
            ally('mate', lit, 'u2'),
            ally('guard', lit, CONTROLLED_BY_DM),
        ])
            expect(
                placeOf(
                    get(darkState([hero, eyes, foeAt(FAR)])).initiativeOrder
                ).position
            ).toEqual(FAR);
    });

    it('a player whose hero is down sees what the party sees', () => {
        const down = {
            ...hero,
            combatStats: { ...hero.combatStats, status: CombatStatus.DEAD },
        };

        for (const map of [DARK, MAZE])
            expect(
                placeOf(
                    get({ map, ps: [down, mate, foeAt(FAR)] }).initiativeOrder
                )
            ).toEqual(NOWHERE);
    });

    it('every enemy is hidden when nobody of the party stands', () => {
        const down = {
            ...hero,
            combatStats: { ...hero.combatStats, status: CombatStatus.DEAD },
        };

        for (const [, { map, ps }] of CAUSES)
            expect(
                placeOf(get({ map, ps: [down, ps[3]] }).initiativeOrder)
            ).toEqual(NOWHERE);
    });

    it('a dying hero still stands: the enemy beside is known', () => {
        const dying: BattleParticipant = {
            ...hero,
            combatStats: {
                ...hero.combatStats,
                status: CombatStatus.UNCONSCIOUS,
            },
            battleData: { ...hero.battleData, dying: true },
        };

        for (const map of [DARK, MAZE])
            expect(
                placeOf(get({ map, ps: [dying, foeAt(NEAR)] }).initiativeOrder)
                    .position
            ).toEqual(NEAR);
    });

    it('the fall of the last hero takes the places of the enemies away', async () => {
        const down = {
            ...hero,
            combatStats: { ...hero.combatStats, status: CombatStatus.DEAD },
        };

        const sent = await change(darkState([hero, foeAt(NEAR)]), {
            ps: [down, foeAt(NEAR)],
        });

        const { initiativeOrder } = sent.cached as ReturnType<typeof get>;

        expect(placeOf(initiativeOrder)).toEqual(NOWHERE);
        expect(placeOf(initiativeOrder, 'hero').position).toEqual({
            x: 1,
            y: 2,
        });
    });

    it('a hero under an enemy spell and an invisible ally keep their place', () => {
        const charmed = by(foeAt(FAR, 'charmed'), 'u2');

        const veiled = unseen(ally('guard', FARTHER, CONTROLLED_BY_DM));

        for (const map of [testMap(16, 6), MAZE]) {
            const { initiativeOrder } = get({
                map,
                ps: [hero, unseen(charmed), veiled],
            });

            expect(placeOf(initiativeOrder, 'charmed').position).toEqual(FAR);
            expect(placeOf(initiativeOrder, 'guard').position).toEqual(FARTHER);
        }
    });

    it('an invisible enemy a spell has revealed keeps its place', () => {
        const shown = unseen(foeAt(FAR));

        const revealed = data(shown, {
            activeEffects: [
                ...shown.battleData.activeEffects,
                makeEffect('glitter', {
                    abilityEffects: [
                        { kind: 'flag', flag: 'revealed' },
                    ] as never,
                }),
            ],
        });

        expect(
            placeOf(
                get({ map: testMap(16, 6), ps: [hero, revealed] })
                    .initiativeOrder
            ).position
        ).toEqual(FAR);
    });
});

it('a battle with nothing hidden sends one message, as before', async () => {
    const state = { map: testMap(16, 6), ps: [hero, mate, guard] };

    const sent = await change(state, {
        ps: [hero, mate, data(guard, { position: NEAR })],
    });

    expect(sent.dm).toBeUndefined();
});
