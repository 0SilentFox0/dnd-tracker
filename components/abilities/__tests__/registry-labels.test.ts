import { describe, expect, it } from 'vitest';

import { localizeField } from '../fields/registry-labels';

import type { Translator } from '@/lib/i18n/translate/translator';

const translator = (texts: Record<string, string>) =>
    Object.assign((key: string) => texts[key] ?? key, {
        has: (key: string) => key in texts,
    }) as unknown as Translator;

describe('localizeField optionsKeyPrefix', () => {
    it('reads option labels from the given prefix instead of the owner set', () => {
        const tr = translator({
            'summary.effects.situations.begging': 'Begging',
            'effects.x.options.when.begging': 'ignored',
        });

        const field = localizeField(tr, translator({}), 'effects.x', {
            name: 'when',
            input: 'select',
            options: [{ value: 'begging' }],
            optionsKeyPrefix: 'summary.effects.situations',
        });

        expect(field.options?.[0].label).toBe('Begging');
    });
});

describe('localizeField stat options', () => {
    it('drops stats whose label is not loaded for the campaign composition', () => {
        const tr = translator({ 'stats.armor': 'Armor' });

        const field = localizeField(tr, translator({}), 'effects.modifyStat', {
            name: 'stat',
            input: 'select',
            options: [{ value: 'armor' }, { value: 'wfrpWs' }],
        });

        expect(field.options?.map((o) => o.value)).toEqual(['armor']);
    });
});
