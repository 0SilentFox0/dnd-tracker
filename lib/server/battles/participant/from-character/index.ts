import { equipmentGearOf } from './attacks';
import { type BuildPreloaded, loadCharacterBuildRefs } from './resources';
import { characterSpellcasting, characterTalentGroups } from './spells';
import { assembleParticipant } from './stats';

import { type ParticipantSide } from '@/lib/constants/battle';
import { bakePassives } from '@/lib/utils/abilities/build/bake';
import { resolveLimitFormulas } from '@/lib/utils/abilities/build/limit-formulas';
import { runParticipantParts } from '@/lib/utils/battle/participant/parts';
import { proficiencyOf } from '@/lib/utils/battle/saves/access';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { applyClassArmor } from '@/lib/utils/characters/classes/armor-class';
import {
    applyCharacterResources,
    storedCharacterState,
} from '@/lib/utils/characters/resources/battle';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withColumnView } from '@/lib/utils/rules/systems/column-view';
import type { BattleParticipant } from '@/types/battle';

export { equipmentGearOf };

function finalizeCharacter(
    participant: BattleParticipant,
    character: CharacterFromPrisma,
    classMode: boolean,
    spellcastingAbility: string | null | undefined,
    rules: Ruleset
): BattleParticipant {
    const system = ruleSystemOf(rules);

    const baked = bakePassives(
        runParticipantParts(system.participant?.fromCharacter, participant, {
            row: character,
            rules,
            refs: {},
        })
    );

    const armored = proficiencyOf(rules).withGranted(
        resolveLimitFormulas(classMode ? applyClassArmor(baked) : baked)
    );

    // DC and spell bonus come from the ability with racial/artifact bonuses, so after baking
    const spell =
        system.magic.spellcasting?.({
            level: character.level,
            ability: spellcastingAbility,
            scores: armored.abilities,
            rules,
        }) ?? null;

    const ready = {
        ...armored,
        spellcasting: {
            ...armored.spellcasting,
            spellSaveDC: spell?.saveDC,
            spellAttackBonus: spell?.attackBonus,
        },
    };

    return applyCharacterResources(
        ready,
        storedCharacterState(character, rules),
        rules
    );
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

    const proficiencyBonus =
        ruleSystemOf(rules).progression.proficiency?.(character.level, rules) ??
        0;

    const spell = await characterSpellcasting(
        character,
        refs,
        proficiencyBonus,
        context,
        rules
    );

    const choiceGroups = [
        ...(spell.selections?.groups ?? []),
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
        proficiencyBonus,
        battleId,
        side,
        gameMinutes: context?.campaign.gameMinutes,
        instanceNumber,
    });

    return finalizeCharacter(
        participant,
        character,
        !!refs.resolvedClasses,
        spell.spellcastingAbility,
        rules
    );
}
