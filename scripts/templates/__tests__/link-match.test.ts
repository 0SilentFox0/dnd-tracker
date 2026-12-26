import { describe, expect, it } from 'vitest';

import { BUNDLE_TABLES } from '@/lib/server/templates/bundle';
import { rowHash } from '@/lib/server/templates/sync/hash';
import {
    linkBaseline,
    type LocalCand,
    matchKind,
    requiresUnlinked,
    RULES_LINKED,
    type SourceCand,
} from '@/scripts/templates/lib/link/match';

const loc = (id: string, name: string, sourceId: string | null = null): LocalCand => ({ id, name, sourceId });

const src = (id: string, name: string, localizedName = name, lineageId: string | null = null): SourceCand => ({
    id,
    name,
    localizedName,
    lineageId,
});

const methodsOf = (m: ReturnType<typeof matchKind>) =>
    Object.fromEntries(m.pairs.map((p) => [p.sourceId, `${p.localId}:${p.method}`]));

describe('matchKind', () => {
    it('prefers lineage over exact over localized over manual', () => {
        const m = matchKind(
            [loc('l1', 'Alpha'), loc('l2', 'Beta'), loc('l3', 'Гамма'), loc('l4', 'Delta')],
            [
                src('s1', 'Other', 'Other', 'l1'),
                src('s2', 'Beta'),
                src('s3', 'Gamma', 'Гамма'),
                src('s4', 'Zeta'),
            ],
            { s4: 'l4' }
        );

        expect(methodsOf(m)).toEqual({
            s1: 'l1:lineage',
            s2: 'l2:exact',
            s3: 'l3:localized',
            s4: 'l4:manual',
        });
        expect(m.unmatchedLocal).toEqual([]);
    });

    it('leaves ambiguous names out on both sides', () => {
        const m = matchKind(
            [loc('l1', 'Twin'), loc('l2', 'Twin'), loc('l3', 'Solo')],
            [src('s1', 'Twin'), src('s2', 'Solo')]
        );

        expect(methodsOf(m)).toEqual({ s2: 'l3:exact' });
        expect(m.ambiguous).toHaveLength(1);
        expect(m.unmatchedLocal.map((l) => l.id)).toEqual(['l1', 'l2']);
        expect(m.unmatchedSource.map((s) => s.id)).toEqual(['s1']);
    });

    it('is one-to-one when two source rows claim one local id', () => {
        const m = matchKind([loc('l1', 'A')], [src('s1', 'x', 'x', 'l1'), src('s2', 'y', 'y', 'l1')]);

        expect(m.pairs).toEqual([]);
        expect(m.ambiguous).toHaveLength(1);
    });

    it('matches case-insensitively and ignores whitespace', () => {
        const m = matchKind([loc('l1', ' Fire  Ball ')], [src('s1', 'fire ball')]);

        expect(m.pairs).toHaveLength(1);
    });

    it('skips rows that are already taken and counts them', () => {
        const m = matchKind(
            [loc('l1', 'A', 's1'), loc('l2', 'B')],
            [src('s1', 'A'), src('s2', 'B')]
        );

        expect(m.already).toBe(1);
        expect(methodsOf(m)).toEqual({ s2: 'l2:exact' });

        const again = matchKind(
            [loc('l1', 'A', 's1'), loc('l2', 'B', 's2')],
            [src('s1', 'A'), src('s2', 'B')]
        );

        expect(again.pairs).toEqual([]);
        expect(again.already).toBe(2);
    });

    it('rejects manual pairs that collide with auto matches', () => {
        const m = matchKind([loc('l1', 'A'), loc('l2', 'B')], [src('s1', 'A'), src('s2', 'Z')], {
            s2: 'l1',
        });

        expect(m.manualRejected).toEqual(['s2 -> l1']);
        expect(methodsOf(m)).toEqual({ s1: 'l1:exact' });
    });
});

describe('requiresUnlinked', () => {
    const index = new Map([
        ['s1', { table: 'units', row: { id: 's1', spells: ['s2'] } }],
        ['s2', { table: 'spells', row: { id: 's2' } }],
    ]);

    it('reports referenced source rows that are not linked', () => {
        expect(requiresUnlinked(index, new Set(['s1']))).toEqual([
            { from: 's1', table: 'spells', key: 's2' },
        ]);
    });

    it('is empty when the references are linked too', () => {
        expect(requiresUnlinked(index, new Set(['s1', 's2']))).toEqual([]);
    });
});

describe('linkBaseline', () => {
    const units = BUNDLE_TABLES.find((t) => t.key === 'units')!;

    const rows = [
        { id: 's1', name: 'A' },
        { id: 's2', name: 'B' },
    ];

    const base = (extra: Partial<Parameters<typeof linkBaseline>[0]> = {}) =>
        linkBaseline({
            tables: [units],
            sourceRows: () => rows,
            linked: new Set(['s1']),
            offerNew: false,
            ruleKeys: ['actions'],
            settingsHash: 'h',
            ...extra,
        });

    it('hides unmatched source rows (B=S), gives linked rows no entry, marks rules', () => {
        const state = base();

        expect(state.tables.units).toEqual({ s2: rowHash(rows[1], units) });
        expect(state.rules).toEqual({ actions: RULES_LINKED });
        expect(state.settings).toBe('h');
    });

    it('omits unmatched baseline entries with offerNew', () => {
        expect(base({ offerNew: true }).tables.units).toBeUndefined();
    });

    it('second run only drops entries of newly linked rows', () => {
        const first = base();

        const second = base({
            existing: first,
            linked: new Set(['s1', 's2']),
            newlyLinked: new Set(['s2']),
        });

        expect(second.tables.units).toBeUndefined();
        expect(second.rules).toEqual(first.rules);

        const same = base({ existing: first, newlyLinked: new Set() });

        expect(same).toEqual(first);
    });

    it('a re-run keeps baselines of earlier-linked rows written by later syncs', () => {
        const synced = {
            ...base(),
            tables: { units: { s1: 'synced-hash', s2: 'later-hash' } },
        };

        const again = base({
            existing: synced,
            linked: new Set(['s1', 's2']),
            newlyLinked: new Set(['s2']),
        });

        expect(again.tables.units).toEqual({ s1: 'synced-hash' });
    });
});
