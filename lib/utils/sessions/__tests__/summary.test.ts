import { describe, expect, it } from 'vitest';

import {
    buildSessionSummary,
    type SessionSources,
    SUMMARY_LIST_CAP,
} from '../summary';

import '@/lib/test/install-systems';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';

const { dnd5e, wfrp } = RULE_SYSTEM_REGISTRY;

const T = (min: number) => new Date(Date.UTC(2026, 0, 1, 12, min));

const window = { start: T(0), end: T(120) };

const empty = (over: Partial<SessionSources> = {}): SessionSources => ({
    battles: [],
    battleEvents: [],
    characterLogs: [],
    inventory: [],
    travel: [],
    quests: [],
    scenes: [],
    startState: { quests: [], playedSections: [] },
    ...over,
});

const describeAll = (l: { kind: string }) => ({ key: `log.${l.kind}` });

const build = (src: SessionSources) =>
    buildSessionSummary(src, window, describeAll, dnd5e.progression);

const battle = (over: Partial<SessionSources['battles'][number]> = {}) => ({
    id: 'b1',
    name: 'Ambush',
    status: 'completed',
    currentRound: 3,
    startedAt: T(10),
    completedAt: T(30),
    winner: 'party' as const,
    ...over,
});

describe('buildSessionSummary', () => {
    it('returns zero headline and the duration for empty sources', () => {
        const s = build(empty());

        expect(s.durationMin).toBe(120);
        expect(Object.values(s.headline).every((n) => n === 0)).toBe(true);
        expect(s.battles).toEqual({ items: [], more: 0 });
        expect(s.travel).toEqual({ legs: 0, rests: 0, places: [] });
    });

    it('counts events at start and not at end', () => {
        const ev = (createdAt: Date) => ({
            battleId: 'b1',
            type: 'attack',
            crit: true,
            downedNames: [],
            createdAt,
        });

        const s = build(
            empty({
                battles: [battle()],
                battleEvents: [ev(window.start), ev(window.end)],
            })
        );

        expect(s.battles.items[0].crits).toBe(1);
        expect(s.headline.crits).toBe(1);
    });

    it('counts a battle started before and finished inside the window', () => {
        const s = build(
            empty({
                battles: [battle({ startedAt: T(-60), completedAt: T(5) })],
            })
        );

        expect(s.headline.battles).toBe(1);
        expect(s.headline.victories).toBe(1);
    });

    it('ignores a battle finished before the window', () => {
        const s = build(
            empty({
                battles: [battle({ startedAt: T(-60), completedAt: T(-1) })],
            })
        );

        expect(s.headline.battles).toBe(0);
    });

    it('maps outcomes and downed names', () => {
        const s = build(
            empty({
                battles: [
                    battle({ id: 'a', winner: 'enemies' }),
                    battle({ id: 'b', completedAt: null, status: 'active' }),
                ],
                battleEvents: [
                    {
                        battleId: 'a',
                        type: 'attack',
                        crit: false,
                        downedNames: ['Orc', 'Elf'],
                        createdAt: T(20),
                    },
                    {
                        battleId: 'a',
                        type: 'spell',
                        crit: false,
                        downedNames: ['Orc'],
                        createdAt: T(21),
                    },
                ],
            })
        );

        expect(s.battles.items.map((b) => b.outcome)).toEqual([
            'defeat',
            'unfinished',
        ]);
        expect(s.battles.items[0].downed).toEqual(['Orc', 'Elf']);
        expect(s.headline.downed).toBe(2);
    });

    it('caps battles at 20 with a more counter and a full headline', () => {
        const battles = Array.from({ length: 25 }, (_, i) =>
            battle({ id: `b${i}` })
        );

        const s = build(empty({ battles }));

        expect(SUMMARY_LIST_CAP).toBe(20);
        expect(s.battles.items).toHaveLength(20);
        expect(s.battles.more).toBe(5);
        expect(s.headline.battles).toBe(25);
    });

    it('diffs quests against the start state', () => {
        const objective = (id: string, completed: boolean, visible = true) => ({
            id,
            title: id,
            completed,
            visible,
        });

        const s = build(
            empty({
                startState: {
                    quests: [
                        { id: 'q1', status: 'active', doneObjectiveIds: ['o1'] },
                        { id: 'q2', status: 'active', doneObjectiveIds: [] },
                        { id: 'q3', status: 'active', doneObjectiveIds: [] },
                        { id: 'q4', status: 'completed', doneObjectiveIds: [] },
                    ],
                    playedSections: [],
                },
                quests: [
                    {
                        id: 'q1',
                        title: 'Done',
                        status: 'completed',
                        visible: true,
                        objectives: [objective('o1', true), objective('o2', true)],
                    },
                    {
                        id: 'q2',
                        title: 'Secret',
                        status: 'active',
                        visible: false,
                        objectives: [objective('o3', true)],
                    },
                    {
                        id: 'q3',
                        title: 'Quiet',
                        status: 'active',
                        visible: true,
                        objectives: [objective('o4', false)],
                    },
                    {
                        id: 'q4',
                        title: 'Old',
                        status: 'completed',
                        visible: true,
                        objectives: [],
                    },
                ],
            })
        );

        expect(s.quests.items).toEqual([
            {
                id: 'q1',
                title: 'Done',
                completed: true,
                objectivesDone: [{ title: 'o2', dmOnly: false }],
                dmOnly: false,
            },
            {
                id: 'q2',
                title: 'Secret',
                completed: false,
                objectivesDone: [{ title: 'o3', dmOnly: false }],
                dmOnly: true,
            },
        ]);
        expect(s.headline.questsCompleted).toBe(1);
    });

    it('lists no quests without a start state', () => {
        const s = build(
            empty({
                startState: null,
                quests: [
                    {
                        id: 'q',
                        title: 'x',
                        status: 'completed',
                        visible: true,
                        objectives: [],
                    },
                ],
            })
        );

        expect(s.quests.items).toEqual([]);
    });

    it('diffs scenes by playedAt and newly played sections', () => {
        const sec = (id: string, played: boolean) => ({
            id,
            title: `T${id}`,
            played,
        });

        const s = build(
            empty({
                startState: {
                    quests: [],
                    playedSections: [{ pageId: 'p1', ids: ['s1'] }],
                },
                scenes: [
                    {
                        id: 'p1',
                        title: 'Inn',
                        playedAt: null,
                        sections: [sec('s1', true), sec('s2', true)],
                    },
                    {
                        id: 'p2',
                        title: 'Road',
                        playedAt: T(50),
                        sections: [],
                    },
                    {
                        id: 'p3',
                        title: 'Untouched',
                        playedAt: T(-50),
                        sections: [sec('s9', false)],
                    },
                ],
            })
        );

        expect(s.scenes.items).toEqual([
            { id: 'p1', title: 'Inn', chapters: ['Ts2'] },
            { id: 'p2', title: 'Road', chapters: [] },
        ]);
        expect(s.headline.scenes).toBe(2);
    });

    it('collects hero level-ups, log lines and loot', () => {
        const log = (kind: string, data: Record<string, unknown>, at = T(5)) => ({
            characterId: 'c1',
            characterName: 'Ayla',
            kind,
            data,
            createdAt: at,
        });

        const s = build(
            empty({
                characterLogs: [
                    log('xp', { amount: 400, total: 350 }),
                    log('xp', { amount: 100, total: 200 }),
                    log('xp', { amount: 50, total: 50 }, T(130)),
                ],
                inventory: [
                    {
                        characterId: 'c1',
                        kind: 'item_add',
                        itemName: 'Rope',
                        qty: 2,
                        createdAt: T(6),
                    },
                    {
                        characterId: 'c1',
                        kind: 'item_add',
                        itemName: 'Rope',
                        qty: 1,
                        createdAt: T(7),
                    },
                    {
                        characterId: 'c1',
                        kind: 'item_add',
                        itemName: 'Lamp',
                        qty: -1,
                        createdAt: T(8),
                    },
                ],
            })
        );

        expect(s.heroes.items).toHaveLength(1);
        expect(s.heroes.items[0].levelUps).toBe(1);
        expect(s.heroes.items[0].logKeys).toEqual([
            { key: 'log.xp' },
            { key: 'log.xp' },
        ]);
        expect(s.heroes.items[0].loot).toEqual([{ name: 'Rope', qty: 3 }]);
        expect(s.headline.levelUps).toBe(1);
        expect(s.headline.loot).toBe(3);
    });

    it('summarises travel legs, rests and places', () => {
        const s = build(
            empty({
                travel: [
                    { kind: 'travel', rest: false, placeName: 'Hold', createdAt: T(1) },
                    { kind: 'travel', rest: true, placeName: 'Hold', createdAt: T(2) },
                    { kind: 'rest', rest: true, placeName: null, createdAt: T(3) },
                    { kind: 'travel', rest: false, placeName: 'Old', createdAt: T(200) },
                ],
            })
        );

        expect(s.travel).toEqual({ legs: 2, rests: 2, places: ['Hold'] });
        expect(s.headline.legs).toBe(2);
    });

    it('treats a completed battle without a result as unfinished', () => {
        const s = build(empty({ battles: [battle({ winner: null })] }));

        expect(s.battles.items[0].outcome).toBe('unfinished');
        expect(s.headline.victories).toBe(0);
    });

    it('flags hidden objectives individually and keeps a visible completion visible', () => {
        const objective = (id: string, visible: boolean) => ({
            id,
            title: id,
            completed: true,
            visible,
        });

        const s = build(
            empty({
                quests: [
                    {
                        id: 'q1',
                        title: 'Mixed',
                        status: 'completed',
                        visible: true,
                        objectives: [objective('a', true), objective('b', false)],
                    },
                    {
                        id: 'q2',
                        title: 'Hidden progress',
                        status: 'active',
                        visible: true,
                        objectives: [objective('c', false)],
                    },
                ],
            })
        );

        expect(s.quests.items[0]).toMatchObject({
            dmOnly: false,
            objectivesDone: [
                { title: 'a', dmOnly: false },
                { title: 'b', dmOnly: true },
            ],
        });
        expect(s.quests.items[1].dmOnly).toBe(true);
    });

    it('caps downed names, objectives and chapters but not the headline', () => {
        const names = Array.from({ length: 25 }, (_, i) => `N${i}`);

        const s = build(
            empty({
                battles: [battle()],
                battleEvents: [
                    {
                        battleId: 'b1',
                        type: 'attack',
                        crit: false,
                        downedNames: names,
                        createdAt: T(20),
                    },
                ],
                quests: [
                    {
                        id: 'q',
                        title: 'Q',
                        status: 'active',
                        visible: true,
                        objectives: names.map((n) => ({
                            id: n,
                            title: n,
                            completed: true,
                            visible: true,
                        })),
                    },
                ],
                scenes: [
                    {
                        id: 'p',
                        title: 'P',
                        playedAt: null,
                        sections: names.map((n) => ({
                            id: n,
                            title: n,
                            played: true,
                        })),
                    },
                ],
            })
        );

        expect(s.battles.items[0].downed).toHaveLength(SUMMARY_LIST_CAP);
        expect(s.headline.downed).toBe(25);
        expect(s.quests.items[0].objectivesDone).toHaveLength(SUMMARY_LIST_CAP);
        expect(s.scenes.items[0].chapters).toHaveLength(SUMMARY_LIST_CAP);
    });

    it.each([
        [dnd5e, 2],
        [wfrp, 0],
    ])('counts the levels one award crosses: $0.key gives $1', (system, n) => {
        const s = buildSessionSummary(
            empty({
                characterLogs: [
                    {
                        characterId: 'c1',
                        characterName: 'Ayla',
                        kind: 'xp',
                        data: { amount: 900, total: 1000 },
                        createdAt: T(5),
                    },
                ],
            }),
            window,
            describeAll,
            system.progression
        );

        expect(s.headline.levelUps).toBe(n);
    });
});
