import { type UnitCompact, unitCompact } from '@/lib/utils/units/compact';
import type { Unit, UnitSpellcasting, UnitStatblock } from '@/types/units';

/** Row of `GET …/units?rows=1`: what the card, the groups and the filters of the DM library read */
export type UnitListRow = Omit<UnitCompact, 'statblock'> &
    Pick<
        Unit,
        | 'strength'
        | 'dexterity'
        | 'constitution'
        | 'intelligence'
        | 'wisdom'
        | 'charisma'
        | 'proficiencyBonus'
        | 'maxHp'
        | 'armorClass'
        | 'initiative'
        | 'speed'
        | 'cr'
        | 'xp'
        | 'multiattack'
        | 'legendaryActions'
        | 'attacks'
        | 'immunities'
        | 'knownSpells'
        | 'abilitySummary'
        | 'characteristics'
    > & {
        statblock?: Pick<UnitStatblock, 'creatureType' | 'size'> & {
            senses?: { passivePerception?: number };
        };
        spellcasting?: Pick<UnitSpellcasting, 'ability' | 'dc' | 'attackBonus'> & {
            spells?: { spellId: string }[];
        };
    };

export function unitListRow(unit: Unit): UnitListRow {
    const { creatureType, size, senses } = unit.statblock ?? {};

    const casting = unit.spellcasting;

    return {
        ...unitCompact(unit),
        strength: unit.strength,
        dexterity: unit.dexterity,
        constitution: unit.constitution,
        intelligence: unit.intelligence,
        wisdom: unit.wisdom,
        charisma: unit.charisma,
        proficiencyBonus: unit.proficiencyBonus,
        maxHp: unit.maxHp,
        armorClass: unit.armorClass,
        initiative: unit.initiative,
        speed: unit.speed,
        cr: unit.cr,
        xp: unit.xp,
        multiattack: unit.multiattack,
        legendaryActions: unit.legendaryActions,
        attacks: unit.attacks,
        immunities: unit.immunities,
        knownSpells: unit.knownSpells,
        abilitySummary: unit.abilitySummary,
        characteristics: unit.characteristics,
        statblock: {
            creatureType,
            size,
            ...(senses?.passivePerception !== undefined && {
                senses: { passivePerception: senses.passivePerception },
            }),
        },
        ...(casting && {
            spellcasting: {
                ability: casting.ability,
                dc: casting.dc,
                attackBonus: casting.attackBonus,
                spells: casting.spells?.map(({ spellId }) => ({ spellId })),
            },
        }),
    };
}
