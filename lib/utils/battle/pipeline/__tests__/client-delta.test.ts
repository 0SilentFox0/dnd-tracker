import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { buildClientDelta } from '@/lib/utils/battle/pipeline/client-delta';
import { PUSHER_DELTA_LIMIT_BYTES } from '@/lib/utils/battle/pipeline/limits';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { columnMirror } from '@/lib/utils/rules/systems/columns/participant-columns';
import {
    momentumOf,
    sceneOf,
} from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import type { BattleParticipant } from '@/types/battle';
import type { BattlePlan } from '@/types/battle/plan';

const p = (
    id: string,
    hp = 10,
    side: ParticipantSide = ParticipantSide.ALLY
): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id, side },
        combatStats: { ...base.combatStats, currentHp: hp },
    };
};

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 2,
    turnIndex: 1,
    version: 7,
    eventSeq: 10,
    pendingChoice: null,
    startedAt: new Date('2026-01-01'),
    completedAt: null,
};

const meta = {
    name: 'Бій',
    description: null,
    setup: [],
    friendlyFire: false,
    rules: DEFAULT_RULES,
    critChoiceByDm: false,
    map: null,
    createdAt: new Date(),
};

const mirror = columnMirror(DEFAULT_RULES);

describe('buildClientDelta', () => {
    it('зміна HP наявного учасника — лише патч поля, без order, коли порядок той самий', () => {
        const a = p('a'),
            b = p('b'),
            b2 = p('b', 4);

        const d = buildClientDelta({
            before: { scene, meta, participants: [a, b], pending: [] },
            after: { ...scene, version: 8, turnIndex: 0 },
            participants: [a, b2],
            pending: [],
            stored: [b2],
            fullIds: [],
            log: [],
        });

        expect(d.version).toBe(8);
        expect(d.upserted).toEqual([]);
        expect(d.patched).toEqual([{ id: 'b', combatStats: { currentHp: 4 } }]);
        expect(d.removed).toEqual([]);
        expect(d.order).toBeUndefined();
        expect(d.pending).toBeUndefined();
        expect(d.scene).toMatchObject({
            status: 'active',
            round: 2,
            turnIndex: 0,
            startedAt: '2026-01-01T00:00:00.000Z',
        });
    });

    it('зміна сторони (charm) — повний учасник, а не патч', () => {
        const a = p('a', 10, ParticipantSide.ENEMY),
            charmed = p('a', 10, ParticipantSide.ALLY);

        const d = buildClientDelta({
            before: { scene, meta, participants: [a], pending: [] },
            after: { ...scene, version: 8 },
            participants: [charmed],
            pending: [],
            stored: [charmed],
            fullIds: [],
            log: [],
        });

        expect(d.upserted).toEqual([mirror(charmed)]);
        expect(d.patched ?? []).toEqual([]);
    });

    it('system у scene: без змін — відсутнє, змінилось — є, скинуто — null', () => {
        const a = p('a');

        const run = (
            prev: BattleSceneState['sceneState'],
            next: BattleSceneState['sceneState']
        ) =>
            buildClientDelta({
                before: {
                    scene: { ...scene, sceneState: prev },
                    meta,
                    participants: [a],
                    pending: [],
                },
                after: { ...scene, version: 8, sceneState: next },
                participants: [a],
                pending: [],
                stored: [],
                fullIds: [],
                log: [],
            });

        expect('system' in run(undefined, undefined).scene).toBe(false);
        expect(
            'system' in
                run(sceneOf({ enemy: true }), sceneOf({ enemy: true })).scene
        ).toBe(false);
        expect(
            momentumOf(
                run(undefined, sceneOf({ enemy: true })).scene.system ??
                    undefined
            )
        ).toEqual({ enemy: true });
        expect(
            run(sceneOf({ enemy: true }), undefined).scene.system
        ).toBeNull();
    });

    it('карта чи зміни місцевості в scene лише тоді, коли вона змінилась', () => {
        const a = p('a');

        const map = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const withTerrain = {
            ...map,
            terrain: { '1:1': { kind: 'wall' as const } },
        };

        const args = {
            before: {
                scene,
                meta: { ...meta, map },
                participants: [a],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
        };

        expect(buildClientDelta(args).scene).not.toHaveProperty('map');
        expect(
            buildClientDelta({ ...args, map: { ...map } }).scene
        ).not.toHaveProperty('map');
        expect(
            buildClientDelta({ ...args, map: withTerrain }).scene
        ).not.toHaveProperty('map');
        expect(
            buildClientDelta({ ...args, map: withTerrain }).scene.terrain
        ).toEqual({ set: [{ cell: { kind: 'wall' }, keys: ['1:1'] }] });
        expect(buildClientDelta({ ...args, map: null }).scene.map).toBeNull();

        const resized = { ...withTerrain, cols: 10 };

        expect(buildClientDelta({ ...args, map: resized }).scene).toMatchObject(
            { map: resized }
        );
        expect(
            buildClientDelta({ ...args, map: resized }).scene
        ).not.toHaveProperty('terrain');
    });

    describe('look and lights', () => {
        const base = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const look = { floor: 2, wall: 'stone' };

        const light = {
            x: 1,
            y: 1,
            radius: 3,
            color: '#fff',
            intensity: 1,
            flicker: 0,
        };

        const deltaFor = (
            before: Record<string, unknown>,
            after: Record<string, unknown>
        ) =>
            buildClientDelta({
                before: {
                    scene,
                    meta: { ...meta, map: before as never },
                    participants: [],
                    pending: [],
                },
                after: { ...scene, version: 8 },
                participants: [],
                pending: [],
                stored: [],
                fullIds: [],
                log: [],
                map: after as never,
            }).scene;

        it('a look change ships only look, not the whole map', () => {
            const delta = deltaFor(base, { ...base, look });

            expect(delta).not.toHaveProperty('map');
            expect(delta.look).toEqual(look);
            expect(delta).not.toHaveProperty('lights');
        });

        it('look removal is null', () => {
            const delta = deltaFor({ ...base, look }, base);

            expect(delta).not.toHaveProperty('map');
            expect(delta.look).toBeNull();
        });

        it('a lights-only change ships only lights; removal is null, empty stays empty', () => {
            const added = deltaFor(base, { ...base, lights: [light] });

            expect(added).not.toHaveProperty('map');
            expect(added).not.toHaveProperty('look');
            expect(added.lights).toEqual([light]);
            expect(
                deltaFor({ ...base, lights: [light] }, base).lights
            ).toBeNull();
            expect(
                deltaFor({ ...base, lights: [light] }, { ...base, lights: [] })
                    .lights
            ).toEqual([]);
        });

        it('unchanged look and lights ship nothing', () => {
            const delta = deltaFor(
                { ...base, look, lights: [light] },
                { ...base, look: { ...look }, lights: [{ ...light }] }
            );

            expect(delta).not.toHaveProperty('map');
            expect(delta).not.toHaveProperty('look');
            expect(delta).not.toHaveProperty('lights');
        });

        it('a header change still ships the whole map', () => {
            const resized = { ...base, cols: 10, look };

            expect(deltaFor(base, resized).map).toEqual(resized);
        });
    });

    it('gridType change ships the whole map, not a patch', () => {
        const a = p('a');

        const map = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const hex = { ...map, gridType: 'hex' as const };

        const { scene: delta } = buildClientDelta({
            before: {
                scene,
                meta: { ...meta, map },
                participants: [a],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
            map: hex,
        });

        expect(delta.map).toEqual(hex);
    });

    it('зняття місцевості — removed; без змін місцевості — нічого', () => {
        const a = p('a');

        const map = {
            cols: 8,
            rows: 8,
            background: null,
            opacity: 0.3,
            terrain: {
                '1:1': { kind: 'wall' as const },
                '2:2': { kind: 'hazard' as const },
            },
        };

        const args = {
            before: {
                scene,
                meta: { ...meta, map },
                participants: [a],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
        };

        const { terrain: _t, ...bare } = map;

        expect(
            buildClientDelta({
                ...args,
                map: { ...bare, terrain: { '2:2': { kind: 'hazard' } } },
            }).scene.terrain
        ).toEqual({ removed: ['1:1'] });
        expect(buildClientDelta({ ...args, map: bare }).scene.terrain).toEqual({
            removed: ['1:1', '2:2'],
        });
        expect(
            buildClientDelta({
                ...args,
                map: { ...map, terrain: { ...map.terrain } },
            }).scene
        ).not.toHaveProperty('terrain');
    });

    it('великий штрих небезпеки з підписом на 150 клітинок тримає дельту далеко під лімітом Pusher', () => {
        const a = p('a');

        const map = {
            cols: 40,
            rows: 40,
            background: 'https://example.com/bg.webp',
            opacity: 0.3,
        };

        const terrain = Object.fromEntries(
            Array.from({ length: 150 }, (_, i) => [
                `${i % 40}:${Math.floor(i / 40)}`,
                { kind: 'hazard' as const, label: 'Небезпечна зона' },
            ])
        );

        const d = buildClientDelta({
            before: {
                scene,
                meta: { ...meta, map },
                participants: [a],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
            map: { ...map, terrain },
        });

        expect(d.scene.terrain?.set).toHaveLength(1);
        expect(Buffer.byteLength(JSON.stringify(d), 'utf8')).toBeLessThan(
            PUSHER_DELTA_LIMIT_BYTES / 4
        );
    });

    it('видалення і зміна порядку → removed + order', () => {
        const a = p('a'),
            b = p('b'),
            c = p('c');

        const d = buildClientDelta({
            before: { scene, meta, participants: [a, b, c], pending: [] },
            after: { ...scene, version: 8 },
            participants: [c, a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
        });

        expect(d.removed).toEqual(['b']);
        expect(d.order).toEqual(['c', 'a']);
    });

    it('саммон у pending → повний список pending; переведення з pending в бій → order', () => {
        const a = p('a'),
            s = p('s', 5, ParticipantSide.ALLY);

        const toPending = buildClientDelta({
            before: { scene, meta, participants: [a], pending: [] },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [s],
            stored: [s],
            fullIds: [],
            log: [],
        });

        expect(toPending.pending).toEqual([mirror(s)]);
        expect(toPending.upserted).toEqual([]);

        const promoted = buildClientDelta({
            before: { scene, meta, participants: [a], pending: [s] },
            after: { ...scene, version: 9 },
            participants: [a, s],
            pending: [],
            stored: [s],
            fullIds: [],
            log: [],
        });

        expect(promoted.pending).toEqual([]);
        expect(promoted.upserted).toEqual([mirror(s)]);
        expect(promoted.patched).toBeUndefined();
        expect(promoted.order).toEqual(['a', 's']);
        expect(promoted.removed).toEqual([]);
    });

    it('змінений знімок або видалене поле стану — повний учасник; зміна лише orderIndex — нічого', () => {
        const a = p('a'),
            b = p('b'),
            c = p('c');

        const a2 = { ...a, combatStats: { ...a.combatStats, armorClass: 30 } };

        const { abilityUsage: _drop, ...bData } = {
            ...b.battleData,
            abilityUsage: {},
        };

        const d = buildClientDelta({
            before: {
                scene,
                meta,
                participants: [
                    a,
                    { ...b, battleData: { ...b.battleData, abilityUsage: {} } },
                    c,
                ],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [a2, { ...b, battleData: bData }, c],
            pending: [],
            stored: [a2, { ...b, battleData: bData }, c],
            fullIds: ['a'],
            log: [],
        });

        expect(d.upserted.map((x) => x.basicInfo.id)).toEqual(['a', 'b']);
        expect(d.patched).toBeUndefined();
    });

    it('prepared → setup; журнал і cancelledFrom передаються як є', () => {
        const setup = [
            { id: 'u1', type: 'unit' as const, side: ParticipantSide.ENEMY },
        ];

        const d = buildClientDelta({
            before: {
                scene,
                meta: { ...meta, setup },
                participants: [p('a')],
                pending: [],
            },
            after: {
                ...scene,
                status: 'prepared',
                version: 8,
                round: 1,
                turnIndex: 0,
            },
            participants: [],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
            cancelledFrom: 0,
        });

        expect(d.setup).toEqual(setup);
        expect(d.cancelledFrom).toBe(0);
        expect(d.removed).toEqual(['a']);
        expect(d.order).toEqual([]);
    });

    it('патчі й pending будуються зі збереженої форми, а не з сирого виводу рушія', () => {
        const a = p('a'),
            s = p('s');

        const raw = {
            ...a,
            combatStats: { ...a.combatStats, currentHp: 37.5, maxHp: 37.5 },
        };

        const stored = {
            ...a,
            combatStats: { ...a.combatStats, currentHp: 38, maxHp: 38 },
        };

        const rawSummon = {
            ...s,
            combatStats: { ...s.combatStats, maxHp: 12.5 },
        };

        const storedSummon = {
            ...s,
            combatStats: { ...s.combatStats, maxHp: 13 },
        };

        const d = buildClientDelta({
            before: { scene, meta, participants: [a], pending: [] },
            after: { ...scene, version: 8 },
            participants: [raw],
            pending: [rawSummon],
            stored: [stored, storedSummon],
            fullIds: [],
            log: [],
        });

        expect(d.patched).toEqual([
            { id: 'a', combatStats: { currentHp: 38, maxHp: 38 } },
        ]);
        expect(d.pending).toEqual([mirror(storedSummon)]);
    });

    it('відкат із completed → completedAt: null, щоб клієнт прибрав позначку завершення', () => {
        const a = p('a');

        const done = {
            ...scene,
            status: 'completed' as const,
            completedAt: new Date('2026-01-02'),
        };

        const d = buildClientDelta({
            before: { scene: done, meta, participants: [a], pending: [] },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
            cancelledFrom: 5,
        });

        expect(d.scene).toMatchObject({ status: 'active', completedAt: null });
    });

    describe('стіни й ґрати', () => {
        const base = { cols: 40, rows: 40, background: null, opacity: 0.3 };

        const mk = (before: object, after: object) => {
            const a = p('a');

            return buildClientDelta({
                before: {
                    scene,
                    meta: { ...meta, map: { ...base, ...before } },
                    participants: [a],
                    pending: [],
                },
                after: { ...scene, version: 8 },
                participants: [a],
                pending: [],
                stored: [],
                fullIds: [],
                log: [],
                map: { ...base, ...after },
            }).scene;
        };

        it('додані й прибрані ребра йдуть diff без повної карти', () => {
            const s = mk(
                { walls: ['1:1:e', '2:2:s'], bars: ['3:3:e'] },
                { walls: ['1:1:e', '4:4:s'], bars: ['3:3:e', '5:5:e'] }
            );

            expect(s).not.toHaveProperty('map');
            expect(s.walls).toEqual({ add: ['4:4:s'], remove: ['2:2:s'] });
            expect(s.bars).toEqual({ add: ['5:5:e'], remove: [] });
        });

        it('без змін ребер diff немає; undefined проти [] не змінює', () => {
            const s = mk({ walls: ['1:1:e'] }, { walls: ['1:1:e'], bars: [] });

            expect(s).not.toHaveProperty('map');
            expect(s).not.toHaveProperty('walls');
            expect(s).not.toHaveProperty('bars');
        });

        it('понад ліміт ребер — повна карта', () => {
            const walls = Array.from({ length: 401 }, (_, i) => `${i}:0:e`);

            const s = mk({}, { walls });

            expect(s.map).toMatchObject({ walls });
            expect(s).not.toHaveProperty('walls');
        });
    });
});

describe('buildClientDelta: шар стану карти', () => {
    const header = { cols: 8, rows: 8, background: null, opacity: 0.3 };

    const removed = { removedEdges: ['1:1:e'], doors: {} };

    const run = (over: {
        meta: Record<string, unknown>;
        map?: unknown;
        mapState?: unknown;
    }) =>
        buildClientDelta({
            before: {
                scene,
                meta: { ...meta, ...over.meta } as never,
                participants: [],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
            map: over.map as never,
            mapState: over.mapState as never,
        }).scene;

    it('зміна стану їде як scene.mapState, без карти й walls', () => {
        const s = run({
            meta: { map: { ...header, walls: ['1:1:e'] } },
            mapState: removed,
        });

        expect(s.mapState).toEqual({
            removed: { add: ['1:1:e'], remove: [] },
        });
        expect(s).not.toHaveProperty('map');
        expect(s).not.toHaveProperty('walls');
    });

    it('linked: ребра ефективної карти не дають walls-діфу', () => {
        const s = run({
            meta: {
                map: { ...header, walls: ['2:2:s'] },
                mapRef: { mapId: 'm', version: 1 },
            },
            map: { ...header, walls: [] },
        });

        expect(s).not.toHaveProperty('walls');
        expect(s).not.toHaveProperty('map');
    });

    it('inline зі станом: дифу ребер немає, коли мутація їх не чіпала', () => {
        const effective = { ...header, walls: ['2:2:s'] };

        const s = run({
            meta: {
                map: effective,
                mapState: removed,
                mapBase: { walls: ['1:1:e', '2:2:s'] },
            },
            map: { ...effective, terrain: {} },
        });

        expect(s).not.toHaveProperty('walls');
    });
});

describe('buildClientDelta: plan', () => {
    const empty: BattlePlan = {
        triggers: [],
        state: { fired: {}, pending: [] },
    };

    const holding: BattlePlan = {
        triggers: [],
        state: {
            fired: {},
            pending: [
                { id: 'p1', triggerId: 't', firedAt: { round: 1, seq: 1 } },
            ],
        },
    };

    const build = (before: BattlePlan | undefined, plan?: BattlePlan) => {
        const a = p('a');

        return buildClientDelta({
            before: {
                scene,
                meta: { ...meta, plan: before },
                participants: [a],
                pending: [],
            },
            after: { ...scene, version: 8 },
            participants: [a],
            pending: [],
            stored: [],
            fullIds: [],
            log: [],
            plan,
        });
    };

    it('carries a changed plan and flips planHold only when the hold changes', () => {
        const d = build(empty, holding);

        expect(d.planState).toEqual(holding.state);
        expect(d.scene.planHold).toBe(true);
        expect(build(holding, { ...holding }).scene).not.toHaveProperty(
            'planHold'
        );
        expect(build(holding, empty).scene.planHold).toBe(false);
    });

    it('omits plan and planHold when it did not change', () => {
        expect(build(empty)).not.toHaveProperty('plan');
        expect(build(empty, empty)).not.toHaveProperty('plan');
        expect(build(empty).scene).not.toHaveProperty('planHold');
    });

    it('sends only the state when the triggers are unchanged', () => {
        const withTrigger = {
            ...empty,
            triggers: [{ id: 't' }] as unknown as BattlePlan['triggers'],
        };

        const next = {
            triggers: [{ id: 't' }] as unknown as BattlePlan['triggers'],
            state: holding.state,
        };

        const s = build(withTrigger, next);

        expect(s).not.toHaveProperty('plan');
        expect(s.planState).toEqual(holding.state);
        expect(s.scene.planHold).toBe(true);
    });

    it('sends the full plan when the triggers changed', () => {
        const next = {
            triggers: [{ id: 'x' }] as unknown as BattlePlan['triggers'],
            state: empty.state,
        };

        const d = build(empty, next);

        expect(d.plan).toBe(next);
        expect(d).not.toHaveProperty('planState');
    });
});
