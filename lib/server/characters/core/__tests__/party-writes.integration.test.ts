/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const pusher = vi.hoisted(() => ({ trigger: vi.fn(async () => undefined) }));

vi.mock('@/lib/pusher/server', () => ({ pusherServer: pusher }));

import '@/lib/server/systems/registry';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { awardExperience } from '@/lib/server/characters/core/experience-handler';
import { restParty } from '@/lib/server/characters/core/rest-handler';
import { buildRestingParty } from '@/lib/server/characters/core/rest-party';
import { lockCharacters } from '@/lib/server/characters/lock';
import { withCharacterOperation } from '@/lib/server/characters/operation-context';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';

const tag = `partywr-${randomUUID().slice(0, 8)}`;

const id = (name: string) => `${tag}-${name}`;

const [TIRED, DEAD, CURSED, ABSENT] = ['tired', 'dead', 'cursed', 'absent'].map(id);

const PARTY = [TIRED, DEAD, CURSED];

const rules = {
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: true, xp: true },
};

const access = {
    userId: tag,
    isDM: true,
    campaign: { id: tag, maxLevel: 20, rules },
} as unknown as CampaignAccessResult;

const noRest = {
    id: 'curse',
    spellId: 'nightmare',
    name: 'Nightmares',
    casterId: 'hag',
    casterName: 'Hag',
    expiresAt: 100_000,
    modifiers: [{ kind: 'flag', flag: 'noRestBenefit' }],
};

const START: Record<string, { resources: object; sheetEffects?: object[] }> = {
    [TIRED]: { resources: { hp: 3, exhaustion: 2, slotsSpent: { '1': 2 } } },
    [DEAD]: { resources: { hp: 0, dead: true } },
    [CURSED]: {
        resources: { hp: 4, slotsSpent: { '1': 1 } },
        sheetEffects: [noRest],
    },
    [ABSENT]: { resources: { hp: 1 } },
};

const heroes = async () =>
    Object.fromEntries(
        (
            await prisma.character.findMany({
                where: { campaignId: tag },
                select: {
                    id: true,
                    resources: true,
                    experience: true,
                    sheetEffects: true,
                    updatedAt: true,
                },
            })
        ).map((h) => [h.id, h])
    );

const long = () => restParty(access, { kind: 'long', characterIds: PARTY });

