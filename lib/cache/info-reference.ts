import type { Prisma } from '@prisma/client';

import { REFERENCE_REVALIDATE_SECONDS } from '@/lib/cache/reference-data';
import { cacheTags } from '@/lib/cache/tags';
import { versionedCache } from '@/lib/cache/versioned';
import { prisma } from '@/lib/db';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import { abilitySummary } from '@/lib/utils/abilities/summary';
import { parseSpellFx } from '@/lib/utils/battle/fx/spell-fx-schema';
import { targetingFacetKey } from '@/lib/utils/spells/model/labels';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import { spellRules } from '@/lib/utils/spells/to-book-spell';
import type {
    SkillForReference,
    SpellForReference,
} from '@/types/content/info-reference';

const SKILL_SELECT = {
    id: true,
    name: true,
    description: true,
    appearanceDescription: true,
    abilities: true,
    icon: true,
    image: true,
    mainSkill: { select: { id: true, name: true, icon: true, color: true } },
    grantedSpell: { select: { name: true } },
} satisfies Prisma.SkillSelect;

const SPELL_SELECT = {
    id: true,
    name: true,
    level: true,
    description: true,
    dice: true,
    cost: true,
    targeting: true,
    resolution: true,
    spellEffects: true,
    stackable: true,
    maxStacks: true,
    appearanceDescription: true,
    icon: true,
    fx: true,
    spellGroup: { select: { name: true } },
} satisfies Prisma.SpellSelect;

export interface InfoReference {
    skills: SkillForReference[];
    spells: SpellForReference[];
}

async function loadInfoReference(campaignId: string): Promise<InfoReference> {
    const [skills, spells] = await Promise.all([
        prisma.skill.findMany({
            where: { campaignId },
            select: SKILL_SELECT,
            orderBy: { createdAt: 'desc' },
        }),
        prisma.spell.findMany({
            where: { campaignId },
            select: SPELL_SELECT,
            orderBy: [{ level: 'asc' }, { name: 'asc' }],
        }),
    ]);

    return {
        skills: skills.map((s) => ({
            id: s.id,
            name: s.name,
            description: s.description,
            appearanceDescription: s.appearanceDescription ?? null,
            abilitySummary: abilitySummary('skill', s),
            mainSkillId: s.mainSkill?.id ?? null,
            mainSkillName: s.mainSkill?.name ?? null,
            mainSkillIcon: s.mainSkill?.icon ?? null,
            mainSkillColor: s.mainSkill?.color ?? null,
            grantedSpellName: s.grantedSpell?.name ?? null,
            icon: s.icon ?? null,
            image: s.image ?? null,
        })),
        spells: spells.map((s) => {
            const def = readSpellDefinition(s);

            return {
                id: s.id,
                name: s.name,
                level: s.level,
                targeting: def.targeting,
                facetKey: targetingFacetKey(def.targeting),
                cost: def.cost,
                resolution: def.resolution,
                dice: def.dice,
                description: s.description,
                effects: def.effects.map(describeEffect),
                appearanceDescription: s.appearanceDescription ?? null,
                groupName: s.spellGroup?.name ?? null,
                icon: s.icon ?? null,
                fx: parseSpellFx(s.fx),
                rules: spellRules(def),
            };
        }),
    };
}

export function getCachedInfoReference(
    campaignId: string
): Promise<InfoReference> {
    const tags = [
        cacheTags.skills(campaignId),
        cacheTags.mainSkills(campaignId),
        cacheTags.spells(campaignId),
    ];

    return versionedCache(
        campaignId,
        () => loadInfoReference(campaignId),
        ['info-reference-v6', campaignId],
        { tags, revalidate: REFERENCE_REVALIDATE_SECONDS }
    )();
}
