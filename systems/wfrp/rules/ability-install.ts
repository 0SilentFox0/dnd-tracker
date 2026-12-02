import { type AbilityModule } from '@/lib/utils/battle/kit';
import { WFRP_EFFECT_ROWS } from '@/systems/wfrp/rules/ability-effect-rows';
import { WFRP_ABILITY_VARIABLES } from '@/systems/wfrp/rules/ability-variables';

export const WFRP_ABILITY_MODULE: AbilityModule = {
    effectRows: WFRP_EFFECT_ROWS,
    variables: WFRP_ABILITY_VARIABLES,
};
