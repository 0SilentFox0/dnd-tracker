import { describe, expect, it } from 'vitest';

import { questProgress } from '@/lib/utils/quests/progress';

describe('questProgress', () => {
    it('ignores failed objectives so 100% stays reachable', () => {
        expect(
            questProgress([
                { completed: true },
                { completed: false, failed: true },
            ])
        ).toEqual({ done: 1, total: 1, ratio: 1 });
    });

    it('is 0/0 when everything failed or empty', () => {
        expect(questProgress([{ completed: false, failed: true }])).toEqual({
            done: 0,
            total: 0,
            ratio: 0,
        });
        expect(questProgress([]).ratio).toBe(0);
    });
});
