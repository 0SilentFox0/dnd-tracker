import type { AbilityModule } from '@/lib/utils/abilities/registry/install';
import { DEATHSAVES_MODULE_EFFECT_ROWS } from '@/systems/deathsaves/rules/ability-module-effect-rows';

export const DEATHSAVES_ABILITY_MODULE: AbilityModule = {
    moduleEffectRows: DEATHSAVES_MODULE_EFFECT_ROWS,
};
