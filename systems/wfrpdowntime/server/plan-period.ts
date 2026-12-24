import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { bakedStatsFor } from '@/lib/server/characters/operations/list-baked-stats';
import { ContentError } from '@/lib/server/systems/kit';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import { applyStashAction } from '@/lib/utils/inventory/stash-actions';
import { keepForeign, readCharacteristics } from '@/systems/wfrp/rules/public';
import {
    loadTalentFeats,
    talentAbilitiesOf,
} from '@/systems/wfrp/server/public';
import { toCareerData } from '@/systems/wfrpcareers/server/content/row';
import type { PeriodCareer } from '@/systems/wfrpdowntime/rules/career-duty';
import type { PeriodHero } from '@/systems/wfrpdowntime/rules/plan-period';
import { planPeriod } from '@/systems/wfrpdowntime/rules/plan-period';
import type { HeroRow, Locked, Tx } from '@/systems/wfrpdowntime/server/repo';
import * as repo from '@/systems/wfrpdowntime/server/repo';
import type { Income } from '@/systems/wfrpdowntime/server/types';
import type { CharacterResources } from '@/types/characters';
import type { FeatData } from '@/types/choices';

type Campaign = CampaignAccessResult['campaign'];

type CareerRow = Awaited<ReturnType<typeof repo.loadCareerRows>>[number];

type Hero = {
    id: string;
    resources: CharacterResources;
    characteristics: ReturnType<typeof readCharacteristics>;
};

export type Planned = ReturnType<typeof planPeriod>;

export function careerLookup(careers: CareerRow[]) {
    const careerById = new Map(careers.map((row) => [row.id, row]));

    return (c: Hero): { status?: string; career?: PeriodCareer } => {
        const state = c.characteristics.career;

        const row = state && careerById.get(state.careerId);

        if (!state || !row) return {};

        const { tiers } = toCareerData(row);

        return {
            status: tiers[state.tier - 1]?.status,
            career: {
                state,
                statuses: tiers.map((t) => t.status),
                earningSkill: tiers[0]?.earningSkill,
            },
        };
    };
}

type HeroRefs = {
    campaign: Campaign;
    careerOf: ReturnType<typeof careerLookup>;
    /** Maximum of the sheet; a hero that failed to build is absent. */
    stats: Awaited<ReturnType<typeof bakedStatsFor>>;
    featsById: Record<string, FeatData>;
};

function periodHeroes(
    rows: HeroRow[],
    locked: Locked,
    { campaign, careerOf, stats, featsById }: HeroRefs
): PeriodHero[] {
    return rows.map((row) => {
        const fresh = locked.get(row.id);

        const hero: Hero = {
            id: row.id,
            resources: fresh?.resources ?? {},
            characteristics: readCharacteristics(fresh ?? row),
        };

        return {
            ...hero,
            maxHp:
                stats.get(row.id)?.maxHp ??
                characterBaseHp(row, {
                    rules: campaign.rules,
                    characteristics: hero.characteristics,
                }).total,
            ...careerOf(hero),
            talentAbilities: talentAbilitiesOf(hero.characteristics, featsById),
        };
    });
}

export async function gainPeriodIncomes(
    tx: Tx,
    campaignId: string,
    planned: Planned
): Promise<Income[]> {
    const incomes: Income[] = [];

    if (!planned.some((p) => p.coins)) return incomes;

    await repo.lockArtifacts(tx, campaignId);

    for (const p of planned) {
        if (!p.coins) continue;

        const result = applyStashAction(
            await repo.loadStash(tx, p.id),
            { action: 'gain', amount: p.coins.amount, coin: p.coins.coin },
            { newItemId: randomUUID() }
        );

        if (!result.ok) throw new ContentError(API_ERRORS.MONEY_OVERFLOW, 409);

        incomes.push({ id: p.id, state: result.state, log: result.log });
    }

    return incomes;
}

type PlanArgs = Omit<HeroRefs, 'featsById'> & {
    rows: HeroRow[];
    ids: string[];
    days: number;
    periodId: string;
};

export async function planDowntimePeriod(
    tx: Tx,
    { campaign, rows, ids, careerOf, stats, days, periodId }: PlanArgs
) {
    const locked = await repo.lockHeroes(tx, ids);

    const featsById = await loadTalentFeats(
        campaign.id,
        rows.map((row) => readCharacteristics(locked.get(row.id) ?? row))
    );

    const planned = planPeriod({
        heroes: periodHeroes(rows, locked, {
            campaign,
            careerOf,
            stats,
            featsById,
        }),
        days,
        rules: campaign.rules,
        rng: Math.random,
        periodId,
        now: new Date().toISOString(),
    }).map((p) => ({
        ...p,
        characteristics: keepForeign(
            locked.get(p.id)?.characteristics,
            p.characteristics
        ),
    }));

    const incomes = await gainPeriodIncomes(tx, campaign.id, planned);

    return { planned, incomes };
}
