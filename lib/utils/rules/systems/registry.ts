import { installModules } from './lookup';
import type { RuleSystemDefinition } from './types';

import {
    type AbilityModule,
    installAbilityModules,
} from '@/lib/utils/abilities/registry/install';
import type { ModuleEntry } from '@/lib/utils/rules/systems/composition/resolve';
// <systems:generated>
import { ARTIFACTSETS_MODULE } from '@/systems/artifactsets';
import { D20_MODULE } from '@/systems/d20';
import { D20_ABILITY_MODULE } from '@/systems/d20/rules/ability-install';
import { DEATHSAVES_MODULE } from '@/systems/deathsaves';
import { DEATHSAVES_ABILITY_MODULE } from '@/systems/deathsaves/rules/ability-install';
import { HEROSCALING_MODULE } from '@/systems/heroscaling';
import { INSPIRATION_MODULE } from '@/systems/inspiration';
import { LAIR_MODULE } from '@/systems/lair';
import { MORALE_MODULE } from '@/systems/morale';
import { MORALE_ABILITY_MODULE } from '@/systems/morale/rules/ability-install';
import { OFFHAND_MODULE } from '@/systems/offhand';
import { OPPORTUNITY_MODULE } from '@/systems/opportunity';
import { RETALIATION_MODULE } from '@/systems/retaliation';
import { RETALIATION_ABILITY_MODULE } from '@/systems/retaliation/rules/ability-install';
import { SKILLTREES_MODULE } from '@/systems/skilltrees';
import { WFRP_MODULE } from '@/systems/wfrp';
import { WFRP_ABILITY_MODULE } from '@/systems/wfrp/rules/ability-install';
import { WFRPCAREERS_MODULE } from '@/systems/wfrpcareers';
import { WFRPCORRUPTION_MODULE } from '@/systems/wfrpcorruption';
import { WFRPCREATION_MODULE } from '@/systems/wfrpcreation';
import { WFRPDOWNTIME_MODULE } from '@/systems/wfrpdowntime';
import { WFRPMAGIC_MODULE } from '@/systems/wfrpmagic';
import { WFRPPSYCHOLOGY_MODULE } from '@/systems/wfrppsychology';
// </systems:generated>

export const MODULES: Record<string, ModuleEntry<RuleSystemDefinition>> = {
    // <systems:generated>
    artifactsets: ARTIFACTSETS_MODULE,
    d20: D20_MODULE,
    deathsaves: DEATHSAVES_MODULE,
    heroscaling: HEROSCALING_MODULE,
    inspiration: INSPIRATION_MODULE,
    lair: LAIR_MODULE,
    morale: MORALE_MODULE,
    offhand: OFFHAND_MODULE,
    opportunity: OPPORTUNITY_MODULE,
    retaliation: RETALIATION_MODULE,
    skilltrees: SKILLTREES_MODULE,
    wfrp: WFRP_MODULE,
    wfrpcareers: WFRPCAREERS_MODULE,
    wfrpcorruption: WFRPCORRUPTION_MODULE,
    wfrpcreation: WFRPCREATION_MODULE,
    wfrpdowntime: WFRPDOWNTIME_MODULE,
    wfrpmagic: WFRPMAGIC_MODULE,
    wfrppsychology: WFRPPSYCHOLOGY_MODULE,
    // </systems:generated>
};

export const ABILITY_MODULES: Record<string, AbilityModule> = {
    // <systems:generated>
    d20: D20_ABILITY_MODULE,
    deathsaves: DEATHSAVES_ABILITY_MODULE,
    morale: MORALE_ABILITY_MODULE,
    retaliation: RETALIATION_ABILITY_MODULE,
    wfrp: WFRP_ABILITY_MODULE,
    // </systems:generated>
};

installModules(MODULES);
installAbilityModules(ABILITY_MODULES);
