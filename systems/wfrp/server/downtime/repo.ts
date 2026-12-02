import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { lockCampaignArtifacts } from '@/lib/server/artifacts/lock';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { characteristicsJson } from '@/lib/server/characters/core/characteristics-json';
import {
    loadStashState,
    purseColumns,
} from '@/lib/server/characters/core/stash-state';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { ContentError } from '@/lib/server/content/errors';
import { writeInventoryLog } from '@/lib/server/inventory/log';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { toCareerData } from '@/systems/wfrp/server/careers/row';
import type { Income } from '@/systems/wfrp/server/downtime/types';
import type { CharacterResources } from '@/types/characters';

export type Tx = Prisma.TransactionClient;

export type HeroRow = Awaited<
    ReturnType<typeof loadActiveHeroes>
>['rows'][number];

export type Locked = Awaited<ReturnType<typeof lockCharacters>>;

export const inTransaction = <T>(fn: (tx: Tx) => Promise<T>): Promise<T> =>
    prisma.$transaction(fn);

export const lockHeroes = lockCharacters;

export const lockArtifacts = lockCampaignArtifacts;

export const loadStash = loadStashState;

export async function loadActiveHeroes(
    access: CampaignAccessResult,
    characterIds: string[]
) {
    const campaignId = access.campaign.id;

    const ids = [...new Set(characterIds)];

    const rows = await prisma.character.findMany({
        where: { id: { in: ids }, campaignId, status: CharacterStatus.ACTIVE },
        select: {
            id: true,
            level: true,
            constitution: true,
            archetype: true,
            characteristics: true,
        },
    });

    if (rows.length !== ids.length)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);

    await assertNotInActiveBattle(
        campaignId,
        ids,
        WFRP_ERRORS.DOWNTIME_IN_BATTLE
    );

    return { ids, rows };
}

export async function countActiveCharacters(campaignId: string, ids: string[]) {
    return prisma.character.count({
        where: { id: { in: ids }, campaignId, status: CharacterStatus.ACTIVE },
    });
}

export async function loadCareerRows(campaignId: string, rows: HeroRow[]) {
    const careerIds = [
        ...new Set(
            rows.flatMap((c) => readCharacteristics(c).career?.careerId ?? [])
        ),
    ];

    return careerIds.length
        ? prisma.career.findMany({
              where: { id: { in: careerIds }, campaignId },
          })
        : [];
}

export async function earningSkillOf(
    tx: Tx,
    campaignId: string,
    career: NonNullable<Characteristics['career']>
) {
    const row = await tx.career.findFirst({
        where: { id: career.careerId, campaignId },
    });

    return row ? toCareerData(row).tiers[0]?.earningSkill : undefined;
}

export async function saveDowntimeState(
    tx: Tx,
    characterId: string,
    characteristics: Characteristics
) {
    await tx.character.update({
        where: { id: characterId },
        data: { characteristics: characteristicsJson(characteristics) },
    });
}

async function saveIncomes(
    tx: Tx,
    campaignId: string,
    actorUserId: string,
    incomes: Income[]
) {
    for (const { id, state } of incomes)
        await tx.characterInventory.update({
            where: { characterId: id },
            data: purseColumns(state.purse),
        });

    await writeInventoryLog(
        tx,
        incomes.map(({ id, log }) => ({
            campaignId,
            characterId: id,
            actorUserId,
            kind: log.kind,
            delta: log.delta,
            note: log.note,
        }))
    );
}

type Written = {
    id: string;
    resources: CharacterResources;
    characteristics: Characteristics;
};

async function persistHeroes<H extends Written>(
    tx: Tx,
    access: CampaignAccessResult,
    heroes: H[],
    incomes: Income[],
    data: (hero: H) => Record<string, unknown>
) {
    const campaignId = access.campaign.id;

    if (incomes.length)
        await saveIncomes(tx, campaignId, access.userId, incomes);

    for (const h of heroes)
        await tx.character.update({
            where: { id: h.id },
            data: {
                resources: characteristicsJson(h.resources),
                characteristics: characteristicsJson(h.characteristics),
            },
        });

    await writeCharacterLog(
        tx,
        heroes.map((h) => ({
            campaignId,
            characterId: h.id,
            actorUserId: access.userId,
            kind: CharacterLogKind.DOWNTIME,
            data: data(h),
        }))
    );
}

export function persistPeriod(
    tx: Tx,
    access: CampaignAccessResult,
    periodId: string,
    days: number,
    planned: (Written & { summary: unknown })[],
    incomes: Income[]
) {
    return persistHeroes(tx, access, planned, incomes, (p) => ({
        periodId,
        days,
        summary: p.summary,
    }));
}

export function persistUndo(
    tx: Tx,
    access: CampaignAccessResult,
    periodId: string,
    restored: Written[],
    incomes: Income[]
) {
    return persistHeroes(tx, access, restored, incomes, () => ({
        periodId,
        undo: true,
    }));
}
