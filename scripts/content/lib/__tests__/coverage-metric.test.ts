import { describe, expect, it } from 'vitest';

import { classifyRow, type CoverageRow, finalVerdict } from '../classify';
import { buildReport, shares } from '../report';

const row = (over: Partial<CoverageRow> = {}): CoverageRow => ({
    slug: 's',
    name: 'S',
    set: 'spells',
    effects: [],
    readsMarks: [],
    hasAttribute: false,
    otherMechanics: false,
    ...over,
});

const none = new Set<string>();

describe('utility class', () => {
    it('classifies utility before manual and empty', () => {
        expect(classifyRow(row({ executionMode: 'utility' }), none)).toBe(
            'utility'
        );
    });

    it('utility needs a manual verdict', () => {
        expect(finalVerdict('utility')).toBe('UNREVIEWED');
        expect(finalVerdict('utility', 'FULL')).toBe('FULL');
    });
});

describe('NARRATIVE verdict', () => {
    it.each(['noteOnly', 'manual', 'empty', 'utility', 'structured'] as const)(
        'overrides %s',
        (auto) => {
            expect(finalVerdict(auto, 'NARRATIVE')).toBe('NARRATIVE');
        }
    );
});

describe('shares', () => {
    it('excludes NARRATIVE from the denominator and topKeys', () => {
        const rows = [
            row({ slug: 'a', executionMode: 'utility' }),
            row({ slug: 'b', executionMode: 'utility' }),
            row({ slug: 'c', executionMode: 'utility' }),
            row({ slug: 'd', executionMode: 'utility' }),
        ];

        const report = buildReport(
            't',
            rows,
            {
                spells: {
                    a: { verdict: 'NARRATIVE', keys: ['k'] },
                    b: { verdict: 'FULL', keys: [] },
                    c: { verdict: 'PARTIAL', keys: ['p'] },
                },
            },
            { listStale: false }
        );

        const s = report.sets[0];

        expect(s.final.NARRATIVE).toBe(1);
        expect(shares(s)).toEqual({ full: 1 / 3, partial: 1 / 3 });
        expect(s.topKeys.map((k) => k.key)).not.toContain('k');
    });
});
