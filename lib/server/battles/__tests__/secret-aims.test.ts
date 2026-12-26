import type { Prisma, Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import {
    ally,
    data,
    DM_IDS,
    foeAt,
    loadedOf,
    wire,
} from './support/unseen-world';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { sensorMoveMutation } from '@/lib/server/battles/mutations/sensor-move/sensor-move-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { zoneMoveMutation } from '@/lib/server/battles/mutations/zone-move/zone-move-mutation';
import { readBattleScene } from '@/lib/server/battles/read-battle';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import {
    type BattleMutationContext,
    type MutationResult,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { StoredBattleEvent } from '@/lib/utils/battle/store';
import { eventToBattleAction } from '@/lib/utils/battle/store/event-mapping';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';

const [DM] = DM_IDS;

const AIM = { x: 5, y: 9 };

const ELSEWHERE = { x: 7, y: 11 };

const point = (zone?: Record<string, unknown>) => ({
    kind: 'template',
    shape: 'circle',
    size: 5,
    side: 'all',
    maxTargets: 20,
    exact: true,
    range: 120,
    ...(zone && { zone }),
});

const spell = (over: Record<string, unknown>) =>
    ({
        id: 's1',
        campaignId: 'c1',
        name: 'Secret',
        level: 0,
        cost: 'action',
        concentration: true,
        resolution: { kind: 'auto' },
        spellEffects: [],
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

const EYE = spell({
    executionMode: 'utility',
    targeting: point(),
    spellEffects: [
        {
            kind: 'remoteSensor',
            radiusFeet: 30,
            rounds: 2,
            at: 'aim',
            move: { feet: 30, by: 'action' },
        },
    ],
});

const GLYPH = spell({
    targeting: point({
        rounds: 2,
        side: 'all',
        hidden: true,
        move: { feet: 30, by: 'free' },
        onEnter: { effects: [{ kind: 'note', text: 'Boom' }] },
    }),
});

const FIREBALL = spell({
    concentration: false,
    targeting: point(),
    dice: 1,
    dieSides: 6,
    spellEffects: [
        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
    ],
});

const caster = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    spellcasting: { ...p.spellcasting, spellSlots: {}, knownSpells: ['s1'] },
});

const PS = [
    caster(ally('mira', { x: 1, y: 8 }, 'u1')),
    ally('tom', { x: 1, y: 6 }, 'u2'),
    caster(ally('guide', { x: 2, y: 9 }, DM)),
    caster(foeAt({ x: 3, y: 8 }, 'lich')),
];

type Mutate = (
    ctx: BattleMutationContext
) => MutationResult | Promise<MutationResult>;

/** A battle whose requests follow one another; `sent` is what the last one told everybody */
function battleOf() {
    const loaded = loadedOf({ map: testMap(20, 20), ps: PS }, true);

    const rules = {
        ...loaded.meta.rules,
        concentration: { enabled: true, dcCap: null },
    };

    const store = memoryPipeline({
        ...loaded,
        meta: { ...loaded.meta, rules },
    });

    const { deps, published, events } = store;

    const as = (userId: string) => {
        const isDM = userId === DM;

        return {
            ...deps,
            getUserId: async () => userId,
            loadBattle: async () => ({ ...store.state, isDM, isMember: true }),
            recheckAccess: async () => ({ isMember: true, isDM }),
            loadRecentEvents: async () =>
                events.map((e) =>
                    eventToBattleAction(wire<StoredBattleEvent>(e), 'b1')
                ),
        };
    };

    const send = async (mutate: Mutate, userId = DM) => {
        published.length = 0;

        const { delta } = await runGuardedBattleOperationCore(
            userId,
            {},
            undefined,
            { params: { id: 'c1', battleId: 'b1' }, access: 'member', mutate },
            as(userId)
        );

        const [frame, dm = frame] = published.map(
            (m) => wire(m.payload) as ClientBattleDelta
        );

        return { frame, dm, reply: wire(delta) as ClientBattleDelta };
    };

    const read = async (userId: string): Promise<BattleScene> =>
        (
            await readBattleScene({ id: 'c1', battleId: 'b1' }, as(userId))
        ).json();

    return { send, read, map: () => store.state.meta.map };
}

type Battle = ReturnType<typeof battleOf>;

const castOf =
    (row: Spell, casterId: string): Mutate =>
    (ctx) =>
        createSpellMutation({
            loadSpell: async () => row,
            loadPool: async () => ({
                units: [],
                races: [] as unknown as Prisma.RaceGetPayload<object>[],
            }),
        })(ctx, {
            casterId,
            spellId: 's1',
            targetIds: [],
            diceRolls: row === FIREBALL ? [3] : [],
            targetCell: AIM,
        } as never);

const laidOn = ({ map }: Battle) => [
    ...Object.keys(map()?.sensors ?? {}),
    ...Object.keys(map()?.spellZones ?? {}),
];

const patched =
    (patch: (ps: BattleParticipant[]) => BattleParticipant[]): Mutate =>
    (ctx) => ({
        participants: patch(ctx.participants),
        pending: [],
        events: [],
    });

const LATER: [string, (b: Battle, casterId: string) => Promise<unknown>][] = [
    ['stands where it was cast', async () => undefined],
    [
        'has moved',
        (b) =>
            b.send((ctx) => {
                const [id] = laidOn(b);

                return ctx.meta.map?.sensors
                    ? sensorMoveMutation(ctx, {
                          sensorId: id,
                          to: ELSEWHERE,
                          free: true,
                      })
                    : zoneMoveMutation(ctx, {
                          zoneId: id,
                          to: ELSEWHERE,
                          free: true,
                      });
            }),
    ],
    [
        'has ended with the concentration',
        async (b, casterId) => {
            await b.send(
                patched((ps) =>
                    ps.map((p) =>
                        p.basicInfo.id === casterId
                            ? data(p, { activeEffects: [] })
                            : p
                    )
                )
            );
            expect(laidOn(b)).toEqual([]);
        },
    ],
    [
        'has run out',
        async (b) => {
            for (let i = 0; i < 12 && laidOn(b).length > 0; i++)
                await b.send((ctx) => nextTurnMutation(ctx));

            expect(laidOn(b)).toEqual([]);
        },
    ],
];

const aimIn = (log: BattleAction[] | undefined) =>
    log?.find((e) => e.actionType === 'spell')?.actionDetails.aimCell;

const CASES = (
    [
        ['an eye', EYE, 'guide', []],
        ['an eye', EYE, 'lich', []],
        ['an eye', EYE, 'mira', ['u1', 'u2']],
        ['a glyph', GLYPH, 'guide', []],
        ['a glyph', GLYPH, 'lich', []],
        ['a glyph', GLYPH, 'mira', ['u1']],
    ] as [string, Spell, string, string[]][]
).flatMap(([name, row, casterId, knowing]) =>
    LATER.map(
        ([when, happen]) =>
            [name, casterId, when, { row, knowing, happen }] as const
    )
);

describe('the place of a cast that lays a secret', () => {
    it.each(CASES)(
        'GET: %s of %s that %s',
        async (_, casterId, _when, { row, knowing, happen }) => {
            const battle = battleOf();

            await battle.send(castOf(row, casterId));
            expect(laidOn(battle)).toHaveLength(1);

            await happen(battle, casterId);

            for (const player of ['u1', 'u2']) {
                const { battleLog } = await battle.read(player);

                const isTold = knowing.includes(player);

                expect(aimIn(battleLog)).toEqual(isTold ? AIM : undefined);
                expect(JSON.stringify(battleLog).includes('secretAim')).toBe(
                    isTold
                );
            }

            expect(aimIn((await battle.read(DM)).battleLog)).toEqual(AIM);
        }
    );

    it.each([
        ['an eye', EYE, 'u1', AIM],
        ['a glyph', GLYPH, 'u1', undefined],
    ] as const)(
        "the frame and the own answer of a player's hero with %s",
        async (_, row, userId, told) => {
            const { frame, dm, reply } = await battleOf().send(
                castOf(row, 'mira'),
                userId
            );

            expect(aimIn(frame.log)).toEqual(told);
            expect(aimIn(reply.log)).toEqual(AIM);
            expect(aimIn(dm.log)).toEqual(AIM);
        }
    );

    it.each([
        ['an eye', EYE],
        ['a glyph', GLYPH],
    ])("the frame of the DM's hero with %s", async (_, row) => {
        const { frame, dm, reply } = await battleOf().send(
            castOf(row, 'guide')
        );

        expect(aimIn(frame.log)).toBeUndefined();
        expect(aimIn(dm.log)).toEqual(AIM);
        expect(aimIn(reply.log)).toEqual(AIM);
    });

    it("a fireball of the DM's hero keeps its place, in the frame and later", async () => {
        const battle = battleOf();

        const { frame } = await battle.send(castOf(FIREBALL, 'guide'));

        expect(aimIn(frame.log)).toEqual(AIM);
        expect(aimIn((await battle.read('u1')).battleLog)).toEqual(AIM);
    });

    it('a hero of a player whom the DM takes over leaves the known place known', async () => {
        const battle = battleOf();

        const controlled = (controlledBy: string) =>
            patched((ps) =>
                ps.map((p) =>
                    p.basicInfo.id === 'mira'
                        ? { ...p, basicInfo: { ...p.basicInfo, controlledBy } }
                        : p
                )
            );

        await battle.send(castOf(EYE, 'mira'), 'u1');
        await battle.send(controlled(DM));

        expect(aimIn((await battle.read('u2')).battleLog)).toEqual(AIM);
    });
});
