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
    type SpellLevels,
    withMagicLayer,
} from '@/lib/utils/battle/spell/pay/build';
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
import type { BattleParticipant } from '@/types/battle';

export { equipmentGearOf };

function finalizeCharacter(
    participant: BattleParticipant,
    character: CharacterFromPrisma,
    build: BuildRefs['build'],
    rules: Ruleset,
    levels: SpellLevels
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
        withMagicLayer(ready, { rules, stored: character.resources, levels }),
        storedCharacterState(character, rules),
        rules
    );
}

async function loadSpellLevels(
    campaignId: string,
    ids: string[]
): Promise<SpellLevels> {
    if (ids.length === 0) return {};

    const rows = await prisma.spell.findMany({
        where: { campaignId, id: { in: ids } },
        select: { id: true, level: true },
    });

    return Object.fromEntries(rows.map(({ id, level }) => [id, level]));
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

    const levels = await loadSpellLevels(
        character.campaignId,
        magicSpellIds(
            rules,
            participant.spellcasting.knownSpells,
            character.resources
        )
    );

    return finalizeCharacter(participant, character, refs.build, rules, levels);
}
