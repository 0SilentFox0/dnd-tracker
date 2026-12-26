import { describe, expect, it } from 'vitest';

import { loadMessages } from '@/lib/i18n/scopes/messages';
import { mergedInto } from '@/lib/utils/rules/systems/meta';

describe('module namespace merge', () => {
    it('mergedInto lists the module namespaces of a core namespace', () => {
        expect(mergedInto('abilityRegistry')).toContain('wfrpRegistry');
        expect(mergedInto('common')).toEqual([]);
    });

    it.each(['uk', 'en'] as const)(
        '%s: a module namespace lands in its target and not under its own key',
        async (locale) => {
            const messages = await loadMessages(locale, [
                'abilityRegistry',
                'wfrpRegistry',
            ]);

            expect(messages).not.toHaveProperty('wfrpRegistry');
            expect(messages).toHaveProperty([
                'abilityRegistry',
                'effects',
                'wfrpArmour',
                'label',
            ]);
            expect(messages).toHaveProperty([
                'abilityRegistry',
                'effects',
                'dealDamage',
            ]);
        }
    );

    it('without the module namespace the core stays free of its keys', async () => {
        const messages = await loadMessages('en', ['abilityRegistry']);

        expect(messages).not.toHaveProperty([
            'abilityRegistry',
            'effects',
            'wfrpArmour',
        ]);
    });
});
