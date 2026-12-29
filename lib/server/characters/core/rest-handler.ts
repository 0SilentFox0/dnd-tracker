import type { Prisma } from '@prisma/client';

import { buildRestingParty } from './rest-party';
import {
    hasDayScale,
    recoverScaleDays,
} from './scale-day';
import { type RestedHero, writeRested } from './write-rested';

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
import { lockCampaignRow } from '@/lib/server/campaigns/lock';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import {
    lockCharacters,
    type LockedCharacter,
} from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { assertSamePayment } from '@/lib/server/characters/payment-guard';
import { ContentError } from '@/lib/server/content/errors';
import {
    afterContentCommit,
    currentContentWrite,
} from '@/lib/server/content/write-context';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { daysCrossed } from '@/lib/utils/campaigns/game-clock';
import { restMagic } from '@/lib/utils/characters/resources/magic';
import { poolsOf } from '@/lib/utils/characters/resources/pools';
import {
    applyRest,
    type RestAction,
    restoreMana,
    sessionCharges,
} from '@/lib/utils/characters/resources/rest';
import {
    type RestAbilityGain,
    restAbilityOutcome,
} from '@/lib/utils/characters/resources/rest-abilities';
import { recoverScales } from '@/lib/utils/characters/resources/scales';
import { readResources } from '@/lib/utils/characters/resources/schema';
import {
    mayDenyRest,
    restDenial,
} from '@/lib/utils/characters/sheet-effects/rest-denial';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import { restKindsOf } from '@/lib/utils/rules/rest-kinds';
import { REST_EVENTS } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { HeroClassRow } from '@/types/characters/hero-classes';
import type { CharacterResources } from '@/types/characters/state';

export const REST_LOG_KIND = {
    short: CharacterLogKind.SHORT_REST,
    long: CharacterLogKind.LONG_REST,
    close: CharacterLogKind.REST_CLOSED,
    session: CharacterLogKind.SESSION,
} as const;

/** Adds what the party's rest abilities give to `rested`; returns the gains by character */
function grantRestAbilities(
    rested: RestedHero[],
    members: Awaited<ReturnType<typeof buildRestingParty>>['members'],
    denied: Map<string, SheetEffectEntry[]>,
    kind: RestInput['kind'],
    rules: Ruleset
) {
    const gains = new Map<string, RestAbilityGain[]>();

    if ((kind !== 'short' && kind !== 'long') || !members.length) return gains;

    const out = restAbilityOutcome({
        kind,
        party: members
            .filter((m) => !denied.has(m.participant.basicInfo.sourceId ?? ''))
            .map((m) => ({
                ...m,
                resources: rested.find(
                    (u) => u.id === m.participant.basicInfo.sourceId
                )?.resources as CharacterResources,
            })),
        rng: Math.random,
        rules,
    });

    for (const u of rested)
        u.resources = out.resources.get(u.id) ?? u.resources;

    for (const g of out.gains)
        gains.set(g.targetId, [...(gains.get(g.targetId) ?? []), g]);

    return gains;
}

