import { PrismaClient } from '@prisma/client';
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

const queries: string[] = [];

const localDb = await vi.hoisted(async () => {
    const { isLocalDevDatabaseEnv, singleConnectionDatabaseUrl } = await import(
        '@/lib/server/test-support/local-db'
    );

    if (!isLocalDevDatabaseEnv()) return false;

    for (const key of ['DATABASE_URL', 'DIRECT_URL'] as const)
        process.env[key] = singleConnectionDatabaseUrl(key);

    return true;
});

// `lib/db` takes a client left on globalThis
vi.mock('@/lib/db', async (importOriginal) => {
    const client = new PrismaClient({
        log: [{ emit: 'event', level: 'query' }],
    });

    client.$on('query', ({ query }) => queries.push(query));
    Object.assign(globalThis, { prisma: client });

    return importOriginal();
});

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { saveScenarioContent } from '@/lib/server/scenario/action-service';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import type {
    RichDoc,
    ScenarioContent,
    ScenarioRow,
    ScenarioSection,
} from '@/types/campaign/scenario';

const userId = randomUUID();

let campaignId: string;

let otherCampaignId: string;

const doc = (text = ''): RichDoc => ({
    type: 'doc',
    content: text
        ? [{ type: 'paragraph', content: [{ type: 'text', text }] }]
        : [],
});

type Bound = Partial<Pick<ScenarioRow, 'battleId' | 'slide'>>;

const row = (id: string, bound: Bound = {}): ScenarioRow => ({
    id,
    story: doc(),
    notes: doc(),
    ...bound,
});

const section = (
    id: string,
    rows: ScenarioRow[],
    reveal?: ScenarioSection['reveal']
): ScenarioSection => ({
    id,
    title: id,
    played: false,
    rows,
    ...(reveal && { reveal }),
});

const contentOf = (...sections: ScenarioSection[]): ScenarioContent => ({
    legend: [],
    sections,
});

const createPage = async (
    content: ScenarioContent,
    campaign = campaignId
) =>
    (
        await prisma.scenarioPage.create({
            data: {
                campaignId: campaign,
                kind: 'scene',
                title: 'Page',
                content: JSON.parse(JSON.stringify(content)),
                version: 1,
            },
            select: { id: true },
        })
    ).id;

const createBattle = async (campaign = campaignId) =>
    (
        await prisma.battleScene.create({
            data: { campaignId: campaign, name: 'Battle' },
            select: { id: true },
        })
    ).id;

const createDeck = async (slideIds: string[], campaign = campaignId) =>
    (
        await prisma.slideDeck.create({
            data: {
                campaignId: campaign,
                title: 'Deck',
                slides: slideIds.map((id) => ({ id })),
            },
            select: { id: true },
        })
    ).id;

const save = (pageId: string, content: ScenarioContent, version = 1) =>
    saveScenarioContent(
        sessionDmActor(campaignId, userId),
        pageId,
        content,
        version,
        false
    );

const counted = async (run: () => Promise<unknown>) => {
    queries.length = 0;
    await run();
    // the engine reports the last statement a tick after the promise settles
    await new Promise((resolve) => setTimeout(resolve, 20));

    return [...queries];
};

const reads = (sent: string[], table: string) =>
    sent.filter((q) => q.startsWith('SELECT') && q.includes(`"${table}"`))
        .length;

