import { CORE_ABILITY_SCORES } from '@/lib/constants/abilities';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells/spells';
import {
    SPELL_COST_KEYS as COST_KEYS,
    SPELL_SAVE_ON_SUCCESS_KEYS,
    SPELL_TARGETING_KINDS,
    TEMPLATE_SHAPE_KEYS as SHAPE_KEYS,
} from '@/lib/constants/spells/spells';
import { defaultSpellForm } from '@/lib/utils/spells/model/form';
import type { SpellFormData } from '@/types/content/spells';

export type { SpellFormData };

export const getDefaultSpellFormData = defaultSpellForm;

/** The levels to pick from; a stored one above the system's highest stays listed */
export const spellLevelsUpTo = (max: number, current: number) => {
    const levels = Array.from({ length: max + 1 }, (_, i) => i);

    return current > max ? [...levels, current] : levels;
};

export const SPELL_LEVELS = spellLevelsUpTo(MAX_SPELL_LEVEL, 0);

export const SPELL_COST_KEYS = [...COST_KEYS];

export const TARGETING_KINDS = [...SPELL_TARGETING_KINDS];

export const TEMPLATE_SHAPE_KEYS = [...SHAPE_KEYS];

export const SAVE_ABILITY_KEYS = CORE_ABILITY_SCORES.map(({ key }) => key);

export const SAVE_ON_SUCCESS_KEYS = [...SPELL_SAVE_ON_SUCCESS_KEYS];

export const SPELL_RESOLUTION_KEYS = ['auto', 'save', 'attack'];

export const MAGIC_RESOLUTION_KEYS = ['auto', 'systemTest'];

/** A stored save stays among the checks of rules that offer none */
export const resolutionKeysOf = (
    magic: boolean,
    current: string,
    offers: (key: string) => boolean
) => {
    const keys = (magic ? MAGIC_RESOLUTION_KEYS : SPELL_RESOLUTION_KEYS).filter(
        offers
    );

    return current === 'save' && !keys.includes(current)
        ? [...keys, current]
        : keys;
};

export const spellCostKeysOf = (magic: boolean) =>
    magic ? SPELL_COST_KEYS.filter((k) => k !== 'long') : SPELL_COST_KEYS;

export const SPELL_SIDE_KEYS = ['enemy', 'ally', 'all'];

export const AREA_SIDE_KEYS = ['enemy', 'ally'];

export const DIE_SIDES = [4, 6, 8, 10, 12];
