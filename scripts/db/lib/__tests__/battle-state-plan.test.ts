import { describe, expect, it } from 'vitest';

import { hashJson } from '@/lib/utils/battle/store/stable-json';
import {
    buildReport,
    formatLegacy,
    formatReport,
    type HistoryRow,
    isIdle,
    parseReportArgs,
    type SceneRow,
    type StoredRow,
    summarizeReports,
    systemLabel,
} from '@/scripts/db/lib/battle-state-plan';

const scene = (over: Partial<SceneRow> = {}): SceneRow => ({
    id: 'b1',
    name: 'Бій',
    status: 'active',
    campaignId: 'c1',
    campaignName: 'Кампанія',
    rules: null,
    campaignRules: null,
    round: 2,
    turnIndex: 1,
    version: 7,
    pendingMorale: false,
    pendingChoice: false,
    ...over,
});

const stored = (
    id: string,
    snapshot: Record<string, unknown>,
    state: Record<string, unknown>,
    isPending = false
): StoredRow => ({
    id,
    battleId: 'b1',
    snapshot,
    state,
    snapshotHash: hashJson(snapshot),
    snapshotText: JSON.stringify(snapshot),
    stateText: JSON.stringify(state),
    isPending,
});

const plain = () => stored('p1', { battleData: {} }, { activeEffects: [] });

const slot = () =>
    stored(
        'p2',
        { battleData: {} },
        { system: { key: 'sys', data: { fortune: 1, sin: 0 } } }
    );

describe('parse args', () => {
    it('report defaults to all statuses', () =>
        expect(parseReportArgs([])).toEqual({
            status: 'all',
            campaignIds: [],
            json: false,
            allowRemote: false,
            expectIdle: false,
        }));

    it('report reads values and flags', () =>
        expect(
            parseReportArgs([
                '--status',
                'all',
                '--campaign',
                'a, b',
                '--json',
                '--expect-idle',
            ])
        ).toMatchObject({
            status: 'all',
            campaignIds: ['a', 'b'],
            json: true,
            expectIdle: true,
        }));

    it('rejects unknown options, bad status and missing values', () => {
        expect(() => parseReportArgs(['--nope'])).toThrow('Невідома опція');
        expect(() => parseReportArgs(['--expect-clean'])).toThrow(
            'Невідома опція'
        );
        expect(() => parseReportArgs(['--status', 'x'])).toThrow('--status');
        expect(() => parseReportArgs(['--campaign'])).toThrow('потребує');
    });
});

describe('systemLabel', () => {
    it('prefers the scene snapshot, then the campaign, with modules', () => {
        const rules = JSON.stringify({
            system: { key: 'a', modules: ['m', 'n'] },
        });

        expect(systemLabel(scene({ rules }))).toBe('a+m,n');
        expect(
            systemLabel(scene({ campaignRules: '{"system":{"key":"c"}}' }))
        ).toBe('c');
        expect(systemLabel(scene({ rules: 'oops' }))).toBe('не задано');
    });
});

describe('buildReport', () => {
    const reports = () =>
        buildReport(
            [scene()],
            [plain(), slot(), stored('p3', { battleData: {} }, {}, true)],
            [
                {
                    battleId: 'b1',
                    seq: 1,
                    text: '{}',
                    state: {
                        participants: [
                            { state: { system: { key: 'sys', data: {} } } },
                        ],
                    },
                },
                { battleId: 'b1', seq: 2, text: '{}', state: {} },
            ]
        );

    it('counts shapes, reserve, history and meaningful fields', () => {
        const [r] = reports();

        expect(r.participants).toBe(2);
        expect(r.pending).toBe(1);
        expect(r.shapes).toEqual({ none: 2, slot: 1 });
        expect(r.fields).toEqual({ fortune: 1 });
        expect(r.history).toEqual({ rows: 2, withSlot: 1 });
        expect(r.hashMismatch).toBe(0);
    });

    it('counts hash mismatches', () => {
        const row = { ...plain(), snapshotHash: 'bad' };

        const [r] = buildReport([scene()], [row], []);

        expect(r.hashMismatch).toBe(1);
    });

    it('carries per participant values for --json', () => {
        const [r] = reports();

        expect(r.values[1]).toMatchObject({
            id: 'p2',
            shape: 'slot',
            slotKey: 'sys',
            slot: { fortune: 1, sin: 0 },
        });
    });

    it('formats lines with pauses and summarizes', () => {
        const [r] = buildReport([scene({ pendingChoice: true })], [slot()], []);

        const text = formatReport(r).join('\n');

        expect(text).toContain('pendingChoice');
        expect(text).toContain('version 7');
        expect(text).toContain('fortune 1');

        expect(summarizeReports(reports())).toMatchObject({
            scenes: 1,
            activeScenes: 1,
            campaigns: 1,
            shapes: { none: 2, slot: 1 },
        });
    });
});

describe('isIdle', () => {
    const idle = (over: Partial<SceneRow>) =>
        isIdle(summarizeReports(buildReport([scene(over)], [], [])));

    it('is false for an active or paused scene', () => {
        expect(idle({})).toBe(false);
        expect(idle({ status: 'ended', pendingMorale: true })).toBe(false);
        expect(idle({ status: 'ended', pendingChoice: true })).toBe(false);
    });

    it('is true for finished scenes without a pause', () =>
        expect(idle({ status: 'ended' })).toBe(true));
});

