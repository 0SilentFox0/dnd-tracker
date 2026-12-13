import { describe, expect, it } from 'vitest';

import { backgroundCatalogStats } from '@/lib/utils/backgrounds/catalog-stats';

const choice = { id: 'c' } as never;

describe('backgroundCatalogStats', () => {
    it('sums choices and counts distinct granted skills', () => {
        expect(
            backgroundCatalogStats([
                {
                    choices: [choice, choice],
                    skillProficiencies: ['Arcana', 'History'],
                },
                { choices: [choice], skillProficiencies: ['History'] },
            ])
        ).toEqual({ backgrounds: 2, choices: 3, skills: 2 });
    });

    it('handles an empty list', () => {
        expect(backgroundCatalogStats([])).toEqual({
            backgrounds: 0,
            choices: 0,
            skills: 0,
        });
    });
});
