import { describe, expect, it } from 'vitest';

import { featEffectIssue } from '../feat-effects';

describe('featEffectIssue', () => {
    it('accepts a wfrpReroll', () => {
        expect(
            featEffectIssue({
                kind: 'wfrpReroll',
                on: 'critInflicted',
                mode: 'keepBetter',
            })
        ).toBeNull();
    });

    it('lists the allowed kinds for an unknown one', () => {
        const issue = featEffectIssue({ kind: 'damageBonus', flat: 1 });

        expect(issue).toContain('damageBonus');
        expect(issue).toContain('wfrpReroll');
        expect(issue).toContain('wfrpTestMod');
    });

    it('rejects an unknown situation and accepts a known one', () => {
        expect(
            featEffectIssue({
                kind: 'wfrpTestMod',
                test: 'cool',
                advantage: 'advantage',
                when: 'nope',
            })
        ).toContain('when');
        expect(
            featEffectIssue({
                kind: 'wfrpTestMod',
                test: 'cool',
                advantage: 'advantage',
                when: 'fear',
            })
        ).toBeNull();
    });
});
