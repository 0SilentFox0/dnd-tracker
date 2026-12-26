import { describe, expect, it } from 'vitest';

import type { Translator } from '@/lib/i18n/translate/translator';
import { classSummaryText } from '@/systems/d20/rules/classes/reference/reference';
import { summarize } from '@/systems/d20/rules/classes/reference/summary';

const t = ((key: string, params?: Record<string, unknown>) =>
    params ? `${key}|${String(params.list)}` : key) as unknown as Translator;

describe('class summary text', () => {
    it('translates skill keys and keeps free text of the list', () => {
        const text = classSummaryText(t, {
            key: 'skills',
            params: { count: 2, list: 'animalHandling, My skill' },
        });

        expect(text).toBe(
            'reference.summary.skills|gameTerms.dndSkills.animalHandling, My skill'
        );
    });

    it('drops markdown marks from a short description', () => {
        expect(summarize('**Grip.** Hold *tight*')).toBe('Grip. Hold tight');
    });
});
