import type { AbilityModule } from '@/lib/utils/abilities/registry/install';
import { DEATHSAVES_FLAG_ROWS } from '@/systems/deathsaves/rules/ability-flag-rows';
import { DEATHSAVES_MODULE_EFFECT_ROWS } from '@/systems/deathsaves/rules/ability-module-effect-rows';

export const DEATHSAVES_ABILITY_MODULE: AbilityModule = {
    flagRows: DEATHSAVES_FLAG_ROWS,
    moduleEffectRows: DEATHSAVES_MODULE_EFFECT_ROWS,
};
