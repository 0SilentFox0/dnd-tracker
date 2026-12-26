/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({
    unstable_cache: (fn: unknown) => fn,
    revalidateTag: vi.fn(),
}));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: vi.fn(async () => undefined) },
}));

import { listOperation } from '../list';

import '@/lib/server/systems/registry';
import feats from '@/data/templates/srd-5.2/feats.json';
import srdRules from '@/data/templates/srd-5.2/rules.json';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { buildStartOrder } from '@/lib/server/battles/mutations/start/start-battle-handler';
import {
    buildSheetFor,
    loadSheetCharacter,
} from '@/lib/server/characters/core/read/sheet-handler';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { rollInitiative } from '@/lib/utils/battle/turn/initiative/roll-initiative';
import type { Ruleset } from '@/lib/utils/rules';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CharacterListItem } from '@/types/characters';

const tag = `initiative-${randomUUID().slice(0, 8)}`;

const json = (value: unknown) => value as Prisma.InputJsonValue;

const SRD_RULES = RulesetSchema.parse(srdRules);

const STATIC: Ruleset = {
    ...SRD_RULES,
    initiative: { ...SRD_RULES.initiative, mode: 'static' },
};

const DEX_14 = 2;

const PROFICIENCY = 2;

const STORED = 10;

const listed = async (rules: Ruleset) => {
    const ctx = {
        access: { isDM: true, userId: tag, campaign: { id: tag, rules } },
        campaignId: tag,
    } as unknown as Parameters<typeof listOperation.run>[0];

    const [row] = (await listOperation.run(ctx, {
        maxHp: true,
    })) as unknown as CharacterListItem[];

    return row.sheetInitiative;
};

const onSheet = async (rules: Ruleset) => {
    const { initiative, initiativeRolled } = await buildSheetFor(
        (await loadSheetCharacter(tag))!,
        { isDM: true, isOwner: false } as never,
        { maxLevel: 20, rules }
    );

    return { initiative, ...(initiativeRolled && { initiativeRolled }) };
};

const useRules = (rules: Ruleset) =>
    prisma.campaign.update({ where: { id: tag }, data: { rules: json(rules) } });

describe.skipIf(!isLocalDevDatabaseEnv())('initiative of a hero with Alert', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: { id: tag, email: `${tag}@test.invalid`, displayName: tag },
        });
        await prisma.campaign.create({
            data: {
                id: tag,
                name: tag,
                inviteCode: tag,
                dmUserId: tag,
                rules: json(SRD_RULES),
            },
        });

        const alert = feats.find((f) => f.slug === 'srd-2024_alert')!;

        await prisma.feat.create({
            data: {
                id: `${tag}-alert`,
                campaignId: tag,
                name: alert.name,
                type: alert.type,
                abilities: json(alert.abilities),
            },
        });
        await prisma.gameClass.create({
            data: {
                id: `${tag}-fighter`,
                campaignId: tag,
                name: 'Fighter',
                hitDie: 10,
            },
        });
        await prisma.character.create({
            data: {
                id: tag,
                campaignId: tag,
                type: CharacterType.PLAYER,
                status: CharacterStatus.ACTIVE,
                controlledBy: tag,
                name: tag,
                class: 'fighter',
                race: 'human',
                level: 1,
                classes: [{ classId: `${tag}-fighter`, level: 1 }],
                dexterity: 14,
                initiative: STORED,
                feats: json([{ id: `${tag}-alert`, source: 'dm' }]),
            },
        });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { id: tag } });
        await prisma.user.deleteMany({ where: { id: tag } });
        await prisma.$disconnect();
    });

    it("rolled: the DM's card and the sheet show what the battle adds to the die", async () => {
        await useRules(SRD_RULES);

        const { order } = await buildStartOrder(
            tag,
            tag,
            [
                {
                    id: tag,
                    type: ParticipantSourceType.CHARACTER,
                    side: ParticipantSide.ALLY,
                },
            ],
            null,
            SRD_RULES
        );

        const [{ total, roll }] = rollInitiative(
            order,
            () => 0.5,
            SRD_RULES
        ).rolls;

        expect(total - roll).toBe(DEX_14 + PROFICIENCY);

        const shown = { initiative: total - roll, initiativeRolled: true };

        expect(await onSheet(SRD_RULES)).toEqual(shown);
        expect(await listed(SRD_RULES)).toEqual(shown);
    });

    it('static: both show the stored base with the bonus of the feat', async () => {
        await useRules(STATIC);

        const shown = { initiative: STORED + PROFICIENCY };

        expect(await onSheet(STATIC)).toEqual(shown);
        expect(await listed(STATIC)).toEqual(shown);
    });
});
