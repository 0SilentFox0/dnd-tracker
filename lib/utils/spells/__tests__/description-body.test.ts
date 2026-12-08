import { describe, expect, it } from 'vitest';

import { spellDescriptionBody, spellHeaderFacts } from '../description-body';

const BODY = 'Protective frost.\n\n**_Sensory Effect._** Rime.';

describe('spellDescriptionBody', () => {
    it('strips the English imported header line', () => {
        const head =
            'Level 1 Abjuration · Casting Time: Action · Range: Self · Components: V, S, M (a cup of water) · Duration: 1 hour · Classes: Warlock';

        expect(spellDescriptionBody(`${head}\n\n${BODY}`)).toBe(BODY);
    });

    it('strips the translated header line', () => {
        const head =
            'Рівень 1, Відкидання · Час накладання: дія · Дистанція: на себе · Компоненти: В, С, М (чашка води) · Тривалість: 1 година · Класи: Чорнокнижник';

        expect(spellDescriptionBody(`${head}\n\n${BODY}`)).toBe(BODY);
    });

    it('strips the cantrip header', () => {
        const head =
            'Transmutation Cantrip · Casting Time: Action · Range: 10 feet · Components: V, S · Duration: Instantaneous · Classes: Bard';

        expect(spellDescriptionBody(`${head}\n\n${BODY}`)).toBe(BODY);
    });

    it('keeps hand-written descriptions untouched', () => {
        expect(spellDescriptionBody('Fire · hot: yes\n\nBoom.')).toBe(
            'Fire · hot: yes\n\nBoom.'
        );
        expect(spellDescriptionBody('')).toBe('');
    });
});

describe('spellHeaderFacts', () => {
    const head =
        'Level 1 Abjuration · Casting Time: Action · Range: Self · Components: V, S, M (a cup of water) · Duration: 1 hour · Classes: Warlock, Wizard';

    it('reads the imported header positionally', () => {
        expect(spellHeaderFacts(`${head}\n\nBody.`)).toEqual({
            school: 'Level 1 Abjuration',
            time: 'Action',
            range: 'Self',
            components: 'V, S, M (a cup of water)',
            duration: '1 hour',
            classes: ['Warlock', 'Wizard'],
        });
    });

    it('reads a translated header', () => {
        const uk =
            'Рівень 1, Відкидання · Час накладання: дія · Дистанція: на себе · Компоненти: В, С · Тривалість: 1 година';

        expect(spellHeaderFacts(uk)).toMatchObject({ time: 'дія', duration: '1 година', classes: [] });
    });

    it('returns null for hand-written descriptions', () => {
        expect(spellHeaderFacts('Fire · hot: yes\n\nBoom.')).toBeNull();
        expect(spellHeaderFacts('')).toBeNull();
    });
});

describe('spellHeaderFacts with a part that has no label', () => {
    it('keeps the whole value instead of dropping its first character', () => {
        const head =
            'Level 1 Abjuration · Casting Time: Action · Range: Self · Components: V, S · Duration: 1 hour · Wizard';

        expect(spellHeaderFacts(head)?.classes).toEqual(['Wizard']);
    });
});
