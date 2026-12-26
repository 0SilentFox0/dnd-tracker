import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import {
    assertNotInActiveBattle,
    type CampaignAccessResult,
    characteristicsJson,
    ContentError,
    lockCharacters,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { lockCampaignArtifacts } from '@/lib/server/systems/kit/content';
import { loadStashState, purseColumns } from '@/lib/server/systems/kit/hero';
import { writeInventoryLog } from '@/lib/server/systems/kit/hero';
import {
    type Characteristics,
    readCharacteristics,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import { toCareerData } from '@/systems/wfrpcareers/server/public';
import type { Income } from '@/systems/wfrpdowntime/server/types';
import type { CharacterResources } from '@/types/characters/state';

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
        include: { inventory: true },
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

/** After the sheets are locked: a battle may have started since they were loaded */
export const assertStillOutOfBattle = (
    tx: Tx,
    campaignId: string,
    ids: string[]
) =>
    assertNotInActiveBattle(
        campaignId,
        ids,
        WFRP_ERRORS.DOWNTIME_IN_BATTLE,
        tx
    );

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
            kind: 'downtime',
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
