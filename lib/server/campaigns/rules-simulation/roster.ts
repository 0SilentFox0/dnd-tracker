import { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    BattleStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { ACTIVE_CHARACTER } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import type { SimulationRequest } from '@/lib/schemas/campaign/rules-simulation';
import { heroPowerStats } from '@/lib/server/battles/balance/character-stats';
import {
    type UnitLibraryRows,
    unitLibraryStats,
} from '@/lib/server/battles/balance/unit-library';
import { ContentError } from '@/lib/server/content/errors';
import {
    buildPartyPower,
    heroMember,
    hitModelOf,
    pickEnemyRoster,
} from '@/lib/utils/battle/balance';
import { paceOf } from '@/lib/utils/battle/balance/pace';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { readResources } from '@/lib/utils/characters/resources/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';

export interface EnemyPick {
    unitId: string;
    quantity: number;
    /** of the quantity: how many wait off the field */
    reserved?: number;
}

/** A hero comes to the simulation rested: of the stored state only the prepared copies stay */
export const freshHero = <T extends CharacterFromPrisma>(
    row: T,
    copies = readResources(row.resources).copies
): T => ({ ...row, resources: copies ? { copies } : {} });

export async function loadSimHeroes(campaignId: string, heroIds?: string[]) {
    const rows = await prisma.character.findMany({
        where: {
            campaignId,
            ...ACTIVE_CHARACTER,
            ...(heroIds && { id: { in: heroIds } }),
        },
        include: { inventory: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: SIM_LIMITS.heroes,
    });

    if (rows.length === 0)
        throw new ContentError(API_ERRORS.SIMULATION_NO_HEROES, 422);

    return rows;
}

const storedSlot = z.object({
    id: z.string(),
    type: z.string(),
    side: z.string().optional(),
    quantity: z.number().optional(),
    reserved: z.number().optional(),
});

async function battlePicks(
    campaignId: string,
    battleId: string
): Promise<EnemyPick[]> {
    const battle = await prisma.battleScene.findFirst({
        where: { id: battleId, campaignId, status: BattleStatus.PREPARED },
        select: { participants: true },
    });

    if (!battle) throw new ContentError(API_ERRORS.BATTLE_NOT_FOUND, 404);

    const rows = Array.isArray(battle.participants) ? battle.participants : [];

    return rows.flatMap((row) => {
        const p = storedSlot.safeParse(row).data;

        return p?.type === ParticipantSourceType.UNIT &&
            p.side !== ParticipantSide.ALLY
            ? [
                  {
                      unitId: p.id,
                      quantity: p.quantity || 1,
                      reserved: Math.min(p.reserved ?? 0, p.quantity || 1),
                  },
              ]
            : [];
    });
}

/** The enemies the simulator picks itself, weighed by the saved rules */
export async function autoPicks(
    heroes: CharacterFromPrisma[],
    context: CampaignSpellContext | undefined,
    library: UnitLibraryRows,
    rules: Ruleset
): Promise<EnemyPick[]> {
    const [stats, units] = await Promise.all([
        context ? heroPowerStats(heroes, context, rules) : [],
        unitLibraryStats(library, rules),
    ]);

    const party = buildPartyPower(
        stats.map(({ stats }) => ({ stats: heroMember(stats), hero: true })),
        hitModelOf(rules),
        paceOf(rules)
    );

    return pickEnemyRoster(party, units)?.roster ?? [];
}

/** Picks merged by unit, in the order given */
export async function namedPicks(
    campaignId: string,
    enemies: Exclude<SimulationRequest['enemies'], { from: 'auto' }>
): Promise<EnemyPick[]> {
    const picks: EnemyPick[] =
        enemies.from === 'list'
            ? enemies.units
            : await battlePicks(campaignId, enemies.battleId);

    const byUnit = new Map<string, Required<EnemyPick>>();

    for (const { unitId, quantity, reserved = 0 } of picks) {
        const seen = byUnit.get(unitId);

        byUnit.set(unitId, {
            unitId,
            quantity: quantity + (seen?.quantity ?? 0),
            reserved: reserved + (seen?.reserved ?? 0),
        });
    }

    return [...byUnit.values()];
}

export async function loadSimEnemies(campaignId: string, picks: EnemyPick[]) {
    const total = picks.reduce((sum, p) => sum + p.quantity, 0);

    if (total > SIM_LIMITS.enemies)
        throw new ContentError(API_ERRORS.SIMULATION_TOO_MANY_ENEMIES, 400);

    const rows = total
        ? await prisma.unit.findMany({
              where: { campaignId, id: { in: picks.map((p) => p.unitId) } },
          })
        : [];

    const byId = new Map(rows.map((u) => [u.id, u]));

    const found = picks.flatMap(({ unitId, quantity, reserved = 0 }) => {
        const unit = byId.get(unitId);

        return unit ? [{ unit, quantity, reserved }] : [];
    });

    if (found.every((e) => e.reserved >= e.quantity))
        throw new ContentError(API_ERRORS.SIMULATION_NO_ENEMIES, 422);

    return found;
}
