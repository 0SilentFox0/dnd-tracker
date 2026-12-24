import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const getTranslator = async (locale: 'uk' | 'en') =>
    (
        await vi.importActual<typeof import('@/lib/i18n/translator')>(
            '@/lib/i18n/translator'
        )
    ).getTranslator(locale);

const textOf = async (locale: 'uk' | 'en', data: Record<string, unknown>) => {
    const { key, params } = describeCharacterLog(
        { kind: 'career_set', data },
        WFRP_RULES
    );

    return (await getTranslator(locale))(key, params);
};

describe('journal line of a career change', () => {
    it('names the new career', async () => {
        const data = { careerId: 'k1', name: 'Dicer' };

        expect(await textOf('en', data)).toBe('🧭 Career assigned: Dicer');
        expect(await textOf('uk', data)).toBe("🧭 Кар'єра призначена: Dicer");
    });

    it('an undo names the career the hero is back to', async () => {
        const data = { careerId: 'k1', name: 'Highwayman', revert: true };

        expect(await textOf('en', data)).toBe(
            '↩ Career change undone, back to: Highwayman'
        );
        expect(await textOf('uk', data)).toBe(
            "↩ Відкат зміни кар'єри, знову: Highwayman"
        );
    });

    it.each([
        ['no career before', { revert: true }],
        ['a row written without the name', { careerId: 'k1', revert: true }],
    ])('an undo without a name leaves no gap: %s', async (_, data) => {
        expect(await textOf('en', data)).toBe('↩ Career change undone');
        expect(await textOf('uk', data)).toBe("↩ Відкат зміни кар'єри");
    });
});
