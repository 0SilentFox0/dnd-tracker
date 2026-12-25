import { UNIT_SPELL_SLOTS } from '@/lib/constants/battle-balance';
import {
    bestMentalAbility,
    readSaveProficiencies,
    spellGrantFields,
    spellPoolKey,
} from '@/lib/utils/battle/kit';
import { fromJson } from '@/lib/utils/common/json';
import type {
    ParticipantPart,
    UnitPartRow,
} from '@/lib/utils/rules/systems/types';
import { isStatblockUnit } from '@/systems/d20/rules/participant/unit-statblock';
import type { BattleParticipant } from '@/types/battle';
import type { Unit } from '@/types/units';

/** A statblock casts by its own entries: a spell limited per battle draws on a pool of its own */
function monsterSpellcasting(p: BattleParticipant, unit: UnitPartRow) {
    const config = fromJson<NonNullable<Unit['spellcasting']>>(
        unit.spellcasting ?? { spells: [] }
    );

    const spells = Array.isArray(config.spells) ? config.spells : [];

    const knownSpells = [
        ...new Set([
            ...p.spellcasting.knownSpells,
            ...spells.map((grant) => grant.spellId),
        ]),
    ];

    const configured = new Set(spells.map((grant) => grant.spellId));

    const grants = [
        ...spells.map((grant) => ({
            spellId: grant.spellId,
            ...(grant.perBattle !== undefined && {
                pool: spellPoolKey(grant.spellId),
                cost: 1,
            }),
            ...spellGrantFields({
                castLevel: grant.castLevel,
                dc: grant.dc,
                attackBonus: grant.attackBonus,
            }),
            ...(grant.legendaryOnly && { legendaryOnly: true as const }),
        })),
        ...knownSpells
            .filter((id) => !configured.has(id))
            .map((spellId) => ({ spellId })),
    ];

    const pools = Object.fromEntries(
        spells.flatMap((grant) =>
            grant.perBattle === undefined
                ? []
                : [
                      [
                          spellPoolKey(grant.spellId),
                          {
                              label: grant.spellId,
                              max: grant.perBattle,
                              rest: null,
                              ...(grant.recharge !== undefined && {
                                  recharge: grant.recharge,
                              }),
                          },
                      ],
                  ]
        )
    );

    return {
        pools,
        spellcasting: {
            ...p.spellcasting,
            spellcastingAbility: config.ability ?? bestMentalAbility(unit),
            spellAttackBonus: config.attackBonus,
            knownSpells,
            ...(grants.length > 0 && { grants }),
        },
    };
}

function legendaryOf(unit: UnitPartRow) {
    const lairResistances = (unit.statblock as Unit['statblock'] | null)
        ?.lairResistances;

    const legendary =
        unit.legendaryActions > 0 ||
        unit.legendaryResistances > 0 ||
        (lairResistances ?? 0) > 0;

    return {
        ...(legendary && {
            legendary: {
                actions: unit.legendaryActions,
                actionsLeft: unit.legendaryActions,
                resistLeft: unit.legendaryResistances,
            },
        }),
        ...(lairResistances !== undefined && { lairResistances }),
    };
}

/** What a creature of d20 has beyond health, size and actions: saves, legendary numbers and magic */
export const d20UnitCaster: ParticipantPart<UnitPartRow> = (p, { row }) => {
    if (!isStatblockUnit(row))
        return {
            ...p,
            spellcasting: {
                ...p.spellcasting,
                spellSlots: {
                    universal: {
                        max: UNIT_SPELL_SLOTS,
                        current: UNIT_SPELL_SLOTS,
                    },
                },
            },
        };

    const { spellcasting, pools } = monsterSpellcasting(p, row);

    const saveProficiencies = readSaveProficiencies(row.saveProficiencies);

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...(saveProficiencies.length > 0 && { saveProficiencies }),
        },
        spellcasting,
        battleData: {
            ...p.battleData,
            ...legendaryOf(row),
            ...(Object.keys(pools).length > 0 && { pools }),
        },
    };
};
