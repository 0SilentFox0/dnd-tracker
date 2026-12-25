import { type UnitCompact, unitCompact } from '@/lib/utils/units/compact';
import type { Unit, UnitSpellcasting, UnitStatblock } from '@/types/units';

type EditorOnly =
    | 'abilities'
    | 'abilityIssues'
    | 'campaignId'
    | 'gridSize'
    | 'legendaryResistances'
    | 'minTargets'
    | 'maxTargets'
    | 'saveProficiencies'
    | 'statblock'
    | 'spellcasting';

/** Row of `GET …/units?rows=1`: what the card, the groups and the filters of the DM library read */
export type UnitListRow = Omit<UnitCompact, 'statblock'> &
    Omit<Unit, EditorOnly> & {
        statblock?: Pick<UnitStatblock, 'creatureType' | 'size'> & {
            senses?: { passivePerception?: number };
        };
        spellcasting?: Pick<UnitSpellcasting, 'ability' | 'dc' | 'attackBonus'> & {
            spells?: { spellId: string }[];
        };
    };

export function unitListRow(unit: Unit): UnitListRow {
    const {
        abilities: _,
        abilityIssues: __,
        campaignId: ___,
        gridSize: ____,
        legendaryResistances: _______,
        saveProficiencies: ________,
        minTargets: _____,
        maxTargets: ______,
        statblock,
        spellcasting,
        ...shown
    } = unit;

    const { creatureType, size, senses } = statblock ?? {};

    return {
        ...shown,
        ...unitCompact(unit),
        statblock: {
            creatureType,
            size,
            ...(senses?.passivePerception !== undefined && {
                senses: { passivePerception: senses.passivePerception },
            }),
        },
        ...(spellcasting && {
            spellcasting: {
                ability: spellcasting.ability,
                dc: spellcasting.dc,
                attackBonus: spellcasting.attackBonus,
                spells: spellcasting.spells?.map(({ spellId }) => ({
                    spellId,
                })),
            },
        }),
    };
}
