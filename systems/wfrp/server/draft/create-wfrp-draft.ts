import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';

import { careerClassReader, startingKit } from './starting-kit';
import { wfrpDraftSchema } from './wfrp-draft-schema';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { CampaignRole } from '@/lib/constants/campaigns';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { EMPTY_INVENTORY } from '@/lib/server/characters/core/empty-inventory';
import { resolveCharacterOwner } from '@/lib/server/characters/core/resolve-character-owner';
import { mergeDraftGoals } from '@/lib/server/characters/draft-goals';
import { lockPlayerDrafts } from '@/lib/server/characters/draft-lock';
import { errorResponse,prisma } from '@/lib/server/systems/kit';
import { resolveAvatarForPersistence } from '@/lib/supabase/avatar-storage';
import { type CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/parse-body';
import { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import {
    type CanonCtx,
    isUsableProfile,
    planDraft,
    type StartingItem,
} from '@/systems/wfrp/rules/creation';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { parseProfile } from '@/systems/wfrp/rules/species/schema';
import { toCareerData } from '@/systems/wfrpcareers/server/content/row';
import { withStoredTalentStats } from '@/systems/wfrp/server/talent-stats';

type Campaign = CampaignAccessResult['campaign'];

export async function createWfrpDraft(
    request: Request,
    campaign: Campaign,
    access: CampaignAccessResult
): Promise<NextResponse> {
    const creation = ruleSystemOf(campaign.rules).creation;

    if (!creation)
        return errorResponse(API_ERRORS.SYSTEM_DRAFTS_UNSUPPORTED, 409);

    const campaignId = campaign.id;

    const data = await parseBody(wfrpDraftSchema, request, undefined, {
        maxBytes: BODY_LIMITS.inlineImage,
    });

    if (data instanceof NextResponse) return data;

    if (data.owner && !access.isDM)
        return errorResponse(API_ERRORS.DM_ONLY, 403);

    const role =
        campaign.members.find((m) => m.userId === access.userId)?.role ?? '';

    const ownDrafts = {
        campaignId,
        controlledBy: access.userId,
        type: CharacterType.PLAYER,
    };

    const reject = (existing: number) =>
        role !== CampaignRole.PLAYER
            ? API_ERRORS.DRAFT_PLAYERS_ONLY
            : existing > 0
              ? API_ERRORS.DRAFT_ALREADY_EXISTS
              : null;

    const dmOwner = data.owner
        ? await resolveCharacterOwner(campaignId, access.userId, {
              type: data.owner.type,
              controlledBy: data.owner.controlledBy,
          })
        : null;

    if (dmOwner && 'error' in dmOwner) return dmOwner.error;

    if (!dmOwner) {
        const early = reject(
            await prisma.character.count({ where: ownDrafts })
        );

        if (early) return errorResponse(early, 400);
    }

    const race = await prisma.race.findFirst({
        where: { id: data.speciesId, campaignId },
        select: { name: true, profile: true },
    });

    if (!race) return errorResponse(API_ERRORS.RACE_NOT_FOUND, 404);

    const [careers, feats] = await Promise.all([
        prisma.career.findMany({ where: { campaignId } }),
        prisma.feat.findMany({ where: { campaignId }, select: { id: true } }),
    ]);

    const profile = parseProfile(race.profile);

    if (!isUsableProfile(profile))
        return errorResponse(WFRP_ERRORS.SPECIES_PROFILE_NOT_READY, 422);

    const edition = editionOf(campaign.rules);

    const canon = await canonCtxOf(edition, careers);

    const plan = planDraft(
        {
            career: data.career,
            stats: data.stats,
            talents: data.talents,
            canon: data.canon,
        },
        {
            profile,
            rules: campaign.rules.advancement,
            careerIds: new Set(careers.map((c) => c.id)),
            featIds: new Set(feats.map((f) => f.id)),
            canon,
        }
    );

    if (!plan.ok)
        return errorResponse(
            WFRP_ERRORS.SYSTEM_DRAFT_INVALID,
            400,
            plan.errors
        );

    const avatar = await resolveAvatarForPersistence(data.avatar, {
        campaignId,
    });

    if (!avatar.ok)
        return errorResponse(avatar.message, 400, undefined, avatar.params);

    const result = await persistDraft({
        data,
        campaign,
        userId: access.userId,
        race,
        plan,
        items: [...(await startingKit(campaignId, plan.kit)), ...plan.items],
        avatar: avatar.avatar,
        dmOwner,
        reject,
        ownDrafts,
    });

    return result instanceof NextResponse ? result : NextResponse.json(result);
}

type Careers = Awaited<ReturnType<typeof prisma.career.findMany>>;

async function canonCtxOf(
    edition: ReturnType<typeof editionOf>,
    careers: Careers
): Promise<CanonCtx | undefined> {
    if (edition.creationMode !== 'canon5e') return undefined;

    const classOf = await careerClassReader();

    return {
        step: edition.advanceStep,
        tier1: Object.fromEntries(
            careers.flatMap((c) => {
                const tiers = toCareerData(c).tiers;

                return tiers[0]
                    ? [
                          [
                              c.id,
                              {
                                  ...tiers[0],
                                  classKey: classOf(c.class),
                                  nextTrappings: tiers[1]?.trappings,
                              },
                          ],
                      ]
                    : [];
            })
        ),
    };
}

interface PersistArgs {
    data: z.infer<typeof wfrpDraftSchema>;
    campaign: Campaign;
    userId: string;
    race: { name: string };
    plan: Extract<ReturnType<typeof planDraft>, { ok: true }>;
    items: StartingItem[];
    avatar: string | null | undefined;
    dmOwner: { controlledBy: string } | null;
    reject(existing: number): string | null;
    ownDrafts: Prisma.CharacterWhereInput;
}

async function persistDraft(args: PersistArgs) {
    const { data, campaign, userId, race, plan, avatar, dmOwner } = args;

    const campaignId = campaign.id;

    return prisma.$transaction(async (tx) => {
        if (!dmOwner) {
            await lockPlayerDrafts(tx, campaignId, userId);

            const rejection = args.reject(
                await tx.character.count({ where: args.ownDrafts })
            );

            if (rejection) return errorResponse(rejection, 400);
        }

        const created = await tx.character.create({
            data: {
                name: data.name,
                race: race.name,
                class: '',
                archetype: null,
                alignment: data.alignment ?? null,
                background: data.background ?? null,
                goals: mergeDraftGoals(undefined, data.goals) as never,
                campaignId,
                type: data.owner?.type ?? CharacterType.PLAYER,
                status: dmOwner
                    ? CharacterStatus.ACTIVE
                    : CharacterStatus.PENDING,
                controlledBy: dmOwner?.controlledBy ?? userId,
                level: 1,
                characteristics: (await withStoredTalentStats(
                    tx,
                    campaignId,
                    plan.characteristics
                )) as Prisma.InputJsonValue,
                experience: plan.experience,
                initiative: heroInitiativeRange(campaign.rules).min,
                avatar: avatar ?? undefined,
            },
        });

        await tx.characterInventory.create({
            data: {
                characterId: created.id,
                ...EMPTY_INVENTORY,
                ...(plan.wealth && {
                    gold: plan.wealth.coin === 'gp' ? plan.wealth.amount : 0,
                    silver: plan.wealth.coin === 'sp' ? plan.wealth.amount : 0,
                    copper: plan.wealth.coin === 'cp' ? plan.wealth.amount : 0,
                }),
                items: args.items,
            },
        });

        return created;
    });
}
