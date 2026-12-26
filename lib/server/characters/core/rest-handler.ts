import { Prisma } from '@prisma/client';

import { buildRestingParty } from './rest-party';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import type { RestInput } from '@/lib/schemas/characters/out-of-combat';
import {
    advanceGameClock,
    publishGameClock,
    restMinutesOf,
} from '@/lib/server/campaigns/game-clock';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import {
    lockCharacters,
    type LockedCharacter,
} from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { ContentError } from '@/lib/server/content/errors';
import {
    afterContentCommit,
    currentContentWrite,
} from '@/lib/server/content/write-context';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { poolsOf } from '@/lib/utils/characters/resources/pools';
import {
    applyRest,
    type RestAction,
    sessionCharges,
} from '@/lib/utils/characters/resources/rest';
import {
    type RestAbilityGain,
    restAbilityOutcome,
} from '@/lib/utils/characters/resources/rest-abilities';
import { readResources } from '@/lib/utils/characters/resources/schema';
import {
    mayDenyRest,
    restDenial,
} from '@/lib/utils/characters/sheet-effects/rest-denial';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { HeroClassRow } from '@/types/characters/hero-classes';
import type { CharacterResources } from '@/types/characters/state';

const LOG_KIND = {
    short: CharacterLogKind.SHORT_REST,
    long: CharacterLogKind.LONG_REST,
    close: CharacterLogKind.REST_CLOSED,
    session: CharacterLogKind.SESSION,
} as const;

type RestedHero = {
    id: string;
    resources: CharacterResources;
    dead: boolean;
};

/** One statement for the party; the caller holds the row locks. A hero deleted meanwhile undoes the whole rest. */
async function writeRested(
    tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
    campaignId: string,
    heroes: RestedHero[],
    denied: Map<string, SheetEffectEntry[]>
) {
    const rows = heroes.map(({ id, resources }) => {
        const effects = denied.get(id);

        return Prisma.sql`(${id}::text, ${JSON.stringify(resources)}::jsonb, ${effects ? JSON.stringify(effects) : null}::jsonb)`;
    });

    const written = await tx.$executeRaw`
        UPDATE characters AS c
        SET resources = v.resources,
            "sheetEffects" = COALESCE(v."sheetEffects", c."sheetEffects"),
            "updatedAt" = clock_timestamp() AT TIME ZONE 'utc'
        FROM (VALUES ${Prisma.join(rows)}) AS v(id, resources, "sheetEffects")
        WHERE c.id = v.id AND c."campaignId" = ${campaignId}`;

    if (written !== heroes.length)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);
}

/** Heroes whose sheet effects turn this rest into nothing, with the effects that stay after it. */
async function deniedHeroes(
    tx: Pick<Prisma.TransactionClient, 'campaign'>,
    campaignId: string,
    locked: Map<string, LockedCharacter>
): Promise<Map<string, SheetEffectEntry[]>> {
    const denied = new Map<string, SheetEffectEntry[]>();

    if (![...locked.values()].some((l) => mayDenyRest(l.sheetEffects)))
        return denied;

    const now = await advanceGameClock(tx, campaignId, 0);

    for (const [id, l] of locked) {
        const d = restDenial(l.sheetEffects, now);

        if (d.denied) denied.set(id, d.kept);
    }

    return denied;
}

const publishRestClock = async (campaignId: string, gameMinutes: number) => {
    const publish = () => publishGameClock(campaignId, gameMinutes);

    if (currentContentWrite()) afterContentCommit(publish);
    else await publish();
};

const entriesOf = (
    system: ReturnType<typeof ruleSystemOf>,
    stored: unknown,
    byId: Record<string, HeroClassRow>
) => system.heroBuild?.classEntries?.(stored, byId) ?? [];

