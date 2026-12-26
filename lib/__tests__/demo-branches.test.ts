import { describe, expect, it } from 'vitest';

import {
    countDemoBranches,
    demoBranchesProblems,
    readDemoBranchesExempt,
    scanDemoBranches,
} from '@/scripts/shared/ratchets/demo-branches';

describe('demo branches ratchet', () => {
    it('demo-visitor identifiers only fall', () =>
        expect(
            demoBranchesProblems(scanDemoBranches(), readDemoBranchesExempt())
        ).toEqual([]));

    it('counts the banned identifiers as whole words', () => {
        expect(
            countDemoBranches(
                'isDemo && x; isDemoKind(k); allowDemoRead; requireCampaignDMOrDemoAccess(); isDemoCopy(c)'
            )
        ).toBe(4);
    });

    it('reports growth and stale entries', () =>
        expect(
            demoBranchesProblems(
                { 'a.ts': 3, 'b.ts': 1 },
                { 'a.ts': 2, 'c.ts': 1 }
            )
        ).toEqual([
            'new demo branches: a.ts has 3',
            'new demo branches: b.ts has 1',
            'lower the entry: c.ts',
        ]));
});
