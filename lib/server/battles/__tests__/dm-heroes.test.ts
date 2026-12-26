import { describe, expect, it } from 'vitest';

import {
    ally,
    by,
    change,
    data,
    DM_IDS,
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
import {
    AttackType,
    CombatStatus,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { readBattleScene } from '@/lib/server/battles/read/battle';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { actorEvent } from '@/lib/utils/battle/store/event-mapping';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { FogState } from '@/types/battle/grid';

const [OWNER, CO_DM] = DM_IDS;

const character = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.CHARACTER },
});

const BOW: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    attackBonus: 5,
    damageDice: '1d8',
    damageType: 'piercing',
    range: '600',
};

const hero = character(
    data(ally('hero', { x: 1, y: 1 }, 'u1'), { attacks: [BOW] })
);

const mate = character(ally('mate', { x: 2, y: 1 }, 'u2'));

const orc = foeAt({ x: 25, y: 25 }, 'orc');

const bossOf = (owner: string) =>
    character(by(foeAt({ x: 24, y: 25 }, 'boss'), owner));

const dead = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, status: CombatStatus.DEAD },
});

const DARK = testMap(30, 30, { ambientLight: 'darkness' });

const FOG: FogState = { mode: 'vision', revealed: [], visionRadius: 6 };

const WALL = Array.from({ length: 30 }, (_, y) => `12:${y}:e`);

const WHERE: [string, Omit<State, 'ps'>][] = [
    ['in the dark', { map: DARK }],
    ['in the fog', { map: testMap(30, 30), fog: FOG }],
    ['in a maze', { map: mazeMap({ walls: WALL }, 30, 30) }],
];

const CELLS = /"x":2[3-6]/;

const TABLE = WHERE.flatMap(([where, scene]) =>
    [CONTROLLED_BY_DM, OWNER, CO_DM].map(
        (owner) =>
            [
                `${where}, the owner of the boss is '${owner}'`,
                { ...scene, ps: [hero, mate, orc, bossOf(owner)] },
            ] as [string, State]
    )
);

describe.each(TABLE)('an enemy hero of the DM %s', (_, state) => {
    const moved = (id: string, x: number): State => ({
        ...state,
        ps: state.ps.map((p) =>
            p.basicInfo.id === id ? data(p, { position: { x, y: 26 } }) : p
        ),
    });

    it.each([['u1'], ['u2'], ['u3']])(
        'the scene of %s has no place of the orc and of the boss',
        (userId) => {
            const { initiativeOrder } = get(state, { userId });

            for (const id of ['orc', 'boss'])
                expect(placeOf(initiativeOrder, id)).toEqual(NOWHERE);

            for (const id of ['hero', 'mate'])
                expect(placeOf(initiativeOrder, id).position).toBeDefined();
        }
    );

    it('nor has the first HTML, the DM gets both', async () => {
        const body = async (isDM: boolean) => {
            const { deps } = memoryPipeline(loadedOf(state, isDM));

            const answer = await readBattleScene(
                { id: 'c1', battleId: 'b1' },
                { ...deps, getUserId: async () => (isDM ? OWNER : 'u1') }
            );

            return answer.text();
        };

        expect(await body(false)).not.toMatch(CELLS);
        expect(await body(true)).toMatch(CELLS);
    });

    it.each([['orc'], ['boss']])(
        'the %s moves: neither the channel nor the answer to a player tells where',
        async (id) => {
            const after = moved(id, 23);

            for (const userId of ['u1', 'u2']) {
                const sent = await change(
                    state,
                    { ps: after.ps },
                    { isDM: false, userId }
                );

                expect(JSON.stringify(sent.public)).not.toMatch(CELLS);
                expect(JSON.stringify(sent.reply)).not.toMatch(CELLS);
                expect(JSON.stringify(sent.dm)).toMatch(CELLS);
                expect(sent.cached).toHaveProperty(
                    'initiativeOrder',
                    wire(get(after, undefined, 2).initiativeOrder)
                );
            }
        }
    );

    it('a shot at either is refused like one at an unknown id', async () => {
        const shoot = (targetId: string) =>
            change(
                state,
                {},
                {
                    isDM: false,
                    mutate: (ctx) =>
                        attackMutation(
                            ctx,
                            attackBodySchema.parse({
                                attackerId: 'hero',
                                attackId: 'bow',
                                targetId,
                                d20Roll: 15,
                                damageRolls: [8],
                            })
                        ),
                }
            ).then(
                () => 'done',
                (error: Error) => error.message
            );

        const unknown = await shoot('nobody');

        expect(unknown).not.toBe('done');
        expect(await shoot('orc')).toBe(unknown);
        expect(await shoot('boss')).toBe(unknown);
    });
});

