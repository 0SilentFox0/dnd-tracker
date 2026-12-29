import { Prisma } from '@prisma/client';

import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { dmIdsOf } from '@/lib/server/battles/store/dm-ids';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { weighingOf } from '@/lib/utils/battle/spell/pay/build';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { inventoryArtifactIds } from '@/lib/utils/items/resolve';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

type UnitRow = { id: string; raceId: string | null };

export interface BuildContextResult {
    campaignContext: CampaignSpellContext | undefined;
    racesById: Record<string, Prisma.RaceGetPayload<object> | null>;
}

function indexRaces<R extends { id: string; name: string }>(
    races: R[],
    uniqueRaceNames: string[],
    unitRaceIds: string[]
) {
    const racesByName: Record<string, R | null> = {};

    const racesById: Record<string, R | null> = {};

    for (const r of races) {
        if (uniqueRaceNames.includes(r.name)) racesByName[r.name] = r;

        if (unitRaceIds.includes(r.id)) racesById[r.id] = r;
    }
    for (const rn of uniqueRaceNames) {
        if (!(rn in racesByName)) racesByName[rn] = null;
    }
    for (const id of unitRaceIds) {
        if (!(id in racesById)) racesById[id] = null;
    }

    return { racesByName, racesById };
}

async function assembleCampaignContext({
    campaignId,
    characters,
    spells,
    batchArtifacts,
    racesByName,
    campaign,
    rules,
}: {
    campaignId: string;
    characters: CharacterFromPrisma[];
    spells: CampaignSpellContext['spells'];
    batchArtifacts: Prisma.ArtifactGetPayload<object>[];
    racesByName: CampaignSpellContext['racesByName'];
    campaign:
        | (Parameters<typeof dmIdsOf>[0] & {
              maxLevel?: number;
              gameMinutes?: number;
          })
        | null;
    rules: CampaignSpellContext['rules'];
}): Promise<CampaignSpellContext> {
    const artifactsById: Record<string, Prisma.ArtifactGetPayload<object>> = {};

    for (const a of batchArtifacts) artifactsById[a.id] = a;

    const campaignContext: CampaignSpellContext = {
        ext: {},
        spells,
        allSkills: [],
        racesByName,
        campaign: {
            maxLevel: campaign?.maxLevel ?? 20,
            gameMinutes: campaign?.gameMinutes,
            dmUserIds: dmIdsOf(campaign ?? {}),
        },
        rules,
        skillsById: {},
        artifactsById:
            Object.keys(artifactsById).length > 0 ? artifactsById : undefined,
    };

    for (const prepare of systemServerOf(campaignContext.rules).participant
        ?.prepareContext ?? [])
        await prepare(campaignId, campaignContext, { characters });

    return campaignContext;
}

/** Only skills referenced by characters and spell rows without descriptions (egress saving). */
export async function buildCampaignContextForStart(
    campaignId: string,
    characters: CharacterFromPrisma[],
    units: UnitRow[],
    /** `rules`: build as under rules the campaign does not have yet */
    opts: { rules?: Ruleset } = {}
): Promise<BuildContextResult> {
    const uniqueRaceNames = [
        ...new Set(characters.map((c) => c.race).filter(Boolean)),
    ];

    const unitRaceIds = [
        ...new Set(
            units.map((u) => u.raceId).filter((id): id is string => !!id)
        ),
    ];

    const raceFilters = [
        ...(uniqueRaceNames.length > 0
            ? [{ name: { in: uniqueRaceNames } }]
            : []),
        ...(unitRaceIds.length > 0 ? [{ id: { in: unitRaceIds } }] : []),
    ];

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: {
            maxLevel: true,
            rules: true,
            gameMinutes: true,
            dmUserId: true,
            members: {
                where: { role: CampaignRole.DM },
                select: { userId: true, role: true },
            },
        },
    });

    const rules = opts.rules ?? parseRules(campaign?.rules ?? {});

    const itemsEnabled = rules.items.enabled;

    const allArtifactIds = [
        ...new Set(
            characters.flatMap((c) =>
                inventoryArtifactIds(c.inventory, {
                    stash: itemsEnabled,
                    consumables: itemsEnabled,
                })
            )
        ),
    ];

    // the spells of the campaign serve the modules that teach a hero by group or list, and prices by weight
    const learnsFromList =
        !!systemServerOf(rules).participant?.learnedSpells?.length;

    const weighed = !!weighingOf(rules);

    const [races, spells, batchArtifacts] = await Promise.all([
        raceFilters.length > 0
            ? prisma.race.findMany({ where: { campaignId, OR: raceFilters } })
            : [],
        characters.length > 0 && (learnsFromList || weighed)
            ? prisma.spell.findMany({
                  where: { campaignId },
                  select: {
                      id: true,
                      level: true,
                      lists: true,
                      spellGroup: { select: { id: true } },
                      ...(weighed && { casting: true }),
                  },
              })
            : [],
        characters.length > 0 && allArtifactIds.length > 0
            ? prisma.artifact.findMany({
                  where: { id: { in: allArtifactIds }, campaignId },
              })
            : [],
    ]);

    const { racesByName, racesById } = indexRaces(
        races,
        uniqueRaceNames,
        unitRaceIds
    );

    const campaignContext =
        characters.length > 0
            ? await assembleCampaignContext({
                  campaignId,
                  characters,
                  spells,
                  batchArtifacts,
                  racesByName,
                  campaign,
                  rules,
              })
            : undefined;

    return { campaignContext, racesById };
}
