import { equipmentGearOf } from './attacks';
import {
    type BuildPreloaded,
    type BuildRefs,
    loadCharacterBuildRefs,
} from './resources';
import { characterSpellcasting, characterTalentGroups } from './spells';
import { assembleParticipant } from './stats';

import { type ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { bakePassives } from '@/lib/utils/abilities/build/bake';
import { resolveLimitFormulas } from '@/lib/utils/abilities/build/limit-formulas';
import { withScales } from '@/lib/utils/abilities/build/scales';
import { runParticipantParts } from '@/lib/utils/battle/participant/sources/parts';
import { proficiencyOf } from '@/lib/utils/battle/saves/access';
import {
    magicSpellIds,
    namedSpellIds,
    type SpellLevels,
    weighingOf,
    withMagicLayer,
} from '@/lib/utils/battle/spell/pay/build';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import {
    applyCharacterResources,
    storedCharacterState,
} from '@/lib/utils/characters/resources/battle';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import { SpellCastingTimeSchema } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

export { equipmentGearOf };

function finalizeCharacter(
    participant: BattleParticipant,
    character: CharacterFromPrisma,
    build: BuildRefs['build'],
    rules: Ruleset,
    spells: SpellFacts
): BattleParticipant {
    const system = ruleSystemOf(rules);

    const assembled = runParticipantParts(
        system.participant?.fromCharacter,
        participant,
        { row: character, rules, refs: {} }
    );

    const baked = bakePassives(
        withScales(assembled, character, rules, 'heroes')
    );

    const armored = proficiencyOf(rules).withGranted(
        resolveLimitFormulas(build?.finalize?.(baked) ?? baked)
    );

    // DC and spell bonus come from the ability with racial/artifact bonuses, so after baking
    const spell =
        system.magic.spellcasting?.({
            level: character.level,
            ability: build?.spellcastingAbility,
            scores: armored.abilities,
            rules,
        }) ?? null;

    const ready = spell
        ? {
              ...armored,
              spellcasting: {
                  ...armored.spellcasting,
                  spellSaveDC: spell.saveDC,
                  spellAttackBonus: spell.attackBonus,
              },
          }
        : armored;

    return applyCharacterResources(
        withMagicLayer(ready, {
            rules,
            stored: character.resources,
            ...spells,
        }),
        storedCharacterState(character, rules),
        rules
    );
}

interface SpellFacts {
    levels: SpellLevels;
    names: Record<string, string>;
    weights?: Record<string, number>;
    own?: ReadonlySet<string>;
}

type FactRow = {
    id: string;
    level: number;
    name?: string;
    casting?: unknown;
};

function factsOf(
    rows: FactRow[],
    rules: Ruleset,
    named: ReadonlySet<string>
): SpellFacts {
    const weighing = weighingOf(rules);

    return {
        ...(ruleSystemOf(rules).magic.ownPay && {
            own: new Set(
                rows
                    .filter((row) =>
                        ownPayOf(rules, {
                            id: row.id,
                            level: row.level,
                            casting: SpellCastingTimeSchema.safeParse(
                                row.casting
                            ).data,
                        })
                    )
                    .map((row) => row.id)
            ),
        }),
        levels: Object.fromEntries(rows.map(({ id, level }) => [id, level])),
        names: Object.fromEntries(
            rows.flatMap(({ id, name }) =>
                named.has(id) && name !== undefined ? [[id, name]] : []
            )
        ),
        ...(weighing && {
            weights: Object.fromEntries(
                rows.map(({ id, level, casting }) => [
                    id,
                    weighing.of(
                        {
                            level,
                            casting:
                                SpellCastingTimeSchema.safeParse(casting).data,
                        },
                        rules
                    ),
                ])
            ),
        }),
    };
}

async function loadSpells(
    campaignId: string,
    rules: Ruleset,
    knownSpells: readonly string[],
    stored: unknown,
    context: CampaignSpellContext | undefined
): Promise<SpellFacts> {
    const named = new Set(namedSpellIds(rules, knownSpells, stored));

    const ids = [
        ...new Set([...magicSpellIds(rules, knownSpells, stored), ...named]),
    ];

    if (ids.length === 0) return { levels: {}, names: {} };

    const weighed = !!weighingOf(rules);

    const readsCasting = weighed || !!ruleSystemOf(rules).magic.ownPay;

    // the start of a battle has read every spell of the campaign already
    const loaded =
        readsCasting &&
        named.size === 0 &&
        context?.spells.some((s) => 'casting' in s)
            ? context.spells.filter((s) => ids.includes(s.id))
            : undefined;

    const rows =
        loaded ??
        (await prisma.spell.findMany({
            where: { campaignId, id: { in: ids } },
            select: {
                id: true,
                level: true,
                name: true,
                ...(readsCasting && { casting: true }),
            },
        }));

    return factsOf(rows, rules, named);
}

export async function createBattleParticipantFromCharacter(
    row: CharacterFromPrisma,
    battleId: string,
    side: ParticipantSide,
    instanceNumber?: number,
    context?: CampaignSpellContext,
    preloaded?: BuildPreloaded
): Promise<BattleParticipant> {
    const rules = context?.rules ?? preloaded?.rules;

    if (!rules) throw new Error('Character participant needs campaign rules');

    const character = withColumnView(row, ruleSystemOf(rules));

    const refs = await loadCharacterBuildRefs(
        character,
        rules,
        context,
        preloaded
    );

    const spell = await characterSpellcasting(character, refs, context, rules);

    const choiceGroups = [
        ...(refs.build?.abilityGroups ?? []),
        ...(await characterTalentGroups(character, rules, context)),
    ];

    const participant = assembleParticipant({
        character,
        rules,
        refs,
        spell,
        equipmentGear: equipmentGearOf(
            character,
            refs.artifactRows,
            refs.artifactsById,
            rules
        ),
        choiceGroups,
        battleId,
        side,
        gameMinutes: context?.campaign.gameMinutes,
        dmUserIds: context?.campaign.dmUserIds,
        instanceNumber,
    });

    const spells = await loadSpells(
        character.campaignId,
        rules,
        [
            ...participant.spellcasting.knownSpells,
            ...(participant.spellcasting.slotSpells ?? []),
        ],
        character.resources,
        context
    );

    return finalizeCharacter(participant, character, refs.build, rules, spells);
}
