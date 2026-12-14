import { describe, expect, it } from 'vitest';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    buildPusherMessages,
    redactDeltaForPlayers,
    toBattleResponse,
} from '@/lib/utils/battle/pipeline/battle-response';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ClientBattleDelta } from '@/types/api';
import type { BattlePlan } from '@/types/battle-plan';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 3,
    eventSeq: 4,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const WFRP_RULES = { ...DEFAULT_RULES, system: { key: 'wfrp' as const } };

const meta = {
    name: 'Бій',
    description: null,
    setup: [{ id: 'u1', type: 'unit' as const, side: ParticipantSide.ENEMY }],
    friendlyFire: true,
    rules: DEFAULT_RULES,
    critChoiceByDm: false,
    map: null,
    createdAt: new Date(),
};

const hero = createMockParticipant({
    basicInfo: {
        ...createMockParticipant().basicInfo,
        id: 'hero',
        controlledBy: 'u-player',
    },
});

const goblin = createMockParticipant({
    basicInfo: {
        ...createMockParticipant().basicInfo,
        id: 'gob',
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
});

describe('toBattleResponse', () => {
    it('payload для інших клієнтів не містить isDM/userRole', () => {
        const b = toBattleResponse({ meta }, scene, [hero], [], {
            mode: 'append',
            entries: [],
        });

        expect(b).not.toHaveProperty('isDM');
        expect(b).not.toHaveProperty('userRole');
        expect(b.battleLogMode).toBe('append');
        expect(b.campaign).toEqual({ id: 'c1', friendlyFire: true });
    });

    it('містить правила бою', () => {
        expect(
            toBattleResponse({ meta }, scene, [hero], [], {
                mode: 'full',
                entries: [],
            }).rules
        ).toEqual(meta.rules);
    });

    it('гравцю не віддає таблиці правил, ДМ — віддає', () => {
        const tables = { critHead: [{ max: 100, text: 'x', effects: [] }] };

        const withTables = {
            meta: { ...meta, rules: { ...DEFAULT_RULES, tables } },
        };

        const entries = { mode: 'full' as const, entries: [] };

        expect(
            toBattleResponse(withTables, scene, [hero], [], entries, {
                isDM: false,
            }).rules.tables
        ).toEqual({});
        expect(
            toBattleResponse(withTables, scene, [hero], [], entries, {
                isDM: true,
            }).rules.tables
        ).toEqual(tables);
    });

    it('для того, хто діяв, — з isDM/userRole; лобі видно лише в prepared', () => {
        const active = toBattleResponse(
            { meta },
            scene,
            [hero],
            [],
            { mode: 'full', entries: [] },
            { isDM: true }
        );

        expect(active).toMatchObject({
            isDM: true,
            userRole: 'dm',
            participants: [],
        });
        expect(active.battleLogMode).toBeUndefined();

        const prepared = toBattleResponse(
            { meta },
            { ...scene, status: 'prepared' },
            [],
            [],
            { mode: 'full', entries: [] },
            { isDM: false }
        );

        expect(prepared.participants).toEqual(meta.setup);
        expect(prepared.userRole).toBe('player');
    });

    it('стан музики з meta йде у сцену; без нього — null', () => {
        const audio = {
            trackId: 't1',
            track: null,
            playing: true,
            offsetSec: 0,
            startedAt: 1,
            seq: 2,
        };

        expect(
            toBattleResponse({ meta: { ...meta, audio } }, scene, [], [], {
                mode: 'full',
                entries: [],
            }).audio
        ).toEqual(audio);
        expect(
            toBattleResponse({ meta }, scene, [], [], {
                mode: 'full',
                entries: [],
            }).audio
        ).toBeNull();
    });
});

describe('buildPusherMessages', () => {
    const payload = {
        battleId: 'b1',
        version: 4,
        scene: {
            status: 'active' as const,
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
        },
        upserted: [],
        removed: [],
        log: [],
    };

    it('зміна ходу на гравця — battle-delta + turn-started у його канал', () => {
        const messages = buildPusherMessages({
            before: { ...scene, turnIndex: 1 },
            after: scene,
            rules: WFRP_RULES,
            participants: [hero, goblin],
            delta: payload,
        });

        expect(messages.map((m) => m.event)).toEqual([
            'battle-delta',
            'turn-started',
        ]);
        expect(messages[1]).toMatchObject({
            channel: 'private-user-u-player',
            payload: { battleId: 'b1', participantId: 'hero' },
        });
    });

    it('хід переходить до DM-учасника — без turn-started', () => {
        expect(
            buildPusherMessages({
                before: scene,
                after: { ...scene, turnIndex: 1 },
                rules: WFRP_RULES,
                participants: [hero, goblin],
                delta: payload,
            }).map((m) => m.event)
        ).toEqual(['battle-delta']);
    });

    it('старт і завершення — лише battle-delta, без окремих подій', () => {
        expect(
            buildPusherMessages({
                before: { ...scene, status: 'prepared' },
                after: scene,
                rules: WFRP_RULES,
                participants: [hero],
                delta: payload,
            }).map((m) => m.event)
        ).toEqual(['battle-delta', 'turn-started']);
        expect(
            buildPusherMessages({
                before: scene,
                after: { ...scene, status: 'completed' },
                rules: WFRP_RULES,
                participants: [hero],
                delta: payload,
            }).map((m) => m.event)
        ).toEqual(['battle-delta']);
    });

    it('бій очікує рішення ДМ про резерв — без turn-started', () => {
        const imp = createMockParticipant({
            basicInfo: {
                ...createMockParticipant().basicInfo,
                id: 'imp',
                side: ParticipantSide.ENEMY,
            },
            battleData: {
                ...createMockParticipant().battleData,
                reserved: true,
            },
        });

        const deadGob = {
            ...goblin,
            basicInfo: { ...goblin.basicInfo, side: ParticipantSide.ENEMY },
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };

        const messages = buildPusherMessages({
            before: { ...scene, turnIndex: 1 },
            after: scene,
            rules: WFRP_RULES,
            participants: [hero, deadGob],
            pending: [imp],
            delta: payload,
        });

        expect(messages.map((m) => m.event)).toEqual(['battle-delta']);
    });

    it('ДМ вирішив очікування розкриттям — гравець поточного слота отримує turn-started без зсуву ходу', () => {
        const messages = buildPusherMessages({
            before: scene,
            after: scene,
            rules: WFRP_RULES,
            participants: [hero, goblin],
            wasAwaiting: true,
            delta: payload,
        });

        expect(messages.map((m) => m.event)).toEqual([
            'battle-delta',
            'turn-started',
        ]);
        expect(messages[1]).toMatchObject({ channel: 'private-user-u-player' });
    });

    it('велика дельта — refetch', () => {
        const big = {
            ...payload,
            upserted: Array.from({ length: 60 }, () => hero),
        };

        expect(
            buildPusherMessages({
                before: scene,
                after: scene,
                rules: WFRP_RULES,
                participants: [hero],
                delta: big,
            })[0].payload
        ).toEqual({ battleId: 'b1', version: 4, refetch: true });
    });

    describe('редакція журналу', () => {
        const applied = {
            message: 'battleWfrp.log.applied',
            params: { target: 'x', condition: 'c', level: 3, source: 's' },
        };

        const action = (log: unknown[]) =>
            ({
                id: 'b1-5',
                targets: [{ participantId: 'gob', participantName: 'x' }],
                actionDetails: {},
                log,
            }) as never;

        const args = {
            before: scene,
            after: scene,
            rules: WFRP_RULES,
            participants: [hero, goblin],
        };

        it('без змін — одне публічне повідомлення без redacted', () => {
            const messages = buildPusherMessages({
                ...args,
                delta: { ...payload, log: [action(['рядок'])] },
            });

            expect(messages.map((m) => m.channel)).toEqual([
                'private-battle-b1',
            ]);
            expect(messages[0].payload).not.toHaveProperty('redacted');
        });

        it('патч ворога без прихованих полів — без redacted і без dm-дубля', () => {
            const messages = buildPusherMessages({
                ...args,
                delta: {
                    ...payload,
                    log: [],
                    upserted: [],
                    patched: [{ id: 'gob', combatStats: { speed: 5 } }],
                },
            });

            expect(messages.map((m) => m.channel)).toEqual([
                'private-battle-b1',
            ]);
            expect(messages[0].payload).not.toHaveProperty('redacted');
        });

        it('патч ворога з HP — redacted і dm-повідомлення', () => {
            const messages = buildPusherMessages({
                ...args,
                delta: {
                    ...payload,
                    log: [],
                    upserted: [],
                    patched: [{ id: 'gob', combatStats: { currentHp: 3 } }],
                },
            });

            expect(messages).toHaveLength(2);
            expect(messages[0].payload).toHaveProperty('redacted', true);
        });

        it('зі змінами — публічне redacted з appliedHidden і повне dm-повідомлення', () => {
            const full = { ...payload, log: [action([applied])] };

            const messages = buildPusherMessages({ ...args, delta: full });

            expect(messages.map((m) => m.channel)).toEqual([
                'private-battle-b1',
                'private-battle-dm-b1',
            ]);
            expect(messages[0].payload).toMatchObject({
                redacted: true,
                log: [{ log: [{ message: 'battleWfrp.log.appliedHidden' }] }],
            });
            expect(messages[1].payload).toEqual(full);
        });

        it('переповнення — публічний refetch позначений redacted (ДМ не рефетчить двічі), dm-сигнал без позначки', () => {
            const big = {
                ...payload,
                log: [action([applied])],
                upserted: Array.from({ length: 60 }, (_, i) =>
                    createMockParticipant({
                        basicInfo: { ...hero.basicInfo, id: `h${i}` },
                    })
                ),
            };

            const [pub, dm] = buildPusherMessages({ ...args, delta: big });

            expect(pub.payload).toEqual({
                battleId: 'b1',
                version: 4,
                refetch: true,
                redacted: true,
            });
            expect(dm.payload).toEqual({
                battleId: 'b1',
                version: 4,
                refetch: true,
            });
        });

        it('turn-started лишається після battle-delta каналів', () => {
            const messages = buildPusherMessages({
                before: { ...scene, turnIndex: 1 },
                after: scene,
                rules: WFRP_RULES,
                participants: [hero, goblin],
                delta: { ...payload, log: [action([applied])] },
            });

            expect(messages.map((m) => m.event)).toEqual([
                'battle-delta',
                'battle-delta',
                'turn-started',
            ]);
        });
    });
});

describe('приховані miscast-стани ворога', () => {
    const hiddenEffect = {
        id: 'ef',
        name: 'wfrp:cond:fatigued',
        type: 'condition' as const,
        duration: 3,
        appliedAt: { round: 1, timestamp: new Date() },
        effects: [],
        concealed: true as const,
    };

    const cursed = {
        ...goblin,
        battleData: { ...goblin.battleData, activeEffects: [hiddenEffect] },
    };

    const delta = {
        battleId: 'b1',
        version: 4,
        scene: {
            status: 'active' as const,
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
        },
        upserted: [cursed],
        patched: [{ id: 'gob', battleData: { activeEffects: [hiddenEffect] } }],
        removed: [],
        log: [],
    };

    it('GET/SSR: гравець не бачить стан, ДМ бачить', () => {
        const row = (isDM: boolean) =>
            toBattleResponse(
                { meta },
                scene,
                [hero, cursed],
                [],
                { mode: 'full', entries: [] },
                { isDM }
            ).initiativeOrder[1];

        expect(row(false).battleData.activeEffects).toEqual([]);
        expect(row(true).battleData.activeEffects).toEqual([hiddenEffect]);
    });

    it('Pusher: публічна дельта без стану (upserted і patched), dm-канал повний', () => {
        const [pub, dm] = buildPusherMessages({
            before: scene,
            after: scene,
            rules: WFRP_RULES,
            participants: [hero, cursed],
            delta,
        });

        const shown = pub.payload as typeof delta & { redacted?: true };

        expect(shown.redacted).toBe(true);
        expect(shown.upserted[0].battleData.activeEffects).toEqual([]);
        expect(shown.patched[0].battleData.activeEffects).toEqual([]);
        expect(dm.channel).toContain('dm');
        expect(
            (dm.payload as typeof delta).upserted[0].battleData.activeEffects
        ).toEqual([hiddenEffect]);
    });
});

describe('P7: деталі дії у Pusher-каналах', () => {
    const attack = {
        roll: 30,
        target: 45,
        sl: 1,
        netSl: 2,
        location: 'arm',
        doubles: false,
        defender: { kind: 'parry', roll: 52, sl: -1, target: 40 },
    };

    const cast = {
        roll: 44,
        target: 40,
        sl: -1,
        cn: 3,
        channelled: 0,
        armourSl: 0,
        doubles: true,
        outcome: 'failure',
        overcastSteps: 0,
        miscast: 'minor',
    };

    const visibleFoe = {
        ...goblin,
        basicInfo: {
            ...goblin.basicInfo,
            id: 'foe',
            side: ParticipantSide.ENEMY,
        },
    };

    const entry = (actorId: string, data: object) =>
        ({
            actionIndex: 1,
            actionType: 'attack',
            actorId,
            targets: [{ participantId: 'hero', participantName: 'x' }],
            actionDetails: { system: { key: 'wfrp', data } },
            log: [],
        }) as never;

    const delta = (log: never[]) => ({
        battleId: 'b1',
        version: 4,
        scene: {
            status: 'active' as const,
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
        },
        upserted: [],
        removed: [],
        log,
    });

    it('публічний канал без захисника й miscast, dm-канал повний', () => {
        const [pub, dm] = buildPusherMessages({
            before: scene,
            after: scene,
            rules: WFRP_RULES,
            participants: [hero, visibleFoe],
            delta: delta([entry('foe', { attack, cast })]),
        });

        const publicJson = JSON.stringify(pub.payload);

        expect(publicJson).not.toContain('defender');
        expect(publicJson).not.toContain('minor');
        expect(JSON.stringify(dm.payload)).toContain('defender');
        expect(JSON.stringify(dm.payload)).toContain('minor');
    });
});

describe('резерв для гравця', () => {
    const reserved = {
        ...goblin,
        battleData: { ...goblin.battleData, reserved: true },
    };

    const summon = createMockParticipant({
        basicInfo: {
            ...goblin.basicInfo,
            id: 'summon',
            side: ParticipantSide.ALLY,
        },
    });

    const log = { mode: 'append' as const, entries: [] };

    it('гравець: резервний ворог — заглушка, приклик повний', () => {
        const b = toBattleResponse(
            { meta },
            scene,
            [hero],
            [reserved, summon],
            log,
            {
                isDM: false,
            }
        );

        expect(b.pendingSummons?.[0]).toEqual({
            basicInfo: { id: 'gob', side: ParticipantSide.ENEMY },
            battleData: { reserved: true },
        });
        expect(b.pendingSummons?.[1]).toEqual(summon);
    });

    it('DM отримує повний резерв', () => {
        const b = toBattleResponse({ meta }, scene, [hero], [reserved], log, {
            isDM: true,
        });

        expect(b.pendingSummons).toEqual([reserved]);
    });

    it('PREPARED: сетап для гравця без резерву', () => {
        const prepared = { ...scene, status: 'prepared' as const };

        const setupMeta = {
            ...meta,
            setup: [
                {
                    id: 'u1',
                    type: 'unit' as const,
                    side: ParticipantSide.ENEMY,
                    quantity: 3,
                    reserved: 1,
                },
                {
                    id: 'u2',
                    type: 'unit' as const,
                    side: ParticipantSide.ENEMY,
                    quantity: 1,
                    reserved: 1,
                },
            ],
        };

        const player = toBattleResponse(
            { meta: setupMeta },
            prepared,
            [],
            [],
            log,
            { isDM: false }
        );

        expect(player.participants).toEqual([
            {
                id: 'u1',
                type: 'unit',
                side: ParticipantSide.ENEMY,
                quantity: 2,
            },
        ]);

        const dm = toBattleResponse(
            { meta: setupMeta },
            prepared,
            [],
            [],
            log,
            {
                isDM: true,
            }
        );

        expect(dm.participants).toEqual(setupMeta.setup);
    });

    const baseDelta = {
        battleId: 'b1',
        version: 4,
        upserted: [],
        log: [],
    } as unknown as ClientBattleDelta;

    it('redactDeltaForPlayers: pending із резервом -> заглушки, changed', () => {
        const out = redactDeltaForPlayers(
            { ...baseDelta, pending: [reserved] },
            [hero],
            DEFAULT_RULES
        );

        expect(out.changed).toBe(true);
        expect(out.delta.pending?.[0]).toEqual({
            basicInfo: { id: 'gob', side: ParticipantSide.ENEMY },
            battleData: { reserved: true },
        });
    });

    it('redactDeltaForPlayers: без резерву той самий об єкт', () => {
        const delta = { ...baseDelta, pending: [summon] };

        const out = redactDeltaForPlayers(delta, [hero], DEFAULT_RULES);

        expect(out.changed).toBe(false);
        expect(out.delta).toBe(delta);
    });

    it('redactDeltaForPlayers: delta.setup без резерву, changed', () => {
        const out = redactDeltaForPlayers(
            {
                ...baseDelta,
                setup: [
                    {
                        id: 'u',
                        type: 'unit',
                        side: ParticipantSide.ENEMY,
                        quantity: 3,
                        reserved: 1,
                    },
                ],
            } as ClientBattleDelta,
            [hero],
            DEFAULT_RULES
        );

        expect(out.changed).toBe(true);
        expect(out.delta.setup).toEqual([
            { id: 'u', type: 'unit', side: ParticipantSide.ENEMY, quantity: 2 },
        ]);
    });

    it('buildPusherMessages: публічний канал із заглушкою, dm-канал із повним учасником', () => {
        const delta = {
            ...baseDelta,
            pending: [reserved],
        } as ClientBattleDelta;

        const messages = buildPusherMessages({
            before: scene,
            after: scene,
            rules: DEFAULT_RULES,
            participants: [hero],
            delta,
        });

        const pub = messages[0].payload as ClientBattleDelta;

        const dm = messages[1].payload as ClientBattleDelta;

        expect(messages.map((m) => m.channel)).toEqual([
            'private-battle-b1',
            'private-battle-dm-b1',
        ]);
        expect(pub.pending?.[0]).toEqual({
            basicInfo: { id: 'gob', side: ParticipantSide.ENEMY },
            battleData: { reserved: true },
        });
        expect(dm.pending?.[0]).toBe(reserved);
    });
});

describe('редакція учасників за глядачем', () => {
    const wounded = createMockParticipant({
        basicInfo: { ...goblin.basicInfo, id: 'wounded' },
        combatStats: {
            ...goblin.combatStats,
            maxHp: 40,
            currentHp: 25,
            tempHp: 5,
            armorClass: 17,
        },
    });

    const log = { mode: 'append' as const, entries: [] };

    const scene2 = (view: { isDM: boolean; userId?: string }) =>
        toBattleResponse({ meta }, scene, [hero, wounded], [], log, view);

    it('GET/SSR: гравець бачить для ворога лише грубий стан', () => {
        const foe = scene2({ isDM: false, userId: 'u-player' })
            .initiativeOrder[1];

        expect(foe.combatStats).toMatchObject({
            maxHp: 100,
            currentHp: 75,
            tempHp: 0,
            armorClass: 0,
        });
    });

    it('GET/SSR: власний герой і ДМ бачать повні дані', () => {
        const player = scene2({ isDM: false, userId: 'u-player' });

        expect(player.initiativeOrder[0]).toBe(hero);
        expect(scene2({ isDM: true }).initiativeOrder[1]).toBe(wounded);
    });

    it('мутація й Pusher: upserted/patched ворога без точних HP/AC', () => {
        const delta = {
            battleId: 'b1',
            version: 4,
            upserted: [wounded],
            patched: [
                {
                    id: 'wounded',
                    combatStats: { currentHp: 5, armorClass: 20, tempHp: 3 },
                },
            ],
            log: [],
        } as unknown as ClientBattleDelta;

        const out = redactDeltaForPlayers(
            delta,
            [hero, wounded],
            DEFAULT_RULES
        );

        expect(out.changed).toBe(true);
        expect(out.delta.upserted[0].combatStats.maxHp).toBe(100);
        expect(out.delta.patched?.[0].combatStats).toEqual({
            currentHp: 10,
            maxHp: 100,
        });

        const msgs = buildPusherMessages({
            before: scene,
            after: scene,
            participants: [hero, wounded],
            rules: DEFAULT_RULES,
            delta,
        });

        expect(JSON.stringify(msgs[0].payload)).not.toContain(
            '"armorClass":17'
        );
        expect(JSON.stringify(msgs[1].payload)).toContain('"armorClass":17');
    });
});

describe('server-side fog', () => {
    const at = (p: ReturnType<typeof createMockParticipant>, x: number) => ({
        ...p,
        battleData: {
            ...p.battleData,
            position: { x, y: 2 },
            facing: 'n' as const,
        },
    });

    const fogMeta = {
        ...meta,
        map: { cols: 20, rows: 5, background: null, opacity: 1 },
        mapState: {
            removedEdges: [],
            doors: {},
            fog: { mode: 'vision' as const, revealed: [], visionRadius: 3 },
        },
    };

    const near = at(goblin, 3);

    const far = {
        ...at(goblin, 15),
        basicInfo: { ...goblin.basicInfo, id: 'far' },
    };

    const mine = at(hero, 1);

    const log = { mode: 'full' as const, entries: [] };

    it('GET: a fogged enemy loses its position, visible ones keep it', () => {
        const b = toBattleResponse(
            { meta: fogMeta },
            scene,
            [mine, near, far],
            [],
            log,
            { userId: 'u-player' }
        );

        const byId = Object.fromEntries(
            b.initiativeOrder.map((p) => [p.basicInfo.id, p])
        );

        expect(byId.far.battleData.position).toBeUndefined();
        expect(byId.far.battleData.facing).toBeUndefined();
        expect(byId.gob.battleData.position).toEqual({ x: 3, y: 2 });
        expect(byId.hero.battleData.position).toEqual({ x: 1, y: 2 });
        expect(b.initiativeOrder).toHaveLength(3);
    });

    it('GET and Pusher delta agree: an enemy seen by a teammate keeps its position for both', () => {
        const mate = {
            ...at(hero, 15),
            basicInfo: {
                ...hero.basicInfo,
                id: 'mate',
                controlledBy: 'u-mate',
            },
        };

        const all = [mine, mate, far];

        const b = toBattleResponse({ meta: fogMeta }, scene, all, [], log, {
            userId: 'u-player',
        });

        expect(b.initiativeOrder[2].battleData.position).toEqual({
            x: 15,
            y: 2,
        });

        const c = { map: fogMeta.map, fog: fogMeta.mapState.fog };

        const out = redactDeltaForPlayers(
            delta({ upserted: [far] }),
            all,
            DEFAULT_RULES,
            {
                userId: 'u-player',
                isDM: false,
                readOnly: true,
                canSeeEnemyHp: false,
            },
            { before: c, after: c, beforeParticipants: all }
        );

        expect(out.delta.upserted[0].battleData.position).toEqual({
            x: 15,
            y: 2,
        });
    });

    it('GET: a downed hero keeps its position for the owner', () => {
        const down = {
            ...mine,
            combatStats: { ...mine.combatStats, status: CombatStatus.DEAD },
        };

        const b = toBattleResponse(
            { meta: fogMeta },
            scene,
            [down, far],
            [],
            log,
            {
                userId: 'u-player',
            }
        );

        expect(b.initiativeOrder[0].battleData.position).toEqual({
            x: 1,
            y: 2,
        });
    });

    it('GET: the DM keeps every position', () => {
        const b = toBattleResponse(
            { meta: fogMeta },
            scene,
            [mine, far],
            [],
            log,
            { isDM: true }
        );

        expect(b.initiativeOrder[1].battleData.position).toEqual({
            x: 15,
            y: 2,
        });
    });

    const ctx = { map: fogMeta.map, fog: fogMeta.mapState.fog };

    const fog = (beforeParticipants: (typeof mine)[]) => ({
        before: ctx,
        after: ctx,
        beforeParticipants,
    });

    const delta = (over: Partial<ClientBattleDelta>) =>
        ({
            battleId: 'b1',
            version: 4,
            upserted: [],
            log: [],
            removed: [],
            ...over,
        }) as unknown as ClientBattleDelta;

    it('delta: a hidden enemy upsert and patch lose the position, marked changed', () => {
        const all = [mine, near, far];

        const out = redactDeltaForPlayers(
            delta({
                upserted: [far],
                patched: [
                    {
                        id: 'far',
                        battleData: { position: { x: 14, y: 2 }, dying: true },
                    },
                ],
            }),
            all,
            DEFAULT_RULES,
            {
                userId: 'u-player',
                isDM: false,
                readOnly: true,
                canSeeEnemyHp: false,
            },
            fog(all)
        );

        expect(out.changed).toBe(true);
        expect(out.delta.upserted[0].battleData.position).toBeUndefined();
        expect(out.delta.patched?.[0].battleData).toEqual({ dying: true });
    });

    it('delta: an enemy that steps out of sight is upserted without position', () => {
        const before = [
            mine,
            { ...far, ...at(goblin, 4), basicInfo: far.basicInfo },
        ];

        const after = [mine, far];

        const out = redactDeltaForPlayers(
            delta({}),
            after,
            DEFAULT_RULES,
            {
                userId: 'u-player',
                isDM: false,
                readOnly: true,
                canSeeEnemyHp: false,
            },
            fog(before)
        );

        expect(out.delta.upserted.map((p) => p.basicInfo.id)).toEqual(['far']);
        expect(out.delta.upserted[0].battleData.position).toBeUndefined();
    });

    it('delta: an enemy that comes into sight is upserted with position', () => {
        const before = [mine, far];

        const after = [mine, { ...at(goblin, 4), basicInfo: far.basicInfo }];

        const out = redactDeltaForPlayers(
            delta({}),
            after,
            DEFAULT_RULES,
            {
                userId: 'u-player',
                isDM: false,
                readOnly: true,
                canSeeEnemyHp: false,
            },
            fog(before)
        );

        expect(out.delta.upserted[0].battleData.position).toEqual({
            x: 4,
            y: 2,
        });
    });

    it('public pusher delta hides what no player sees; DM twin stays full', () => {
        const all = [mine, near, far];

        const msgs = buildPusherMessages({
            before: scene,
            after: { ...scene, version: 4 },
            participants: all,
            rules: DEFAULT_RULES,
            delta: delta({ upserted: [far] }),
            fog: fog(all),
        });

        const pub = msgs[0].payload as ClientBattleDelta;

        const dm = msgs[1].payload as ClientBattleDelta;

        expect(pub.upserted[0].battleData.position).toBeUndefined();
        expect(dm.upserted[0].battleData.position).toEqual({ x: 15, y: 2 });
    });

    it('fog off: delta untouched', () => {
        const all = [mine, far];

        const d = delta({ upserted: [far] });

        const off = { map: fogMeta.map };

        const out = redactDeltaForPlayers(
            d,
            all,
            DEFAULT_RULES,
            {
                userId: 'u-player',
                isDM: false,
                readOnly: true,
                canSeeEnemyHp: false,
            },
            { before: off, after: off, beforeParticipants: all }
        );

        expect(out.delta.upserted[0].battleData.position).toEqual({
            x: 15,
            y: 2,
        });
    });
});

describe('counter window projection', () => {
    const counter = {
        kind: 'counter',
        windowId: 'w1',
        actorId: 'hero',
        spell: { name: 'Fireball', level: 3 },
        deadline: '2026-01-01T00:00:10.000Z',
        offers: [
            { reactorId: 'gob', spellId: 'cs', slotLevels: [3], dm: true },
        ],
    };

    const pausedScene = {
        ...scene,
        pendingChoice: { shown: counter, hidden: { seed: 1 } },
    };

    it('GET: a player sees no DM offer and no spell, the DM sees everything', () => {
        const log = { mode: 'full' as const, entries: [] };

        const player = toBattleResponse(
            { meta },
            pausedScene,
            [hero],
            [],
            log,
            {
                isDM: false,
            }
        );

        const dm = toBattleResponse({ meta }, pausedScene, [hero], [], log, {
            isDM: true,
        });

        expect(player.pendingChoice).toMatchObject({
            offers: [],
            dmDeciding: true,
        });
        expect(player.pendingChoice).not.toHaveProperty('spell');
        expect(dm.pendingChoice).toEqual(counter);
    });

    it('delta: the player projection is redacted and flagged changed, the DM one is not', () => {
        const delta = {
            battleId: 'b1',
            version: 4,
            scene: { pendingChoice: counter },
            upserted: [],
            log: [],
        } as unknown as ClientBattleDelta;

        const player = redactDeltaForPlayers(delta, [hero], DEFAULT_RULES);

        expect(player.changed).toBe(true);
        expect(player.delta.scene.pendingChoice).toMatchObject({
            offers: [],
            dmDeciding: true,
        });

        const dm = redactDeltaForPlayers(delta, [hero], DEFAULT_RULES, {
            userId: null,
            isDM: true,
            readOnly: false,
            canSeeEnemyHp: true,
        });

        expect(dm.delta.scene.pendingChoice).toEqual(counter);
    });
});

describe('battle plan visibility', () => {
    const plan: BattlePlan = {
        triggers: [],
        state: {
            fired: {},
            pending: [
                { id: 'p1', triggerId: 't1', firedAt: { round: 1, seq: 1 } },
            ],
        },
    };

    const planMeta = { ...meta, plan };

    const emptyLog = { mode: 'full' as const, entries: [] };

    it('the DM response carries the plan, the player one does not', () => {
        const dm = toBattleResponse(
            { meta: planMeta },
            scene,
            [hero],
            [],
            emptyLog,
            {
                isDM: true,
            }
        );

        const player = toBattleResponse(
            { meta: planMeta },
            scene,
            [hero],
            [],
            emptyLog,
            { isDM: false, userId: 'u-player' }
        );

        expect(dm.plan).toBe(plan);
        expect(player).not.toHaveProperty('plan');
    });

    it('planHold goes to everyone while an item is pending', () => {
        const player = toBattleResponse(
            { meta: planMeta },
            scene,
            [hero],
            [],
            emptyLog,
            { isDM: false, userId: 'u-player' }
        );

        expect(player.planHold).toBe(true);
        expect(
            toBattleResponse({ meta }, scene, [hero], [], emptyLog, {
                isDM: false,
            })
        ).not.toHaveProperty('planHold');
    });

    const delta: ClientBattleDelta = {
        battleId: 'b1',
        version: 4,
        scene: {
            status: 'active',
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
            planHold: true,
        },
        upserted: [],
        removed: [],
        log: [],
        plan,
    };

    it('the public delta drops the plan, keeps planHold and sends a DM twin', () => {
        const out = redactDeltaForPlayers(delta, [hero], DEFAULT_RULES);

        expect(out.changed).toBe(true);
        expect(out.delta).not.toHaveProperty('plan');
        expect(out.delta.scene.planHold).toBe(true);

        const messages = buildPusherMessages({
            before: scene,
            after: { ...scene, version: 4 },
            participants: [hero],
            rules: DEFAULT_RULES,
            delta,
        });

        const byChannel = Object.fromEntries(
            messages.map((m) => [m.channel, m.payload as ClientBattleDelta])
        );

        expect(byChannel['private-battle-b1']).not.toHaveProperty('plan');
        expect(byChannel['private-battle-dm-b1'].plan).toBe(plan);
    });

    it('the public delta drops a state-only plan patch', () => {
        const { plan: _plan, ...rest } = delta;

        const out = redactDeltaForPlayers(
            { ...rest, planState: plan.state },
            [hero],
            DEFAULT_RULES
        );

        expect(out.delta).not.toHaveProperty('planState');
        expect(out.delta).not.toHaveProperty('plan');
    });

    it('a pending plan item keeps the turn from starting after the last enemy fell', () => {
        const fallen = {
            ...goblin,
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: CombatStatus.DEAD,
            },
        };

        const args = {
            before: { ...scene, turnIndex: 1 },
            after: scene,
            rules: DEFAULT_RULES,
            participants: [hero, fallen],
            delta: {
                battleId: 'b1',
                version: 4,
                scene: {
                    status: 'active' as const,
                    round: 1,
                    turnIndex: 0,
                    pendingChoice: null,
                },
                upserted: [],
                removed: [],
                log: [],
            },
        };

        expect(buildPusherMessages(args).map((m) => m.event)).toContain(
            'turn-started'
        );

        expect(
            buildPusherMessages({ ...args, hold: true }).map((m) => m.event)
        ).not.toContain('turn-started');
    });
});