describe.skipIf(!isLocalDevDatabaseEnv())('party writes', () => {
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
                rules: rules as unknown as Prisma.InputJsonValue,
                members: { create: { userId: tag, role: 'dm' } },
            },
        });
        await prisma.character.createMany({
            data: Object.keys(START).map((hero) => ({
                id: hero,
                campaignId: tag,
                type: CharacterType.PLAYER,
                status: CharacterStatus.ACTIVE,
                controlledBy: tag,
                name: hero,
                class: 'wizard',
                race: 'human',
            })),
        });
    });

    beforeEach(async () => {
        pusher.trigger.mockClear();
        await prisma.characterLog.deleteMany({ where: { campaignId: tag } });
        await prisma.campaign.update({
            where: { id: tag },
            data: {
                gameMinutes: 0,
                rules: rules as unknown as Prisma.InputJsonValue,
            },
        });

        for (const [hero, { resources, sheetEffects = [] }] of Object.entries(START))
            await prisma.character.update({
                where: { id: hero },
                data: {
                    resources,
                    sheetEffects: sheetEffects as Prisma.InputJsonValue,
                    experience: 50,
                },
            });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { id: tag } });
        await prisma.user.deleteMany({ where: { id: tag } });
        await prisma.$disconnect();
    });

    it('a long rest writes every hero its own result and nobody else', async () => {
        const before = await heroes();

        const out = await long();

        const after = await heroes();

        expect(after[TIRED].resources).toEqual({ exhaustion: 1 });
        expect(after[DEAD].resources).toEqual(START[DEAD].resources);
        expect(after[CURSED].resources).toEqual(START[CURSED].resources);
        expect(after[CURSED].sheetEffects).toEqual([]);
        expect(after[ABSENT]).toEqual(before[ABSENT]);

        for (const hero of PARTY) {
            expect(after[hero].updatedAt).not.toEqual(before[hero].updatedAt);
            expect(
                Math.abs(Date.now() - after[hero].updatedAt.getTime())
            ).toBeLessThan(60_000);
        }

        expect(out.characters).toHaveLength(PARTY.length);
        for (const { id: hero, resources } of out.characters)
            expect(after[hero].resources).toEqual(resources);
        expect(out.gameMinutes).toBe(480);

        const log = await prisma.characterLog.findMany({
            where: { campaignId: tag },
            select: { characterId: true, kind: true },
        });

        expect(log.map((l) => l.characterId).sort()).toEqual(
            [TIRED, CURSED].sort()
        );
    });

    it('a change that lands while the rest waits for the lock is kept', async () => {
        let rest: ReturnType<typeof restParty> | undefined;

        let changedAt = 0;

        await prisma.$transaction(async (tx) => {
            await lockCharacters(tx, [TIRED]);

            rest = restParty(access, { kind: 'short', characterIds: PARTY });

            await new Promise((resolve) => setTimeout(resolve, 300));

            await tx.character.update({
                where: { id: TIRED },
                data: { resources: { hp: 9, slotsSpent: { '1': 3 } } },
            });

            const [{ at }] = await tx.$queryRaw<
                Array<{ at: Date }>
            >`SELECT clock_timestamp() AS at`;

            changedAt = at.getTime();
        });
        await rest;

        const after = (await heroes())[TIRED];

        expect(after.resources).toEqual({
            hp: 9,
            slotsSpent: { '1': 3 },
            shortRestOpen: true,
        });
        expect(after.updatedAt.getTime()).toBeGreaterThanOrEqual(changedAt);
    });

    it('a failure after the rest leaves the heroes and the clock alone, and announces nothing', async () => {
        const before = await heroes();

        await expect(
            withCharacterOperation(tag, 'rest', { characterIds: PARTY }, async () => {
                await long();

                throw new Error('later step failed');
            })
        ).rejects.toThrow('later step failed');

        expect(await heroes()).toEqual(before);
        expect(
            await prisma.campaign.findUniqueOrThrow({
                where: { id: tag },
                select: { gameMinutes: true },
            })
        ).toEqual({ gameMinutes: 0 });
        expect(pusher.trigger).not.toHaveBeenCalled();
    });

    it('experience: one share for everybody, never below zero', async () => {
        await prisma.character.update({
            where: { id: TIRED },
            data: { experience: 1000 },
        });

        const award = (amount: number) =>
            awardExperience(access, {
                characterIds: PARTY,
                amount,
                split: false,
            });

        await award(100);

        const up = await heroes();

        expect(PARTY.map((h) => up[h].experience)).toEqual([1100, 150, 150]);
        expect(up[ABSENT].experience).toBe(50);

        const { characters } = await award(-200);

        const down = await heroes();

        expect(PARTY.map((h) => down[h].experience)).toEqual([900, 0, 0]);
        for (const c of characters)
            expect(down[c.id].experience).toBe(c.experience);
    });

    it('one context for the party builds the same heroes as their sheets, so a feat works in the rest', async () => {
        const stored = { ...rules, classes: { enabled: true } };

        // every production reader parses the stored rules, which seeds the ready mechanics
        const classRules = parseRules(stored);

        const party = [TIRED, ABSENT];

        await prisma.campaign.update({
            where: { id: tag },
            data: { rules: stored as unknown as Prisma.InputJsonValue },
        });

        const { id: classId } = await prisma.gameClass.create({
            data: { campaignId: tag, name: 'Bard', hitDie: 8 },
        });

        const { id: featId } = await prisma.feat.create({
            data: {
                campaignId: tag,
                name: 'Inspiring Leader',
                abilities: [
                    {
                        id: 'speech',
                        name: 'Speech',
                        trigger: { event: 'rest', kind: 'any' },
                        effects: [
                            {
                                kind: 'tempHp',
                                amount: { formula: 'hero_level' },
                                target: 'allAllies',
                            },
                        ],
                    },
                ],
            },
        });

        await prisma.character.update({
            where: { id: TIRED },
            data: {
                level: 4,
                classes: [{ classId, level: 4 }],
                feats: [{ id: featId, source: 'dm' }],
            },
        });

        const used = (hero: Awaited<ReturnType<typeof buildCharacterParticipant>>['participant']) => ({
            id: hero.basicInfo.sourceId,
            abilities: hero.battleData.resolvedAbilities,
            scores: hero.abilities,
            maxHp: hero.combatStats.maxHp,
        });

        const { shared, sheets, rest } = await withCharacterOperation(
            tag,
            'rest',
            { characterIds: party },
            async () => {
                const rows = await prisma.character.findMany({
                    where: { id: { in: party } },
                    include: { inventory: true },
                });

                const { members } = await buildRestingParty(tag, rows);

                const alone = await Promise.all(
                    rows.map((row) =>
                        buildCharacterParticipant(row, {
                            maxLevel: 20,
                            rules: classRules,
                        })
                    )
                );

                return {
                    shared: members.map((m) => used(m.participant)),
                    sheets: alone.map((a) => used(a.participant)),
                    rest: await restParty(
                        {
                            ...access,
                            campaign: { ...access.campaign, rules: classRules },
                        },
                        { kind: 'short', characterIds: party }
                    ),
                };
            }
        );

        expect(shared).toEqual(sheets);
        expect(rest.characters.map((c) => c.resources.tempHp)).toEqual([4, 4]);
    });
});