describe.skipIf(!localDb)('bindings of a saved scenario page', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: userId,
                email: `${userId}@scenario-bindings.example.test`,
                displayName: 'Bindings DM',
            },
        });

        const create = async (name: string) =>
            (
                await createCampaignFromBundle({
                    userId,
                    name: `${name} ${userId}`,
                    bundle: null,
                    system: { key: 'dnd5e' },
                })
            ).campaign.id;

        campaignId = await create('Bindings');
        otherCampaignId = await create('Bindings other');
    });

    beforeEach(async () => {
        const where = { campaignId: { in: [campaignId, otherCampaignId] } };

        await prisma.scenarioPage.deleteMany({ where });
        await prisma.battleScene.deleteMany({ where });
        await prisma.slideDeck.deleteMany({ where });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({
            where: {
                id: { in: [campaignId, otherCampaignId] },
                dmUserId: userId,
            },
        });
        await prisma.user.deleteMany({ where: { id: userId } });
        await prisma.$disconnect();
    });

    it('new bindings of every kind are accepted', async () => {
        const target = await createPage(contentOf(section('open', [])));

        const battleId = await createBattle();

        const deckId = await createDeck(['one', 'two']);

        const page = await createPage(contentOf());

        const saved = await save(
            page,
            contentOf(
                section(
                    's',
                    [
                        row('r1', {
                            battleId,
                            slide: { deckId, slideId: 'one' },
                        }),
                        row('r2', {
                            battleId,
                            slide: { deckId, slideId: 'two' },
                        }),
                    ],
                    {
                        mode: 'afterSection',
                        pageId: target,
                        sectionId: 'open',
                    }
                )
            )
        );

        expect(saved.version).toBe(2);
        expect(saved.content.sections[0].rows[1].battleId).toBe(battleId);
    });

    it('refuses a battle, slide or section the campaign does not have', async () => {
        const deckId = await createDeck(['one']);

        const battleId = await createBattle();

        const deletedBattle = await createBattle();

        await prisma.battleScene.delete({ where: { id: deletedBattle } });

        const foreignPage = await createPage(
            contentOf(section('open', [])),
            otherCampaignId
        );

        const ownPage = await createPage(contentOf(section('open', [])));

        const stored = contentOf(section('s', [row('r', { battleId })]));

        const page = await createPage(stored);

        const withRow = (bound: Bound) =>
            contentOf(
                section('s', [row('r', { battleId }), row('new', bound)])
            );

        const withReveal = (pageId: string, sectionId: string) =>
            contentOf(
                section('s', [row('r', { battleId })], {
                    mode: 'afterSection',
                    pageId,
                    sectionId,
                })
            );

        const slide = (deck: string, slideId = 'one') => ({
            slide: { deckId: deck, slideId },
        });

        const cases: [ScenarioContent, string][] = [
            [
                withRow({ battleId: await createBattle(otherCampaignId) }),
                API_ERRORS.BATTLE_UNAVAILABLE,
            ],
            [withRow({ battleId: deletedBattle }), API_ERRORS.BATTLE_UNAVAILABLE],
            [withRow({ battleId: deckId }), API_ERRORS.BATTLE_UNAVAILABLE],
            [
                withRow(slide(await createDeck(['one'], otherCampaignId))),
                API_ERRORS.SCENARIO_SLIDE_UNAVAILABLE,
            ],
            [withRow(slide(battleId)), API_ERRORS.SCENARIO_SLIDE_UNAVAILABLE],
            [
                withRow(slide(deckId, 'gone')),
                API_ERRORS.SCENARIO_SLIDE_UNAVAILABLE,
            ],
            [
                withReveal(foreignPage, 'open'),
                API_ERRORS.ASSISTANT_OPEN_SECTION_UNAVAILABLE,
            ],
            [
                withReveal(ownPage, 'gone'),
                API_ERRORS.ASSISTANT_OPEN_SECTION_UNAVAILABLE,
            ],
            [
                withReveal(battleId, 'open'),
                API_ERRORS.ASSISTANT_OPEN_SECTION_UNAVAILABLE,
            ],
        ];

        for (const [content, message] of cases)
            await expect(save(page, content)).rejects.toMatchObject({
                message,
                status: 422,
            });

        expect(
            await prisma.scenarioPage.findUniqueOrThrow({
                where: { id: page },
                select: { version: true, content: true },
            })
        ).toEqual({ version: 1, content: stored });
    });

    it('a stale version is refused before the bindings are looked at', async () => {
        const page = await createPage(contentOf());

        await expect(
            save(page, contentOf(section('s', [row('r', { battleId: 'x' })])), 7)
        ).rejects.toMatchObject({
            message: API_ERRORS.SCENARIO_CONFLICT,
            status: 409,
        });
    });

    it('bindings whose targets are gone block neither typing nor a copy of their section, another page may not take them', async () => {
        const battleId = await createBattle();

        const lost = {
            battleId,
            slide: { deckId: await createDeck([]), slideId: 'gone' },
        };

        const reveal = {
            mode: 'afterSection' as const,
            pageId: await createPage(contentOf()),
            sectionId: 'gone',
        };

        const page = await createPage(
            contentOf(section('s', [row('r', lost)], reveal))
        );

        await prisma.battleScene.delete({ where: { id: battleId } });

        const typed = { ...row('r', lost), story: doc('typed') };

        const saved = await save(
            page,
            contentOf(
                section('s', [typed], reveal),
                section('copy', [row('copy-r', lost)], reveal)
            )
        );

        expect(saved.version).toBe(2);
        expect(saved.content.sections[1].rows[0].battleId).toBe(battleId);

        const other = await createPage(contentOf());

        for (const [content, message] of [
            [
                contentOf(section('s', [row('r', { battleId })])),
                API_ERRORS.BATTLE_UNAVAILABLE,
            ],
            [
                contentOf(section('s', [row('r', { slide: lost.slide })])),
                API_ERRORS.SCENARIO_SLIDE_UNAVAILABLE,
            ],
            [
                contentOf(section('s', [], reveal)),
                API_ERRORS.ASSISTANT_OPEN_SECTION_UNAVAILABLE,
            ],
        ] as const)
            await expect(save(other, content)).rejects.toMatchObject({
                message,
                status: 422,
            });
    });

    it('a page that dropped a lost binding may not bring it back', async () => {
        const battleId = await createBattle(otherCampaignId);

        const page = await createPage(
            contentOf(section('s', [row('r', { battleId })]))
        );

        await save(page, contentOf(section('s', [row('r')])));

        await expect(
            save(page, contentOf(section('s', [row('r', { battleId })])), 2)
        ).rejects.toMatchObject({ message: API_ERRORS.BATTLE_UNAVAILABLE });
    });

    it('reads each kind of binding once, and none while the DM types', async () => {
        const target = await createPage(
            contentOf(section('a', []), section('b', []))
        );

        const battles = [await createBattle(), await createBattle()];

        const deckId = await createDeck(['0', '1', '2', '3', '4', '5']);

        // 8 battles, 8 slides, 4 reveals
        const bound = (text: string) =>
            contentOf(
                ...[0, 1, 2, 3].map((s) =>
                    section(
                        `s${s}`,
                        [0, 1].map((r) => ({
                            ...row(`r${s}-${r}`, {
                                battleId: battles[r],
                                slide: { deckId, slideId: String(s + r) },
                            }),
                            story: doc(text),
                        })),
                        {
                            mode: 'afterSection',
                            pageId: target,
                            sectionId: s % 2 ? 'a' : 'b',
                        }
                    )
                )
            );

        const page = await createPage(contentOf());

        const first = await counted(() => save(page, bound('first'), 1));

        expect(reads(first, 'battle_scenes')).toBe(1);
        expect(reads(first, 'slide_decks')).toBe(1);

        const typing = await counted(() => save(page, bound('typing'), 2));

        expect(reads(typing, 'battle_scenes')).toBe(0);
        expect(reads(typing, 'slide_decks')).toBe(0);
        // the page before the lock and again under it
        expect(reads(typing, 'scenario_pages')).toBe(2);
        expect(typing.length).toBeLessThanOrEqual(10);
    });
});
