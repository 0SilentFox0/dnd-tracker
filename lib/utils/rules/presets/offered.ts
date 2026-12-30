import { RULE_PRESET_IDS, type RulePresetId } from './ids';

import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { metaOf } from '@/lib/utils/rules/systems/meta';

// Reads the system only: the lazy picker must not pull the rules schema and its texts
type Asked = { system: SystemSelection };

const ownsTurn = (rules: Asked) => !!ruleSystemOf(rules).combat.actionUses;

// the three-action sets would replace the base's own actions
const offersActions = (rules: Asked) =>
    ownsTurn(rules) && !ruleSystemOf(rules).combat.actionRules;

const spendsResource = (rules: Asked) => !!ruleSystemOf(rules).magic.resource;

export const PRESET_OFFERED: Record<RulePresetId, (rules: Asked) => boolean> = {
    threeActions: offersActions,
    manaThreeActions: (rules) => offersActions(rules) && spendsResource(rules),
    darkRoad: (rules) => ownsTurn(rules) && spendsResource(rules),
    fightingSpirit: (rules) =>
        ownsTurn(rules) &&
        !metaOf(rules.system.key)?.preset?.mechanics?.includes('courage'),
    windsMana: (rules) => !!ruleSystemOf(rules).magic.spellWeight,
};

export const offeredPresetIds = (rules: Asked): RulePresetId[] =>
    RULE_PRESET_IDS.filter((id) => PRESET_OFFERED[id](rules));