export async function restParty(access: CampaignAccessResult, body: RestInput) {
    const { campaign } = access;

    if (!campaign.rules.outOfCombat.persistResources)
        throw new ContentError(API_ERRORS.OOC_RESOURCES_DISABLED, 409);

    const system = ruleSystemOf(campaign.rules);

    const onSession =
        body.kind === 'session' ? system.rest.onSession : undefined;

    if (body.kind === 'session' ? !onSession : !system.rest.kinds?.length)
        throw new ContentError(API_ERRORS.REST_KIND_UNSUPPORTED, 409);

    const ids = [...new Set(body.characterIds)];

    const benefits = body.kind === 'short' || body.kind === 'long';

    const where = {
        id: { in: ids },
        campaignId: campaign.id,
        status: CharacterStatus.ACTIVE,
    };

    const sheets = benefits
        ? await prisma.character.findMany({
              where,
              include: { inventory: true },
          })
        : [];

    const characters = benefits
        ? sheets
        : await prisma.character.findMany({
              where,
              select: {
                  id: true,
                  classes: true,
                  resources: true,
                  characteristics: true,
              },
          });

    if (characters.length !== ids.length)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);

    const { members, classesById } = benefits
        ? await buildRestingParty(campaign.id, sheets)
        : { members: [], classesById: {} };

    const updated = await prisma.$transaction(async (tx) => {
        const locked = await lockCharacters(tx, ids);

        await assertNotInActiveBattle(campaign.id, ids, undefined, tx);

        const denied = benefits
            ? await deniedHeroes(tx, campaign.id, locked)
            : new Map<string, SheetEffectEntry[]>();

        const rested = characters.map((c): RestedHero => {
            const current =
                locked.get(c.id)?.resources ?? readResources(c.resources);

            if (denied.has(c.id))
                return { id: c.id, resources: current, dead: !!current.dead };

            if (onSession)
                return {
                    id: c.id,
                    resources: onSession(
                        system.rest.kinds?.length
                            ? current
                            : sessionCharges(current),
                        locked.get(c.id)?.characteristics ?? c.characteristics
                    ),
                    dead: !!current.dead,
                };

            return {
                id: c.id,
                resources: applyRest(body.kind as RestAction, current, {
                    rest: system.rest,
                    rules: campaign.rules,
                    classes: entriesOf(system, c.classes, classesById),
                    pools: poolsOf(campaign.rules),
                }),
                dead: !!current.dead,
            };
        });

        const gains = new Map<string, RestAbilityGain[]>();

        if ((body.kind === 'short' || body.kind === 'long') && members.length) {
            const out = restAbilityOutcome({
                kind: body.kind,
                party: members
                    .filter(
                        (m) =>
                            !denied.has(m.participant.basicInfo.sourceId ?? '')
                    )
                    .map((m) => ({
                        ...m,
                        resources: rested.find(
                            (u) => u.id === m.participant.basicInfo.sourceId
                        )?.resources as CharacterResources,
                    })),
                rng: Math.random,
                rules: campaign.rules,
            });

            for (const u of rested)
                u.resources = out.resources.get(u.id) ?? u.resources;

            for (const g of out.gains)
                gains.set(g.targetId, [...(gains.get(g.targetId) ?? []), g]);
        }

        await writeRested(tx, campaign.id, rested, denied);

        await writeCharacterLog(
            tx,
            rested
                .filter((u) => !u.dead)
                .map((u) => ({
                    campaignId: campaign.id,
                    characterId: u.id,
                    actorUserId: access.userId,
                    kind: LOG_KIND[body.kind],
                    data: gains.has(u.id)
                        ? {
                              restAbilities: (gains.get(u.id) ?? []).map(
                                  (g) => ({ ...g })
                              ),
                          }
                        : {},
                }))
        );

        const gameMinutes = await advanceGameClock(
            tx,
            campaign.id,
            restMinutesOf(body.kind)
        );

        return {
            characters: rested.map(({ id, resources }) => ({ id, resources })),
            gameMinutes,
        };
    });

    if (restMinutesOf(body.kind) > 0)
        await publishRestClock(campaign.id, updated.gameMinutes);

    return updated;
}
