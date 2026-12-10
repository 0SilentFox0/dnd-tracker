import { cond, type Override, sizedTo, strike } from './monster-action-helpers';

const web = (immune: string[]) =>
    cond('restrained', 99, {
        breakable: { ac: 10, hp: 5, vulnerable: ['fire'], immune },
    });

export const RESTRAINT_OVERRIDES: Record<string, Override> = {
    'srd-2024_giant-spider_web': {
        spellEffects: [web(['poison', 'psychic'])],
    },
    'srd-2024_ettercap_web-strand': {
        filter: sizedTo('large'),
        spellEffects: [web(['bludgeoning', 'poison', 'psychic'])],
    },
    'srd-2024_erinyes_entangling-rope': {
        spellEffects: [
            strike('force'),
            cond('restrained', 99, {
                breakable: { ac: 20, hp: 90, immune: ['poison', 'psychic'] },
                endsOn: 'sourceDown',
            }),
        ],
    },
};