describe.each([[OWNER], [CO_DM]])('a hero stored with the id %s', (owner) => {
    const bright = testMap(30, 30);

    const guest = character(ally('guest', { x: 20, y: 20 }, owner));

    it('the boss is hidden by its invisibility', () => {
        const { initiativeOrder } = get({
            map: bright,
            ps: [hero, unseen(bossOf(owner))],
        });

        expect(placeOf(initiativeOrder, 'boss')).toEqual(NOWHERE);
    });

    it('is a creature of the DM for the players, whole on their side', async () => {
        const state = { map: bright, ps: [hero, guest, bossOf(owner)] };

        const { initiativeOrder } = get(state);

        expect(initiativeOrder.map((p) => p.basicInfo.controlledBy)).toEqual([
            'u1',
            CONTROLLED_BY_DM,
            CONTROLLED_BY_DM,
        ]);
        expect(initiativeOrder[1].combatStats).toEqual(
            get(state, { isDM: true }).initiativeOrder[1].combatStats
        );

        const other = character(ally('other', { x: 3, y: 3 }, owner));

        const sent = await change(
            state,
            { ps: [...state.ps, other] },
            {
                over: {
                    pending: [
                        {
                            ...other,
                            basicInfo: { ...other.basicInfo, id: 'late' },
                        },
                    ],
                },
            }
        );

        expect(JSON.stringify([initiativeOrder, sent.public])).not.toContain(
            owner
        );
        expect(sent.dm.upserted[0].basicInfo.controlledBy).toBe(owner);
        expect(sent.public.upserted[0].basicInfo.controlledBy).toBe(
            CONTROLLED_BY_DM
        );
    });

    it('stays as it is stored for the DM, who is told the ids of the DMs', () => {
        const state = { map: bright, ps: [hero, guest] };

        const dm = get(state, { isDM: true, userId: owner });

        expect(dm.initiativeOrder[1].basicInfo.controlledBy).toBe(owner);
        expect(dm.dmUserIds).toEqual(DM_IDS);
        expect(get(state)).not.toHaveProperty('dmUserIds');
    });

    it('on the side of the party it sees for everybody, also alone', () => {
        const near = foeAt({ x: 21, y: 20 }, 'near');

        for (const [, scene] of WHERE)
            for (const party of [[guest], [dead(hero), guest]])
                expect(
                    placeOf(
                        get(
                            { ...scene, ps: [...party, near, orc] },
                            { userId: 'u1' }
                        ).initiativeOrder,
                        'near'
                    ).position
                ).toEqual({ x: 21, y: 20 });
    });

    it('the DM hears of the turn of a hero of the party, not of a boss', async () => {
        const turnOf = async (next: BattleParticipant) =>
            (
                await change(
                    { map: bright, ps: [hero, next] },
                    {},
                    { mutate: (ctx) => nextTurnMutation(ctx) }
                )
            ).events.filter((e) => e.endsWith('turn-started'));

        expect(await turnOf(mate)).toEqual(['private-user-u2 turn-started']);
        expect(await turnOf(guest)).toEqual([
            `private-user-${owner} turn-started`,
        ]);
        expect(await turnOf(bossOf(owner))).toEqual([]);
    });
});

describe('what an unseen enemy gives away', () => {
    const FIREBALL = { x: 25, y: 25 };

    const veiled = unseen(orc);

    it('a hero aims an area at it: the entry keeps the cell, as at any other', async () => {
        const aimedBy = async (actor: BattleParticipant) => {
            const sent = await change(
                { map: testMap(30, 30), ps: [hero, veiled] },
                {},
                {
                    over: {
                        events: [
                            actorEvent(1, actor, 'spell', {
                                actionDetails: { aimCell: FIREBALL },
                            }),
                        ],
                    },
                }
            );

            return sent.public.log[0].actionDetails?.aimCell;
        };

        expect(await aimedBy(hero)).toEqual(FIREBALL);
        expect(await aimedBy(veiled)).toBeUndefined();
    });

    it('in a dark maze an ally in the light of its torch is marked as lit', () => {
        const map = {
            ...mazeMap({ walls: WALL }, 30, 30),
            ambientLight: 'darkness' as const,
        };

        const far = character(ally('mate', { x: 9, y: 1 }, 'u2'));

        const bearer = unseen(torch(foeAt({ x: 10, y: 1 }, 'bearer'), 10));

        const lit = (ps: BattleParticipant[], on = map) =>
            get({ map: on, ps }).initiativeOrder.find(
                (p) => p.basicInfo.id === 'mate'
            )!.battleData.litUnseen;

        expect(lit([hero, far, bearer])).toBe(true);
        expect(lit([hero, far, unseen(foeAt({ x: 10, y: 1 }, 'b'))])).toBe(
            undefined
        );
        expect(lit([hero, far, bearer], DARK as typeof map)).toBe(undefined);
    });
});
