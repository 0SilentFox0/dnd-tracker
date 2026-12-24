import type { Prisma } from '@prisma/client';

import { loadHeroBuild } from './hero-build';

import { prisma } from '@/lib/db';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { inventoryArtifactIds } from '@/lib/utils/items/resolve';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withColumnView } from '@/lib/utils/rules/systems/column-view';
import type { HeroBuild } from '@/lib/utils/rules/systems/types';

export interface CharacterContext {
    context: CampaignSpellContext;
    race: Prisma.RaceGetPayload<object> | null;
    tree: Prisma.SkillTreeGetPayload<object> | null;
    progress: unknown;
    /** null = the system has no hero build */
    build: HeroBuild | null;
}

function indexArtifacts(
    artifacts: Prisma.ArtifactGetPayload<object>[]
): NonNullable<CampaignSpellContext['artifactsById']> {
    return Object.fromEntries(artifacts.map((a) => [a.id, a]));
}

export async function loadCharacterContext(
    character: CharacterFromPrisma,
    settings: { maxLevel: number; rules: Ruleset }
): Promise<CharacterContext> {
    const { campaignId, race: raceName } = character;

    const { maxLevel, rules } = settings;

    const system = ruleSystemOf(rules);

    const artifactIds = inventoryArtifactIds(character.inventory, {
        stash: rules.items.enabled,
        consumables: rules.items.enabled,
    });

    const loaders = systemServerOf(rules).participant?.characterContext ?? [];

    const [campaign, artifacts] = await Promise.all([
        prisma.campaign.findUnique({
            where: { id: campaignId },
            select: {
                gameMinutes: true,
                races: { where: { name: raceName }, take: 1 },
                ...(Object.assign(
                    {},
                    ...loaders.map((l) => l.select?.(character))
                ) as Record<never, never>),
            },
        }),
        artifactIds.length > 0
            ? prisma.artifact.findMany({
                  where: { id: { in: artifactIds }, campaignId },
              })
            : [],
    ]);

    const race = campaign?.races[0] ?? null;

    const contributions = await Promise.all(
        loaders.map((l) =>
            l.load({
                character,
                campaignId,
                campaign,
                artifacts: artifacts as Record<string, unknown>[],
            })
        )
    );

    const skills = contributions.flatMap((c) => c.skills ?? []);

    const personalId = character.personalSkillId?.trim();

    // A campaign without the skill-trees module still shows a stored personal skill on the sheet
    if (personalId && !skills.some((s) => s.id === personalId)) {
        const personal = await prisma.skill.findFirst({
            where: { id: personalId, campaignId },
        });

        if (personal) skills.push(personal);
    }

    const tree = (contributions.find((c) => c.tree !== undefined)?.tree ??
        null) as CharacterContext['tree'];

    const progress = contributions.find((c) => c.progress !== undefined)?.progress;

    const hero = await loadHeroBuild({
        character: withColumnView(character, system),
        race,
        rules,
    });

    const hasTalents =
        Object.keys(system.advancement?.talentsOf(character) ?? {}).length > 0;

    const featsById = hasTalents
        ? await loadFeatsById(campaignId, true)
        : hero?.refs.featsById;

    const artifactsById = indexArtifacts(artifacts);

    return {
        race,
        tree,
        progress,
        build: hero?.build ?? null,
        context: {
            ext: Object.assign({}, ...contributions.map((c) => c.ext)),
            spells: contributions.flatMap((c) => c.spells ?? []),
            allSkills: skills,
            racesByName: { [raceName]: race },
            campaign: { maxLevel, gameMinutes: campaign?.gameMinutes },
            rules,
            skillsById: Object.fromEntries(skills.map((s) => [s.id, s])),
            artifactsById,
            featsById: featsById ?? {},
            backgroundsById: hero?.refs.backgroundsById ?? {},
            ...(hero &&
                classesEnabled(rules) && {
                    classesById: hero.refs.classesById,
                }),
        },
    };
}
