import { Prisma } from '@prisma/client';

import type { PreparedConversion, PreparedHero } from './plan';
import { planConversion } from './plan';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { CharacterStatus } from '@/lib/constants/characters';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import { mergedRules } from '@/lib/server/campaigns/rules/merged-rules';
import { REST_LOG_KIND } from '@/lib/server/characters/core/rest-handler';
import { buildRestingParty } from '@/lib/server/characters/core/rest-party';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { NEED } from '@/lib/utils/api/access/need';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { autoCopies } from '@/lib/utils/rules/magic-layers/convert/copies';
import {
    reserveOf,
    unitPrices,
} from '@/lib/utils/rules/magic-layers/convert/reserve';
import type {
    MagicMarks,
    Reserve,
} from '@/lib/utils/rules/magic-layers/convert/types';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import {
    paymentChanged,
    paymentOf,
} from '@/lib/utils/rules/magic-layers/payment-lock';
import type { Ruleset, RulesetPatch } from '@/lib/utils/rules/schema';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { SpellCastingTimeSchema } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { MagicConversion } from '@/types/magic-conversion';

const loadHeroes = (campaignId: string) =>
    prisma.character.findMany({
        where: { campaignId, status: CharacterStatus.ACTIVE },
        include: { inventory: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

type HeroRow = Awaited<ReturnType<typeof loadHeroes>>[number];

async function participantsOf(
    campaignId: string,
    rows: HeroRow[],
    rules: Ruleset
): Promise<Map<string, BattleParticipant>> {
    const { members } = await buildRestingParty(campaignId, rows, rules);

    return new Map(
        members.map(({ participant }) => [
            participant.basicInfo.sourceId ?? '',
            participant,
        ])
    );
}

/** The last thing that rewrote each reserve wholesale, when it was a switch of payment */
async function lastConversions(
    campaignId: string,
    ids: string[]
): Promise<Map<string, NonNullable<PreparedHero['lastConvert']>>> {
    if (ids.length === 0) return new Map();

    const kinds = [
        CharacterLogKind.MAGIC_CONVERT,
        REST_LOG_KIND.short,
        REST_LOG_KIND.long,
        REST_LOG_KIND.session,
    ];

    // Prisma's `distinct` would read every matching line into memory
    const rows = await prisma.$queryRaw<
        { characterId: string; kind: string; data: unknown }[]
    >`
    SELECT DISTINCT ON ("characterId") "characterId", kind,
        CASE WHEN kind = ${CharacterLogKind.MAGIC_CONVERT} THEN data END AS data
    FROM character_logs
    WHERE "campaignId" = ${campaignId}
        AND "characterId" IN (${Prisma.join(ids)})
        AND kind IN (${Prisma.join(kinds)})
    ORDER BY "characterId", "createdAt" DESC`;

    return new Map(
        rows.flatMap(({ characterId, kind, data }) => {
            if (kind !== CharacterLogKind.MAGIC_CONVERT || !isRecord(data))
                return [];

            const { from, to, before, after } = data;

            return typeof from === 'string' &&
                typeof to === 'string' &&
                isRecord(before) &&
                isRecord(after)
                ? [
                      [
                          characterId,
                          {
                              from,
                              to,
                              before: before as MagicMarks,
                              after: after as MagicMarks,
                          },
                      ] as const,
                  ]
                : [];
        })
    );
}

const knownIdsOf = ({ spellcasting }: BattleParticipant): string[] => {
    const known = new Set(spellcasting.knownSpells);

    return (spellcasting.slotSpells ?? spellcasting.knownSpells).filter((id) =>
        known.has(id)
    );
};

const lacksCopies = (reserve: Reserve): boolean =>
    reserve.kind === 'copies' && reserve.units.every((u) => u.key === null);

/** Nobody prepared a copy yet: the game does it for every hero whose reserve would be empty */
export async function autoCopiesFor(
    campaignId: string,
    built: ReadonlyMap<string, BattleParticipant>,
    rules: Ruleset,
    prices: readonly number[]
) {
    const lacking = [...built].filter(([, p]) =>
        lacksCopies(reserveOf(p, rules, prices))
    );

    const ids = [...new Set(lacking.flatMap(([, p]) => knownIdsOf(p)))];

    const spells = new Map(
        (
            await prisma.spell.findMany({
                where: { campaignId, id: { in: ids } },
                select: {
                    id: true,
                    level: true,
                    name: true,
                    ...(ruleSystemOf(rules).magic.ownPay && { casting: true }),
                },
            })
        )
            .filter(
                (s) =>
                    !ownPayOf(rules, {
                        id: s.id,
                        level: s.level,
                        casting: SpellCastingTimeSchema.safeParse(s.casting)
                            .data,
                    })
            )
            .map((s) => [s.id, s])
    );

    return new Map(
        lacking.map(([heroId, p]) => {
            const known = knownIdsOf(p).flatMap((id) => spells.get(id) ?? []);

            const copies = autoCopies(
                p.spellcasting.layer?.places ?? {},
                known,
                !!p.spellcasting.layer?.raise
            );

            return [
                heroId,
                {
                    known,
                    ...(Object.keys(copies).length > 0 && { copies }),
                },
            ] as const;
        })
    );
}

/** The new reserve is counted from the prepared copies */
async function prepareCopies(
    campaignId: string,
    rows: HeroRow[],
    heroes: PreparedHero[],
    built: Map<string, BattleParticipant>,
    rules: Ruleset,
    prices: readonly number[]
): Promise<void> {
    const auto = await autoCopiesFor(campaignId, built, rules, prices);

    for (const hero of heroes) Object.assign(hero, auto.get(hero.id));

    const prepared = heroes.filter((h) => h.copies);

    if (prepared.length === 0) return;

    const again = await participantsOf(
        campaignId,
        prepared.flatMap((hero) => {
            const row = rows.find((r) => r.id === hero.id);

            return row
                ? [
                      {
                          ...row,
                          resources: {
                              ...(row.resources as Prisma.JsonObject),
                              copies: hero.copies,
                          },
                      },
                  ]
                : [];
        }),
        rules
    );

    for (const hero of prepared) {
        const p = again.get(hero.id);

        if (p) hero.to = reserveOf(p, rules, prices);
    }
}

function sideOf(rules: Ruleset, id: string): PreparedConversion['from'] {
    const { payment, mana } = layersInForce(rules);

    return { kind: payment, id, mana: { name: mana.name, color: mana.color } };
}

/** The `max` of the last mana reserve each hero was switched away from */
async function lastManaSizes(
    campaignId: string,
    ids: string[]
): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();

    const rows = await prisma.$queryRaw<
        { characterId: string; max: unknown }[]
    >`
    SELECT DISTINCT ON ("characterId") "characterId", data->'view'->'before'->'max' AS max
    FROM character_logs
    WHERE "campaignId" = ${campaignId}
        AND "characterId" IN (${Prisma.join(ids)})
        AND kind = ${CharacterLogKind.MAGIC_CONVERT}
        AND data->'view'->'before'->>'kind' = 'mana'
    ORDER BY "characterId", "createdAt" DESC`;

    return new Map(
        rows.flatMap(({ characterId, max }) =>
            typeof max === 'number' ? [[characterId, max] as const] : []
        )
    );
}

/** Reads and builds everything a switch of payment needs, outside the transaction; null when there is nothing to convert */
export async function prepareConversion(
    campaignId: string,
    before: unknown,
    after: unknown
): Promise<PreparedConversion | null> {
    if (!paymentChanged(before, after)) return null;

    if ((await prisma.character.count({ where: { campaignId } })) === 0)
        return null;

    const old = parseRules(before);

    const next = parseRules(after);

    const prices = unitPrices(old, next);

    const rows = await loadHeroes(campaignId);

    // one after the other: each build reads the reference tables of the campaign
    const oldBuilt = await participantsOf(campaignId, rows, old);

    const newBuilt = await participantsOf(campaignId, rows, next);

    const ids = rows.map((r) => r.id);

    const [lasts, manaSizes, battles] = await Promise.all([
        lastConversions(campaignId, ids),
        lastManaSizes(campaignId, ids),
        prisma.battleScene.count({
            where: { campaignId, status: BattleStatus.ACTIVE },
        }),
    ]);

    const heroes = rows.map((row): PreparedHero => {
        const from = oldBuilt.get(row.id);

        const to = newBuilt.get(row.id);

        return {
            id: row.id,
            name: row.name,
            level: row.level,
            updatedAt: row.updatedAt,
            from: from ? reserveOf(from, old, prices) : { kind: 'none' },
            to: to ? reserveOf(to, next, prices) : { kind: 'none' },
            known: [],
            resources: readResources(row.resources),
            lastConvert: lasts.get(row.id) ?? null,
            manaSize: manaSizes.get(row.id),
        };
    });

    if (layersInForce(next).payment === 'copies')
        await prepareCopies(campaignId, rows, heroes, newBuilt, next, prices);

    return {
        before,
        from: sideOf(old, paymentOf(before)),
        to: sideOf(next, paymentOf(after)),
        kept: old.outOfCombat.persistResources,
        persists: next.outOfCombat.persistResources,
        inBattle: battles > 0,
        heroes,
    };
}

export async function previewConversion(
    actor: Actor,
    patch: RulesetPatch
): Promise<MagicConversion | null> {
    assertCan(actor, NEED.writeAll);

    const campaign = await prisma.campaign.findUnique({
        where: { id: actor.campaignId },
        select: { rules: true },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    // another system is refused while there are heroes, and without them nothing converts
    if (
        patch.system?.key &&
        patch.system.key !== parseRules(campaign.rules).system.key
    )
        return null;

    const prepared = await prepareConversion(
        actor.campaignId,
        campaign.rules,
        mergedRules(campaign.rules, patch).after
    );

    return prepared ? planConversion(prepared).view : null;
}
