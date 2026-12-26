import { describe, expect, it } from 'vitest';

import type { Ability } from '@/lib/utils/abilities/schema';
import { summarizeDraft } from '@/lib/utils/abilities/summary';

const ability = {
    id: 'a',
    name: 'Second Wind',
    trigger: { on: 'action' },
    effects: [],
    limits: { perRest: { rest: 'long', uses: { scale: 'second-wind-uses' } } },
} as unknown as Ability;

const expr = (summary: ReturnType<typeof summarizeDraft>) =>
    summary.limits[0]?.params?.expr;

describe('summarizeDraft with class columns', () => {
    it('names a referenced column instead of its id', () => {
        const summary = summarizeDraft(ability, [
            { key: 'second-wind-uses', label: 'Second Wind uses' },
        ]);

        expect(expr(summary)).toBe('[Second Wind uses]');
    });

    it('keeps the id of a column the class does not have', () => {
        expect(expr(summarizeDraft(ability, []))).toBe('[second-wind-uses]');
    });
});
