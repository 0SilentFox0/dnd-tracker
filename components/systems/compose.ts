import type { OwnSlotPool, SystemUi, UnitFact } from './types';

import {
    type Addon,
    composeParts,
} from '@/lib/utils/rules/systems/composition/compose';
import type { HeroClassMode } from '@/types/characters/hero-classes';

export const useNoOwnPools = (): OwnSlotPool[] => [];

export const useNoOwnSlotLabel = (): undefined => undefined;

export const useNoUnitFacts = (): UnitFact[] => [];

export const useNoSkillCount = (): number => 0;

const NO_CLASS_MODE: HeroClassMode = {
    entriesOf: () => [],
    enabled: false,
    classes: [],
    byId: {},
    pending: false,
};

export const useNoClassMode = (): HeroClassMode => NO_CLASS_MODE;

export const composeUi = (
    base: SystemUi,
    addons: readonly Addon<SystemUi>[]
): SystemUi => {
    const ui = composeParts(base, addons, {
        dictionaries: [
            'rulesSections',
            'rulesItems',
            'rulesTails',
            'dmPages',
            'fx.badges',
            'uiIcons',
        ],
    });

    return ui.races ? ui : { ...ui, races: { useSkillCount: useNoSkillCount } };
};