function recoverRestedScales(
    rested: RestedHero[],
    locked: Awaited<ReturnType<typeof lockCharacters>>,
    denied: Map<string, SheetEffectEntry[]>,
    kind: RestInput['kind'],
    rules: Ruleset
) {
    const event = REST_EVENTS[kind as keyof typeof REST_EVENTS];

    if (!event) return;

    for (const u of rested) {
        if (denied.has(u.id)) continue;

        u.resources = recoverScales(
            u.resources,
            rules,
            event,
            1,
            locked.get(u.id)?.characteristics
        );
    }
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

interface RestingHeroContext {
    campaign: { rules: Ruleset };
    kind: RestInput['kind'];
    system: ReturnType<typeof ruleSystemOf>;
    onSession: ReturnType<typeof ruleSystemOf>['rest']['onSession'];
    members: Awaited<ReturnType<typeof buildRestingParty>>['members'];
    classesById: Record<string, HeroClassRow>;
    locked: Map<string, LockedCharacter>;
    denied: Map<string, SheetEffectEntry[]>;
    /** The one rest of a base without rests of its own */
    manaOnly: boolean;
}

/** The resources one hero has after the rest itself, before abilities and scales */
function restHero(
    c: {
        id: string;
        classes: unknown;
        resources: unknown;
        characteristics: unknown;
    },
    {
        campaign,
        kind,
        system,
        onSession,
        members,
        classesById,
        locked,
        denied,
        manaOnly,
    }: RestingHeroContext
): RestedHero {
    const current = locked.get(c.id)?.resources ?? readResources(c.resources);

    if (denied.has(c.id))
        return { id: c.id, resources: current, dead: !!current.dead };

    if (onSession)
        return {
            id: c.id,
            resources: onSession(
                system.rest.kinds?.length ? current : sessionCharges(current),
                locked.get(c.id)?.characteristics ?? c.characteristics
            ),
            dead: !!current.dead,
        };

    if (manaOnly)
        return {
            id: c.id,
            resources: current.dead ? current : restoreMana(current),
            dead: !!current.dead,
        };

    const hero = members.find(
        (m) => m.participant.basicInfo.sourceId === c.id
    )?.participant;

    const before = hero ? restMagic(current, hero) : current;

    return {
        id: c.id,
        resources: applyRest(kind as RestAction, before, {
            rest: system.rest,
            rules: campaign.rules,
            classes: entriesOf(system, c.classes, classesById),
            pools: poolsOf(campaign.rules),
        }),
        dead: !!current.dead,
    };
}

/**
 * The campaign is locked before the heroes: the clock tick of a rest that crosses a day and
 * a payment switch both take them in that order.
 */
async function lockCampaignFirst(
    tx: Prisma.TransactionClient,
    campaign: { id: string; rules: Ruleset },
    kind: RestInput['kind']
) {
    const ticks = restMinutesOf(kind) > 0 && hasDayScale(campaign.rules);

    await lockCampaignRow(
        tx,
        campaign.id,
        ticks ? 'no-key-update' : 'key-share'
    );
}

type HeroResources = Pick<RestedHero, 'id' | 'resources'>;

function latestResources(
    rested: HeroResources[],
    recovered: HeroResources[]
): HeroResources[] {
    const latest = new Map(recovered.map((h) => [h.id, h.resources]));

    return rested.map(({ id, resources }) => ({
        id,
        resources: latest.get(id) ?? resources,
    }));
}

function assertRestSupported(rules: Ruleset, kind: RestInput['kind']) {
    const { kinds, shared } = restKindsOf(rules);

    const supported =
        kind === 'session'
            ? !!ruleSystemOf(rules).rest.onSession
            : kind === 'close'
              ? !shared && kinds.length > 0
              : kinds.includes(kind);

    if (!supported)
        throw new ContentError(API_ERRORS.REST_KIND_UNSUPPORTED, 409);
}

/** The heroes of the request; only a rest with benefits needs their full sheets */
async function loadRestingHeroes(
    campaign: { id: string; rules: Ruleset },
    ids: string[],
    kind: RestInput['kind']
) {
    const benefits = kind === 'short' || kind === 'long';

    const manaOnly = benefits && restKindsOf(campaign.rules).shared;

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

    const { members, classesById } =
        benefits && !manaOnly
            ? await buildRestingParty(campaign.id, sheets)
            : { members: [], classesById: {} };

    return { characters, members, classesById, benefits, manaOnly };
}

export async function restParty(access: CampaignAccessResult, body: RestInput) {
    const { campaign } = access;

    if (!campaign.rules.outOfCombat.persistResources)
        throw new ContentError(API_ERRORS.OOC_RESOURCES_DISABLED, 409);

    const system = ruleSystemOf(campaign.rules);

    const onSession =
        body.kind === 'session' ? system.rest.onSession : undefined;

    assertRestSupported(campaign.rules, body.kind);

    const ids = [...new Set(body.characterIds)];

    const { characters, members, classesById, benefits, manaOnly } =
        await loadRestingHeroes(campaign, ids, body.kind);

    const updated = await prisma.$transaction(async (tx) => {
        await lockCampaignFirst(tx, campaign, body.kind);

        const locked = await lockCharacters(tx, ids);

        await assertSamePayment(tx, campaign.id, campaign.rules);

        await assertNotInActiveBattle(campaign.id, ids, undefined, tx);

        const denied = benefits
            ? await deniedHeroes(tx, campaign.id, locked)
            : new Map<string, SheetEffectEntry[]>();

        const rested = characters.map((c) =>
            restHero(c, {
                campaign,
                kind: body.kind,
                system,
                onSession,
                members,
                classesById,
                locked,
                denied,
                manaOnly,
            })
        );

        const gains = grantRestAbilities(
            rested,
            members,
            denied,
            body.kind,
            campaign.rules
        );

        recoverRestedScales(rested, locked, denied, body.kind, campaign.rules);

        await writeRested(tx, campaign.id, rested, denied);

        await writeCharacterLog(
            tx,
            rested
                .filter((u) => !u.dead)
                .map((u) => ({
                    campaignId: campaign.id,
                    characterId: u.id,
                    actorUserId: access.userId,
                    kind: REST_LOG_KIND[body.kind],
                    data: gains.has(u.id)
                        ? {
                              restAbilities: (gains.get(u.id) ?? []).map(
                                  (g) => ({ ...g })
                              ),
                          }
                        : {},
                }))
        );

        const minutes = restMinutesOf(body.kind);

        const gameMinutes = await advanceGameClock(tx, campaign.id, minutes);

        const recovered = await recoverScaleDays(
            tx,
            campaign.id,
            campaign.rules,
            daysCrossed(gameMinutes - minutes, gameMinutes)
        );

        return { characters: latestResources(rested, recovered), gameMinutes };
    });

    if (restMinutesOf(body.kind) > 0)
        await publishRestClock(campaign.id, updated.gameMinutes);

    return updated;
}
