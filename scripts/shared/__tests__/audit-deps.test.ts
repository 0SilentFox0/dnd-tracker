import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { advisoriesOf, type AuditException, auditVerdict } from '../audit-deps';

const TODAY = '2026-12-25';

const advisory = (id: string, severity: string) => ({
    github_advisory_id: id,
    module_name: 'left-pad',
    severity,
    title: 'Pads too far',
    patched_versions: '>=2.0.0',
});

const verdict = (exceptions: AuditException[], severity = 'high') =>
    auditVerdict([advisory('GHSA-a', severity)], exceptions, TODAY);

const allowed = {
    id: 'GHSA-a',
    reason: 'dev server only',
    until: '2027-01-31',
};

describe('auditVerdict', () => {
    it.each(['high', 'critical'])('fails on %s', (severity) => {
        expect(verdict([], severity).problems).toEqual([
            `GHSA-a ${severity} left-pad: Pads too far (fixed in >=2.0.0)`,
        ]);
    });

    it.each(['moderate', 'low', 'info'])('passes %s', (severity) => {
        expect(verdict([], severity).problems).toEqual([]);
    });

    it('an exception holds until its date, that day included', () => {
        expect(verdict([allowed]).problems).toEqual([]);
        expect(verdict([allowed]).notes[0]).toContain('allowed until');
        expect(verdict([{ ...allowed, until: TODAY }]).problems).toEqual([]);
        expect(
            verdict([{ ...allowed, until: '2026-12-24' }]).problems[0]
        ).toContain('ended 2026-12-24');
    });

    it('an exception for another advisory allows nothing and is named', () => {
        const { problems, notes } = verdict([{ ...allowed, id: 'GHSA-b' }]);

        expect(problems).toHaveLength(1);
        expect(notes).toEqual([
            'GHSA-b: not reported any more, remove the exception',
        ]);
    });

    it('an exception needs a reason and a date', () => {
        expect(
            verdict([{ ...allowed, reason: ' ', until: 'later' }]).problems
        ).toHaveLength(2);
    });
});

describe('advisoriesOf', () => {
    it('reads the report of pnpm', () => {
        const a = advisory('GHSA-a', 'low');

        expect(advisoriesOf(JSON.stringify({ advisories: { 1: a } }))).toEqual([
            a,
        ]);
        expect(advisoriesOf('{"advisories":{}}')).toEqual([]);
    });

    it('an answer without a report is an error, not a pass', () => {
        expect(() =>
            advisoriesOf('{"error":{"message":"503 from the registry"}}')
        ).toThrow('503 from the registry');
    });
});

it('the exceptions of the repo are well formed', () => {
    const exceptions = JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, '../audit-exceptions.json'),
            'utf8'
        )
    );

    expect(auditVerdict([], exceptions, TODAY).problems).toEqual([]);
});
