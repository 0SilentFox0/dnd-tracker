import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { exampleOf } from '@/lib/constants/import-aliases';
import { CAREERS_IMPORT } from '@/systems/wfrpcareers/rules/public';
import { careerClassReader } from '@/systems/wfrpcreation/server/draft/starting-kit';

vi.unmock('@/lib/i18n/translate/translator');
vi.mock('@/lib/db', () => ({ prisma: {} }));

describe('careerClassReader', () => {
    it.each(['uk', 'en'] as const)(
        'knows the classes the %s import example teaches',
        async (locale) => {
            const classOf = await careerClassReader();

            expect(
                exampleOf(locale, CAREERS_IMPORT, 'class').map((name) =>
                    classOf(name)
                )
            ).toEqual(['warrior', 'ranger']);
        }
    );
});
