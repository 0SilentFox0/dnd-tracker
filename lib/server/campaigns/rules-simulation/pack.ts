import type { Spell } from '@prisma/client';

import {
    autoPicks,
    freshHero,
    loadSimEnemies,
    loadSimHeroes,
    namedPicks,
} from './roster';

import 'server-only';
import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import type { SimulationRequest } from '@/lib/schemas/campaign/rules-simulation';
import {
    loadUnitLibraryRows,
    type UnitLibraryRows,
} from '@/lib/server/battles/balance/unit-library';
import {
    buildCampaignContextForStart,
    type BuildContextResult,
} from '@/lib/server/battles/mutations/start/start-build-context';
import {
    scaleEnemiesForFairBattle,
    type StartSlot,
} from '@/lib/server/battles/mutations/start/start-fair-scaling';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { mergedRules } from '@/lib/server/campaigns/rules/merged-rules';
import { autoCopiesFor } from '@/lib/server/campaigns/rules-history/convert/prepare';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import type { Actor } from '@/lib/utils/api/access/actor';
import { NEED } from '@/lib/utils/api/access/need';
import { encounterBudgetOf } from '@/lib/utils/battle/balance/xp-budget';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import type { SimPack, SimSide } from '@/lib/utils/battle/simulation/types';
import { drainedAtStart } from '@/lib/utils/battle/spell/pay/build';
import { unitPrices } from '@/lib/utils/rules/magic-layers/convert/reserve';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import { withoutMechanics } from '@/lib/utils/rules/mechanics/without-mechanics';
import type { Ruleset, RulesetPatch } from '@/lib/utils/rules/schema';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

type HeroRow = Awaited<ReturnType<typeof loadSimHeroes>>[number];

type Enemy = Awaited<ReturnType<typeof loadSimEnemies>>[number];

/** Null: the patch carries no change of the rules */
function draftRules(raw: unknown, patch: RulesetPatch): Ruleset | null {
    const { confirm: _confirm, _base, conversion: _conversion, ...rest } = patch;

    if (Object.keys(rest).length === 0) return null;

    // the content of the campaign belongs to its base
    if (rest.system?.key && rest.system.key !== parseRules(raw).system.key)
        throw new ContentError(API_ERRORS.INVALID_RULES, 400);

    return mergedRules(raw, patch).rules;
}

const contextOf = (
    campaignId: string,
    heroes: HeroRow[],
    enemies: Enemy[],
    rules: Ruleset
) =>
    buildCampaignContextForStart(
        campaignId,
        heroes,
        enemies.map((e) => e.unit),
        { rules }
    );

/** The same ids on both sides, wherever the builder wrote its own */
const renamed = (p: BattleParticipant, id: string): BattleParticipant =>
    JSON.parse(
        JSON.stringify(p).replaceAll(p.basicInfo.id, id)
    ) as BattleParticipant;

const buildHeroes = (
    heroes: HeroRow[],
    { campaignContext }: BuildContextResult
) =>
    Promise.all(
        heroes.map(async (row) =>
            renamed(
                await createBattleParticipantFromCharacter(
                    row,
                    '',
                    ParticipantSide.ALLY,
                    undefined,
                    campaignContext
                ),
                `hero:${row.id}`
            )
        )
    );

/** Heroes whose reserve the draft would leave empty, with the copies the game would prepare for them */
async function withCopies(
    campaignId: string,
    heroes: HeroRow[],
    context: BuildContextResult,
    stored: Ruleset,
    rules: Ruleset
): Promise<HeroRow[]> {
    if (
        layersInForce(rules).payment !== 'copies' ||
        layersInForce(stored).payment === 'copies'
    )
        return heroes;

    const built = await buildHeroes(heroes, context);

    const auto = await autoCopiesFor(
        campaignId,
        new Map(built.map((p, i) => [heroes[i].id, p])),
        rules,
        unitPrices(stored, rules)
    );

    return heroes.map((row) => {
        const copies = auto.get(row.id)?.copies;

        return copies ? freshHero(row, copies) : row;
    });
}

