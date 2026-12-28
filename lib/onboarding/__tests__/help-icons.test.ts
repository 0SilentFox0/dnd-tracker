import { describe, expect, it } from 'vitest';

import { HELP_ICONS } from '@/lib/constants/platform/help-icons';
import { HELP_ARTICLES } from '@/lib/onboarding/help';

describe('help icons', () => {
    it('every article and section has a known icon', () => {
        for (const article of HELP_ARTICLES)
            for (const [at, { icon }] of [
                [article.slug, article] as const,
                ...article.sections.map(
                    (s, i) => [`${article.slug}.s${i}`, s] as const
                ),
            ])
                expect(HELP_ICONS[icon], at).toBeTypeOf('function');
    });
});
