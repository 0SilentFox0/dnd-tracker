import { Prisma } from '@prisma/client';

import 'server-only';
import { BattleStatus } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import {
    checklistKey,
    PLAYER_SHEET_SEEN_KEY,
} from '@/lib/onboarding/flag-keys';
import type { DmFacts, OnboardingFacts } from '@/lib/onboarding/types';

type ChecklistFlag = { checklistFlag: string | null };
type DemoCopyFlag = { demoCopy: boolean | null };

export type OnboardingSnapshot = {
    facts: OnboardingFacts;
    checklistFlag: string | null;
    demoCopy: boolean;
};

const checklistFlagSql = (campaignId: string, userId: string) =>
    Prisma.sql`(SELECT value FROM user_onboarding_flags WHERE "userId" = ${userId} AND key = ${checklistKey(campaignId)}) AS "checklistFlag"`;

// races/units copied from a template carry sourceId and do not count as the DM's own work
// one query (facts + flags) instead of several: Vercel connection_limit = 1 would run separate ones sequentially
async function readDmRow(
    campaignId: string,
    userId: string
): Promise<DmFacts & ChecklistFlag & DemoCopyFlag> {
    const [row] = await prisma.$queryRaw<
        (DmFacts & ChecklistFlag & DemoCopyFlag)[]
    >(Prisma.sql`
    SELECT
      (SELECT count(*)::int FROM races WHERE "campaignId" = ${campaignId} AND "sourceId" IS NULL) AS races,
      (SELECT count(*)::int FROM units WHERE "campaignId" = ${campaignId} AND "sourceId" IS NULL) AS units,
      (SELECT count(*)::int FROM campaign_members WHERE "campaignId" = ${campaignId} AND role = ${CampaignRole.PLAYER}) AS players,
      (SELECT count(*)::int FROM characters WHERE "campaignId" = ${campaignId} AND type = ${CharacterType.PLAYER} AND status = ${CharacterStatus.ACTIVE}) AS "activePlayerCharacters",
      (SELECT count(*)::int FROM characters WHERE "campaignId" = ${campaignId} AND status = ${CharacterStatus.PENDING}) AS "pendingDrafts",
      (SELECT count(*)::int FROM battle_scenes WHERE "campaignId" = ${campaignId}) AS battles,
      (SELECT count(*)::int FROM battle_scenes WHERE "campaignId" = ${campaignId} AND status IN (${BattleStatus.ACTIVE}, ${BattleStatus.COMPLETED})) AS "battlesStarted",
      (SELECT count(*)::int FROM scenario_pages WHERE "campaignId" = ${campaignId}) AS "scenarioPages",
      (SELECT count(*)::int FROM slide_decks WHERE "campaignId" = ${campaignId}) AS decks,
      (SELECT count(*)::int FROM campaign_tracks WHERE "campaignId" = ${campaignId}) AS tracks,
      (SELECT count(*)::int FROM ai_credentials WHERE "userId" = ${userId}) AS "aiKeys",
      (SELECT "demoOwnerId" IS NOT NULL FROM campaigns WHERE id = ${campaignId}) AS "demoCopy",
      ${checklistFlagSql(campaignId, userId)}
  `);

    return row;
}

type PlayerRow = {
    activeCharacter: number;
    pendingCharacter: number;
    joinedBattle: number;
    sheetSeen: boolean;
} & ChecklistFlag;

async function readPlayerRow(
    campaignId: string,
    userId: string
): Promise<PlayerRow> {
    const [row] = await prisma.$queryRaw<PlayerRow[]>(Prisma.sql`
    SELECT
      (SELECT count(*)::int FROM characters WHERE "campaignId" = ${campaignId} AND "controlledBy" = ${userId} AND type = ${CharacterType.PLAYER} AND status = ${CharacterStatus.ACTIVE}) AS "activeCharacter",
      (SELECT count(*)::int FROM characters WHERE "campaignId" = ${campaignId} AND "controlledBy" = ${userId} AND status = ${CharacterStatus.PENDING}) AS "pendingCharacter",
      (SELECT count(*)::int FROM battle_participants p JOIN battle_scenes b ON b.id = p."battleId"
        WHERE b."campaignId" = ${campaignId} AND b.status IN (${BattleStatus.ACTIVE}, ${BattleStatus.COMPLETED}) AND p."controlledBy" = ${userId}) AS "joinedBattle",
      EXISTS (SELECT 1 FROM user_onboarding_flags WHERE "userId" = ${userId} AND key = ${PLAYER_SHEET_SEEN_KEY}) AS "sheetSeen",
      ${checklistFlagSql(campaignId, userId)}
  `);

    return row;
}

export async function readOnboardingSnapshot(
    campaignId: string,
    userId: string,
    isDM: boolean
): Promise<OnboardingSnapshot> {
    if (isDM) {
        const { checklistFlag, demoCopy, ...dm } = await readDmRow(
            campaignId,
            userId
        );

        return {
            facts: { role: 'dm', dm },
            checklistFlag,
            demoCopy: !!demoCopy,
        };
    }

    const row = await readPlayerRow(campaignId, userId);

    return {
        facts: {
            role: 'player',
            player: {
                ownCharacter:
                    row.activeCharacter > 0
                        ? 'active'
                        : row.pendingCharacter > 0
                          ? 'pending'
                          : 'none',
                sheetSeen: row.sheetSeen,
                joinedBattle: row.joinedBattle > 0,
            },
        },
        checklistFlag: row.checklistFlag,
        demoCopy: false,
    };
}