async function buildSide(
    campaignId: string,
    rules: Ruleset,
    heroes: HeroRow[],
    enemies: Enemy[],
    context: BuildContextResult,
    library: UnitLibraryRows | undefined
): Promise<SimSide> {
    const slots: StartSlot[] = [
        ...heroes.map((character) => ({
            type: ParticipantSourceType.CHARACTER,
            character,
            side: ParticipantSide.ALLY,
        })),
        ...enemies.flatMap(({ unit, quantity }) =>
            Array.from({ length: quantity }, () => ({
                type: ParticipantSourceType.UNIT,
                unit,
                side: ParticipantSide.ENEMY,
            }))
        ),
    ];

    const units = await Promise.all(
        enemies.flatMap(({ unit, quantity }) =>
            Array.from({ length: quantity }, async (_, i) =>
                renamed(
                    await createBattleParticipantFromUnit(
                        unit,
                        '',
                        ParticipantSide.ENEMY,
                        i + 1,
                        context.racesById,
                        rules
                    ),
                    `unit:${unit.id}:${i + 1}`
                )
            )
        )
    );

    const raw = [...(await buildHeroes(heroes, context)), ...units];

    const scaled = encounterBudgetOf(rules)
        ? raw
        : await scaleEnemiesForFairBattle(
              campaignId,
              slots,
              raw,
              context.campaignContext,
              rules,
              library
          );

    // as at a real start: the reserve counts for scaling and then leaves the field
    const waiting = new Set(
        enemies.flatMap(({ unit, quantity, reserved }) =>
            Array.from(
                { length: reserved },
                (_, i) => `unit:${unit.id}:${quantity - i}`
            )
        )
    );

    const built = scaled.filter((p) => !waiting.has(p.basicInfo.id));

    const fighters = applyBakedAuras(
        built,
        new Set(built.map((p) => p.basicInfo.id))
    )
        .map(drainedAtStart)
        .map((p) =>
            p.basicInfo.sourceType === ParticipantSourceType.CHARACTER
                ? {
                      ...p,
                      combatStats: {
                          ...p.combatStats,
                          currentHp: p.combatStats.maxHp,
                      },
                  }
                : p
        );

    const { attackInput, castInput } = systemServerOf(rules).schemas;

    return {
        rules,
        fighters,
        inputs: {
            ...(attackInput && { attackInput: attackInput.parse({}) }),
            ...(castInput && { castInput: castInput.parse({}) }),
        },
    };
}

function loadSpells(
    campaignId: string,
    sides: SimSide[]
): Promise<Spell[]> {
    const ids = sides.flatMap((side) =>
        side.fighters.flatMap(({ spellcasting }) => [
            ...spellcasting.knownSpells,
            ...(spellcasting.slotSpells ?? []),
        ])
    );

    return prisma.spell.findMany({
        where: { campaignId, id: { in: [...new Set(ids)] } },
    });
}

/** Both sides of a simulation, read once and written nowhere */
export async function buildSimPack(
    actor: Actor,
    request: SimulationRequest
): Promise<SimPack> {
    assertCan(actor, NEED.writeAll);

    const { campaignId } = actor;

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { rules: true },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const stored = parseRules(campaign.rules);

    const draft = draftRules(campaign.rules, request.rules);

    const heroes = (await loadSimHeroes(campaignId, request.heroIds)).map(
        (row) => freshHero(row)
    );

    const scales = [stored, draft].some(
        (rules) => rules && !encounterBudgetOf(rules)
    );

    const library =
        systemServerOf(stored).balance &&
        (scales || request.enemies.from === 'auto')
            ? await loadUnitLibraryRows(campaignId, stored)
            : undefined;

    const { enemies: from } = request;

    // without a balance formula there is nothing to pick by
    const picks =
        from.from !== 'auto'
            ? await namedPicks(campaignId, from)
            : library
              ? await autoPicks(
                    heroes,
                    (
                        await contextOf(
                            campaignId,
                            heroes,
                            [],
                            withoutMechanics(stored)
                        )
                    ).campaignContext,
                    library,
                    stored
                )
              : [];

    const enemies = await loadSimEnemies(campaignId, picks);

    // one after the other: each build reads the reference tables of the campaign
    const storedContext = await contextOf(campaignId, heroes, enemies, stored);

    const storedSide = await buildSide(
        campaignId,
        stored,
        heroes,
        enemies,
        storedContext,
        library
    );

    let draftSide: SimSide | null = null;

    if (draft) {
        const context = await contextOf(campaignId, heroes, enemies, draft);

        draftSide = await buildSide(
            campaignId,
            draft,
            await withCopies(campaignId, heroes, context, stored, draft),
            enemies,
            context,
            library
        );
    }

    return {
        stored: storedSide,
        draft: draftSide,
        spells: await loadSpells(
            campaignId,
            draftSide ? [storedSide, draftSide] : [storedSide]
        ),
        heroes: heroes.map((h) => ({ id: `hero:${h.id}`, name: h.name })),
        enemies: enemies.flatMap(({ unit, quantity, reserved }) =>
            quantity > reserved
                ? [
                      {
                          unitId: unit.id,
                          name: unit.name,
                          quantity: quantity - reserved,
                      },
                  ]
                : []
        ),
    };
}
