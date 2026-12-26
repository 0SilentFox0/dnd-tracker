/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({
    unstable_cache: (fn: unknown) => fn,
    revalidateTag: vi.fn(),
}));
vi.mock(
    '@/lib/server/characters/operations/list-baked-stats',
    async (original) => {
        const actual =
            await original<
                typeof import('@/lib/server/characters/operations/list-baked-stats')
            >();

        return { bakedStatsFor: vi.fn(actual.bakedStatsFor) };
    }
);

import '@/lib/server/systems/registry';
import srdRules from '@/data/templates/srd-5.2/rules.json';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { ArmorModifierType } from '@/lib/constants/content/artifacts';
import { prisma } from '@/lib/db';
import { readDmDashboard } from '@/lib/server/campaigns/pages/dashboard';
import { listOperation } from '@/lib/server/characters/operations/list';
import { bakedStatsFor } from '@/lib/server/characters/operations/list-baked-stats';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import type { Ruleset } from '@/lib/utils/rules';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { CharacterListItem } from '@/types/characters';

const tag = `figures-${randomUUID().slice(0, 8)}`;

const json = (value: unknown) => value as Prisma.InputJsonValue;

const D20 = { id: `${tag}-d20`, rules: RulesetSchema.parse(srdRules) };

const GRIM = { id: `${tag}-wfrp`, rules: RulesetSchema.parse(WFRP_RULES) };

const passive = (id: string, ...stats: [stat: string, flat: number][]) => ({
    id,
    name: id,
    trigger: { event: 'passive' },
    effects: stats.map(([stat, flat]) => ({ kind: 'modifyStat', stat, flat })),
});

// filled, so that a figure reading one of the omitted columns would differ
const UNREAD = {
    notes: 'notes',
    goals: json([{ id: 'g', text: 'goal', status: 'active' }]),
    languages: json(['Elvish']),
    alignment: 'Neutral Good',
    reviewNote: 'note',
    seenLevel: 1,
};

const hero = (
    campaignId: string,
    data: Partial<Prisma.CharacterUncheckedCreateInput>
) =>
    prisma.character.create({
        data: {
            ...UNREAD,
            id: `${campaignId}-hero`,
            campaignId,
            type: CharacterType.PLAYER,
            status: CharacterStatus.ACTIVE,
            controlledBy: tag,
            name: 'Hero',
            class: 'fighter',
            race: 'human',
            ...data,
        },
    });

const listed = async ({ id, rules }: { id: string; rules: Ruleset }) => {
    const ctx = {
        access: { isDM: true, userId: tag, campaign: { id, rules } },
        campaignId: id,
    } as unknown as Parameters<typeof listOperation.run>[0];

    const [row] = (await listOperation.run(ctx, {
        maxHp: true,
    })) as unknown as CharacterListItem[];

    return row;
};

/** The figures of the card, of the build behind it and of a build from the whole row */
async function figuresOf(campaign: { id: string; rules: Ruleset }) {
    const build = vi.mocked(bakedStatsFor);

    build.mockClear();

    const [card] = (await readDmDashboard(campaign.id, campaign.rules)).party;

    const narrow = (await build.mock.results[0].value).get(card.id);

    const rows = await prisma.character.findMany({
        where: { campaignId: campaign.id },
        include: { inventory: true },
    });

    const whole = (await build(campaign.id, rows)).get(card.id);

    return { card, narrow, whole, row: await listed(campaign) };
}

describe.skipIf(!isLocalDevDatabaseEnv())(
    'figures of the dashboard hero card (local DB)',
    () => {
        beforeAll(async () => {
            await prisma.user.create({
                data: {
                    id: tag,
                    email: `${tag}@test.invalid`,
                    displayName: tag,
                },
            });

            for (const { id, rules } of [D20, GRIM])
                await prisma.campaign.create({
                    data: {
                        id,
                        name: id,
                        inviteCode: id,
                        dmUserId: tag,
                        rules: json(rules),
                    },
                });

            await prisma.gameClass.create({
                data: {
                    id: `${D20.id}-fighter`,
                    campaignId: D20.id,
                    name: 'Fighter',
                    hitDie: 10,
                },
            });
            await prisma.artifact.createMany({
                data: [
                    {
                        id: `${tag}-mail`,
                        campaignId: D20.id,
                        name: 'Scale mail',
                        slot: 'armor',
                        modifiers: json([
                            {
                                type: ArmorModifierType.CATEGORY,
                                value: 'medium',
                            },
                            { type: ArmorModifierType.BASE, value: '14' },
                        ]),
                    },
                    {
                        id: `${tag}-ring`,
                        campaignId: D20.id,
                        name: 'Ring',
                        slot: 'ring',
                        abilities: json([
                            passive('ring', ['constitution', 4], ['armor', 1]),
                        ]),
                    },
                ],
            });
            // one campaign per write: the content layer refuses a mixed one
            for (const feat of [
                {
                    id: `${tag}-fleet`,
                    campaignId: D20.id,
                    name: 'Fleet',
                    abilities: json([passive('fleet', ['speed', 10])]),
                },
                {
                    id: `${tag}-hardy`,
                    campaignId: GRIM.id,
                    name: 'Hardy',
                    abilities: json([passive('hardy', ['wfrpT', 10])]),
                },
            ])
                await prisma.feat.create({ data: feat });

            await hero(D20.id, {
                level: 3,
                dexterity: 16,
                constitution: 12,
                classes: json([{ classId: `${D20.id}-fighter`, level: 3 }]),
                feats: json([{ id: `${tag}-fleet`, source: 'dm' }]),
                inventory: {
                    create: {
                        equipped: json({
                            armor: `${tag}-mail`,
                            ring1: `${tag}-ring`,
                        }),
                        backpack: json([{ name: 'rope' }]),
                        stash: json([`${tag}-mail`]),
                    },
                },
            });
            await hero(GRIM.id, {
                characteristics: json({
                    base: { s: 30, t: 30, wp: 30 },
                    move: 4,
                    talents: { [`${tag}-hardy`]: 1 },
                    // the cache every writer of `talents` stores beside them
                    talentStats: { charMods: { t: 10 } },
                }),
            });
        });

        afterAll(async () => {
            await prisma.campaign.deleteMany({
                where: { id: { in: [D20.id, GRIM.id] } },
            });
            await prisma.user.deleteMany({ where: { id: tag } });
            await prisma.$disconnect();
        });

        it('d20: armour, a stat item and a feat count as in the list', async () => {
            const { card, narrow, whole, row } = await figuresOf(D20);

            expect(narrow).toEqual(whole);
            expect([card.armorClass, card.speed]).toEqual([
                row.armorClass,
                whole?.speed,
            ]);
            expect(narrow?.maxHp).toBe(row.maxHp);
            // medium armour 14 + Dex 2 + ring 1; 30 ft + feat 10
            expect([card.armorClass, card.speed]).toEqual([17, 40]);
        });

        it('wfrp: the Wounds of a talent count as in the list', async () => {
            const { card, narrow, whole, row } = await figuresOf(GRIM);

            expect(narrow).toEqual(whole);
            expect(card.figures[0].value).toBe(row.maxHp);
            // SB 3 + 2 x TB 4 (Toughness 30 + 10) + WPB 3
            expect(row.maxHp).toBe(14);
        });
    }
);
