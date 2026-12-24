import type { BuildRefs } from './resources';

import { systemServerOf } from '@/lib/server/systems/lookup';
import { itemSpellGrants } from '@/lib/utils/battle/participant/item-spell-grants';
import { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BranchLevel } from '@/lib/utils/skills/progression';
import type { BattleParticipantSpellcasting } from '@/types/battle';

const unique = (ids: string[]) => [...new Set(ids)];

const storedSpells = (raw: unknown): string[] =>
    Array.isArray(raw) ? raw.map((id) => String(id)).filter(Boolean) : [];

export async function characterSpellcasting(
    character: CharacterFromPrisma,
    refs: BuildRefs,
    context: CampaignSpellContext | undefined,
    rules: Ruleset
) {
    const { build, artifactRows, consumables } = refs;

    const picked = build?.selections;

    let knownSpells = storedSpells(character.knownSpells);

    let schoolMastery: Record<string, BranchLevel> = {};

    for (const load of systemServerOf(rules).participant?.learnedSpells ?? []) {
        const learned = await load({ character, knownSpells, context });

        knownSpells = learned.knownSpells;
        schoolMastery = { ...schoolMastery, ...learned.schoolMastery };
    }

    const items = itemSpellGrants({ artifactRows, consumables });

    const grants = [...(build?.spellGrants ?? []), ...items.grants];

    const spellcasting: BattleParticipantSpellcasting = {
        ...(build && {
            spellcastingAbility:
                build.spellcastingAbility as BattleParticipantSpellcasting['spellcastingAbility'],
        }),
        spellSlots: build?.slots ?? {},
        ...(ruleSystemOf(rules).spells && {
            slotSpells: unique([...knownSpells, ...(picked?.slotSpells ?? [])]),
        }),
        knownSpells: unique([
            ...knownSpells,
            ...(picked?.spells.map((s) => s.spellId) ?? []),
            ...grants.map(({ spellId }) => spellId),
        ]),
        ...(grants.length > 0 && { grants }),
        ...(picked &&
            Object.keys(picked.spellAbility).length > 0 && {
                abilityBySpell: picked.spellAbility,
            }),
    };

    return { schoolMastery, itemPools: items.pools, spellcasting };
}

export async function characterTalentGroups(
    character: CharacterFromPrisma,
    rules: Ruleset,
    context: CampaignSpellContext | undefined
) {
    const advancement = ruleSystemOf(rules).advancement;

    const talents = advancement?.talentsOf(character) ?? {};

    if (!advancement || Object.keys(talents).length === 0) return [];

    return advancement.talentGroups(
        talents,
        await loadFeatsById(character.campaignId, true, context?.featsById)
    );
}