describe('legacy shapes (Q7 4.2)', () => {
    const MORALE_SLOT = {
        system: { key: 'd20', data: { ext: { morale: { cap: 2 } } } },
    };

    const history = (state: unknown): HistoryRow => ({
        battleId: 'b1',
        seq: 1,
        text: JSON.stringify(state),
        state,
    });

    it('lists every registered shape, zero when nothing is legacy', () => {
        const [report] = buildReport([scene()], [plain()], []);

        expect(report.legacyShapes).toEqual({
            moraleCap: 0,
            'morale-column': 0,
            resistSpent: 0,
        });

        const text = formatReport(report).join('\n');

        expect(text).toContain('moraleCap 0');
        expect(text).toContain('resistSpent 0');
    });

    it('counts a cap in snapshot.combatStats or snapshot.abilities until ext.morale exists in state', () => {
        const rows = [
            stored(
                'a',
                { combatStats: { moraleCap: 3 } },
                { activeEffects: [] }
            ),
            stored('b', { abilities: { moraleCap: 2 } }, { activeEffects: [] }),
            stored('c', { combatStats: { moraleCap: 3 } }, MORALE_SLOT),
            plain(),
        ];

        const [report] = buildReport([scene()], rows, []);

        expect(report.legacyShapes.moraleCap).toBe(2);
        expect(summarizeReports([report]).legacyShapes.moraleCap).toBe(2);
    });

    it('counts a morale column the slot does not repeat, in rows and in undo rows', () => {
        const slotOf = (value: number, key = 'd20') => ({
            system: { key, data: { ext: { morale: { cap: 3, value } } } },
        });

        const row = (
            id: string,
            morale: number,
            state: Record<string, unknown>
        ): StoredRow => ({ ...stored(id, {}, state), columns: { morale } });

        const rows = [
            row('no-slot', 1, {}),
            row('other-value', 1, slotOf(2)),
            row('back-to-zero', 0, slotOf(2)),
            row('equal', 1, slotOf(1)),
            row('zero', 0, {}),
            row('other-base', 1, slotOf(2, 'wfrp')),
        ];

        const [report] = buildReport([scene()], rows, []);

        expect(report.legacyShapes['morale-column']).toBe(3);

        const [undo] = buildReport(
            [scene()],
            [],
            [
                history({
                    participants: [
                        { columns: { id: 'x', morale: 1 }, state: {} },
                        { columns: { id: 'y', morale: 1 }, state: slotOf(1) },
                    ],
                    removed: [
                        {
                            columns: { id: 'z', morale: 2 },
                            state: {},
                            snapshot: {},
                        },
                    ],
                }),
            ]
        );

        expect(undo.legacyShapes['morale-column']).toBe(2);
    });

    it('counts a numeric battleData.lair.resistSpent that legendary.resistSpent does not carry', () => {
        const lair = (battleData: Record<string, unknown>) =>
            stored('l', { battleData }, { activeEffects: [] });

        const rows = [
            lair({ lair: { active: true, resistSpent: 1 } }),
            lair({
                lair: { active: true, resistSpent: 1 },
                legendary: { resistSpent: 1 },
            }),
            lair({ lair: { active: true } }),
            lair({ legendary: { resistSpent: 2 } }),
            plain(),
        ];

        const [report] = buildReport([scene()], rows, []);

        expect(report.legacyShapes.resistSpent).toBe(1);
        expect(formatReport(report).join('\n')).toContain('resistSpent 1');
    });

    it('counts heavy snapshots kept by undo rows of unfinished battles', () => {
        const columns = (id: string) => ({ id });

        const [report] = buildReport(
            [scene()],
            [],
            [
                history({
                    participants: [
                        { columns: columns('x'), state: {} },
                        { columns: columns('y'), state: MORALE_SLOT },
                    ],
                    changedSnapshots: {
                        x: { combatStats: { moraleCap: 1 } },
                        y: { combatStats: { moraleCap: 1 } },
                    },
                    removed: [
                        {
                            columns: columns('z'),
                            state: {},
                            snapshot: { abilities: { moraleCap: 2 } },
                        },
                    ],
                }),
            ]
        );

        expect(report.legacyShapes.moraleCap).toBe(2);
    });
});

describe('legacy battleData keys', () => {
    it('counts record keys of snapshot.battleData that have no ext slot value', () => {
        const legacy = stored(
            'p4',
            { battleData: { lair: { active: true } } },
            { activeEffects: [] }
        );

        const [report] = buildReport([scene()], [legacy, plain()], []);

        expect(report.legacyBattleData).toEqual({ lair: 1 });
        expect(formatReport(report).join('\n')).toContain(
            'легасі battleData lair 1'
        );
        expect(summarizeReports([report]).legacyBattleData).toEqual({
            lair: 1,
        });
    });

    it('ignores a key already moved to ext', () => {
        const moved = stored(
            'p5',
            { battleData: { lair: { active: true } } },
            {
                system: {
                    key: 'sys',
                    data: { ext: { lair: { active: true } } },
                },
            }
        );

        const [report] = buildReport([scene()], [moved], []);

        expect(report.legacyBattleData).toEqual({});
    });

    it('is empty without the field', () => {
        const [report] = buildReport([scene()], [plain()], []);

        expect(report.legacyBattleData).toEqual({});
        expect(formatLegacy(report.legacyBattleData)).toBe('—');
    });
});
