import { describe, expect, it } from 'vitest';

import '@/lib/zod/locale';
import {
    defaultSpellForm,
    spellFormIssue,
} from '@/lib/utils/spells/model/form';

const form = (level: number) => ({
    ...defaultSpellForm(),
    name: 'Іскра',
    level,
});

describe('spellFormIssue: ranks of the system', () => {
    it('a tenth rank is over the default limit and within a wider one', () => {
        expect(spellFormIssue(form(10))?.params).toMatchObject({ maximum: 9 });
        expect(
            spellFormIssue(form(10), { spellRank: { min: 0, max: 10 } })
        ).toBeNull();
    });

    it('a rank below the system is told its minimum', () => {
        expect(
            spellFormIssue(form(0), { spellRank: { min: 1, max: 9 } })?.params
        ).toMatchObject({ minimum: 1 });
    });

    it('an unchanged stored rank stays saveable', () => {
        expect(spellFormIssue(form(10), undefined, { level: 10 })).toBeNull();
    });
});
