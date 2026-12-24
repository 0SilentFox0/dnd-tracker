import { describe, expect, it } from 'vitest';

import { spellCastErrors, spellEffectErrors } from '../effect-errors';

import { defaultSpellForm } from '@/lib/utils/spells/model/form';

describe('spellCastErrors', () => {
    it('is empty for a new spell', () => {
        const { targeting, resolution } = defaultSpellForm();

        expect(spellCastErrors({ targeting, resolution })).toEqual({});
    });

    it('names an unfinished effect of a zone trigger by its editor path', () => {
        const errors = spellCastErrors({
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 20,
                side: 'enemy',
                maxTargets: 5,
                zone: { rounds: 3, onEnter: { effects: [{ kind: 'damage' }] } },
            },
            resolution: { kind: 'auto' },
        });

        expect(
            Object.keys(errors).filter((path) =>
                path.startsWith('targeting.zone.onEnter.effects.0')
            )
        ).not.toEqual([]);
    });

    it('names a wrong resolution', () => {
        const errors = spellCastErrors({
            targeting: defaultSpellForm().targeting,
            resolution: { kind: 'save', ability: 'luck', onSuccess: 'half' },
        });

        expect(Object.keys(errors)).toEqual(['resolution.ability']);
    });
});

describe('spellEffectErrors', () => {
    it('keeps the index of the effect in the path', () => {
        expect(
            Object.keys(spellEffectErrors([{ kind: 'nothing' }]))[0]
        ).toMatch(/^effects\.0/);
    });
});
