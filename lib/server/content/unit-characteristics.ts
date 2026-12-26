import 'server-only';
import { parseSystemData } from '@/lib/server/characters/core/input/system-fields';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { withForeignCharacteristics } from '@/lib/utils/rules/systems/columns/foreign-characteristics';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { SystemData } from '@/lib/utils/rules/systems/slot';

export const ownUnitCharacteristics = (
    rules: Ruleset,
    given: SystemData | undefined
): SystemData | undefined =>
    given && ruleSystemOf(rules).characteristics.persisted
        ? parseSystemData(rules, given, 'unitCharacteristics')
        : undefined;

/** `characteristics` of a new unit: own values validated by the base, the keys it does not know as they came */
export const newUnitCharacteristics = (
    rules: Ruleset,
    given: SystemData | undefined
): SystemData | undefined =>
    withForeignCharacteristics(ruleSystemOf(rules), {
        own: ownUnitCharacteristics(rules, given),
        given,
    });
