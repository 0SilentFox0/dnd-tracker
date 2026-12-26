import type { Spell } from '@/types/content/spells';

export const spell = (over: Partial<Spell> = {}): Spell =>
    ({
        id: 's1',
        name: 'Bolt',
        level: 1,
        description: null,
        groupId: null,
        icon: null,
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [{ kind: 'note', text: 'x' }],
        raceModifiers: [],
        ...over,
    }) as Spell;

export const NS = [
    'common',
    'spells',
    'gameTerms',
    'abilities',
    'abilityRegistry',
] as const;
