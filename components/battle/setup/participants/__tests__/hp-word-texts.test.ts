import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import en from '@/messages/en/battleSetup.json';
import uk from '@/messages/uk/battleSetup.json';

const at = (
    locale: 'uk' | 'en',
    key: 'autopick.hintFair' | 'participants.dprHelpBody',
    label: string
) =>
    createTranslator({
        locale,
        messages: { battleSetup: locale === 'uk' ? uk : en },
        namespace: 'battleSetup',
    })(key as never, { label } as never) as string;

describe('the word for hit points inside the setup texts', () => {
    it('stands as a named figure where it is not "HP"', () => {
        expect(at('uk', 'autopick.hintFair', 'Рани')).toContain(
            'масштабує «Рани» та'
        );
        expect(at('en', 'participants.dprHelpBody', 'Wounds')).toContain(
            'Wounds stands for health, KPI'
        );
    });

    it('leaves the d20 sentences as they were', () => {
        expect(at('uk', 'autopick.hintFair', 'HP')).toContain(
            'масштабує HP та'
        );
        expect(at('en', 'participants.dprHelpBody', 'HP')).toContain(
            'HP is hit points, KPI'
        );
    });
});
