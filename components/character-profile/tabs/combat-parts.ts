import type { SystemUi } from '@/components/systems/types';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type { CharacterSheet } from '@/types/characters/sheet';

/** What fills the combat tab of a hero; nothing means the sheet has no such tab */
export function combatParts(
    sheet: CharacterSheet,
    system: RuleSystemDefinition,
    ui: Pick<SystemUi, 'sheet'>
) {
    const armor =
        (statColumnsOf(system).has('armorClass') && sheet.armorClass) || null;

    const defense =
        !!armor ||
        system.attacks ||
        !!ui.sheet?.combatRows?.length ||
        sheet.immunities.length > 0;

    const state =
        !!sheet.rest && (!!ui.sheet?.stateRows?.length || sheet.rest.dead);

    return { armor, defense, state, any: defense || state };
}