describe('початкові позиції: видимість', () => {
    const starts = [{ x: 1, y: 1 }];

    const zones = { ally: [{ x: 0, y: 0, w: 1, h: 1 }], enemy: [] };

    const prepared = { ...scene, status: 'prepared' as const };

    const log = { mode: 'append' as const, entries: [] };

    const planned = {
        ...meta,
        setup: [
            { id: 'u1', type: 'unit' as const, side: ParticipantSide.ALLY, quantity: 1, starts },
        ],
        map: { cols: 4, rows: 4, background: null, opacity: 1, startZones: zones },
    };

    it('GET/SSR: гравець не бачить starts і startZones', () => {
        const b = toBattleResponse({ meta: planned }, prepared, [], [], log, { isDM: false });

        expect(b.participants[0]).not.toHaveProperty('starts');
        expect(b.map).not.toHaveProperty('startZones');
    });

    it('GET/SSR: DM бачить starts і startZones', () => {
        const b = toBattleResponse({ meta: planned }, prepared, [], [], log, { isDM: true });

        expect(b.participants[0]).toHaveProperty('starts', starts);
        expect(b.map).toHaveProperty('startZones', zones);
    });

    const delta = {
        battleId: 'b1',
        version: 4,
        upserted: [],
        log: [],
        setup: planned.setup,
        scene: { map: planned.map },
    } as unknown as ClientBattleDelta;

    it('дельта для гравця (Pusher і відповідь мутації): без starts і startZones', () => {
        const out = redactDeltaForPlayers(delta, [], DEFAULT_RULES);

        expect(out.changed).toBe(true);
        expect(out.delta.setup?.[0]).not.toHaveProperty('starts');
        expect(out.delta.scene?.map).not.toHaveProperty('startZones');
    });

    it('buildPusherMessages: публічний канал без, DM-канал з', () => {
        const messages = buildPusherMessages({
            before: prepared,
            after: prepared,
            participants: [],
            rules: DEFAULT_RULES,
            delta,
        });

        const [pub, dm] = messages;

        expect(JSON.stringify(pub.payload)).not.toContain('startZones');
        expect(JSON.stringify(pub.payload)).not.toContain('starts');
        expect(JSON.stringify(dm.payload)).toContain('startZones');
        expect(JSON.stringify(dm.payload)).toContain('starts');
    });

    it('дельта для DM-глядача не змінюється', () => {
        const out = redactDeltaForPlayers(delta, [], DEFAULT_RULES, {
            isDM: true,
        } as never);

        expect(out.delta.scene?.map).toHaveProperty('startZones');
    });
});
