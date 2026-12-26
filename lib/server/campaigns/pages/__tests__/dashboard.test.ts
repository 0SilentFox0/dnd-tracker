import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    character: { count: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
    scenarioPage: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
    battleScene: { findMany: vi.fn() },
    battleParticipant: { findFirst: vi.fn() },
    worldMap: { count: vi.fn(), findFirst: vi.fn() },
    worldReveal: { findMany: vi.fn() },
    campaign: { findUnique: vi.fn() },
}));

const latestPublishedVersion = vi.hoisted(() => vi.fn());

const bakedStatsFor = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/characters/operations/list-baked-stats', () => ({
    bakedStatsFor,
}));
vi.mock('@/lib/server/templates/publish/publish', () => ({
    latestPublishedVersion,
}));

import {
    readDmDashboard,
    readPlayerDashboard,
    readPlayerNavState,
    sourceUpdateState,
} from '@/lib/server/campaigns/pages/dashboard';
import { parseRules } from '@/lib/utils/rules/schema';

const d20 = parseRules({ system: { key: 'dnd5e' } });

const wfrp = parseRules({ system: { key: 'wfrp' } });

// what the table holds for a hero of a base without these columns
const GRIM_HERO = {
    id: 'h1',
    name: 'Otto',
    level: 1,
    armorClass: 10,
    speed: 30,
    constitution: 10,
    archetype: null,
    characteristics: { base: { s: 35, t: 42, wp: 40 }, move: 4 },
};

const GRIM_FIGURES = {
    level: null,
    armorClass: null,
    speed: null,
    figures: [
        { label: { message: 'gameTerms.stats.wounds' }, value: 15 },
        { label: { message: 'gameTerms.stats.move' }, value: 4 },
    ],
};

const FORBIDDEN = ['participants', 'map', 'snapshot', 'skills', 'abilities'];

function selectsOf(): object[] {
    return Object.values(db).flatMap((m) =>
        typeof m === 'function'
            ? []
            : Object.values(m).flatMap((fn) =>
                  fn.mock.calls.map((c) => c[0]?.select).filter(Boolean)
              )
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    db.character.count.mockResolvedValue(2);
    db.character.findMany.mockResolvedValue([]);
    db.scenarioPage.findMany.mockResolvedValue([{ id: 'p1', title: 'Акт 1' }]);
    db.battleScene.findMany.mockResolvedValue([]);
    db.worldMap.findFirst.mockResolvedValue(null);
    db.$queryRaw.mockResolvedValue([]);
    db.campaign.findUnique.mockResolvedValue({ createdFromId: null });
    bakedStatsFor.mockResolvedValue(new Map());
});

describe('readDmDashboard', () => {
    it('повертає кількість, сторінки та бої з вузьким select', async () => {
        db.battleScene.findMany.mockResolvedValue([
            { id: 'b1', name: 'Бій', status: 'prepared' },
        ]);

        const res = await readDmDashboard('c1', d20);

        expect(res).toEqual({
            pendingDrafts: 2,
            scenarioPages: [{ id: 'p1', title: 'Акт 1' }],
            battles: [{ id: 'b1', name: 'Бій', status: 'prepared' }],
            sourceUpdate: null,
            latestSession: null,
            lastGameSession: null,
            party: [],
            worldMap: null,
        });

        const arg = db.battleScene.findMany.mock.calls[0][0];

        expect(arg.where.status.in).toEqual(['prepared', 'active']);
        expect(arg.select).toEqual({ id: true, name: true, status: true });
    });

    it('активний бій першим і не більше трьох (сортування в БД)', async () => {
        await readDmDashboard('c1', d20);

        const arg = db.battleScene.findMany.mock.calls[0][0];

        expect(arg.orderBy).toEqual([{ status: 'asc' }, { createdAt: 'desc' }]);
        expect(arg.take).toBe(3);
    });

    it('returns the active player roster and root map for the dashboard', async () => {
        db.character.findMany.mockResolvedValue([
            {
                id: 'h1',
                name: 'Ліра',
                level: 5,
                race: 'Ельфійка',
                class: 'Чарівниця',
                avatar: null,
                armorClass: 15,
                speed: 30,
            },
        ]);
        db.worldMap.findFirst.mockResolvedValue({
            id: 'm1',
            name: 'Briarwood',
            imageUrl: 'https://example.com/map.webp',
        });

        const res = await readDmDashboard('c1', d20);

        expect(res.party).toHaveLength(1);
        expect(res.worldMap).toEqual({
            id: 'm1',
            name: 'Briarwood',
            imageUrl: 'https://example.com/map.webp',
        });
        expect(db.character.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    campaignId: 'c1',
                    type: 'player',
                    status: 'active',
                },
                select: expect.objectContaining({ id: true, name: true }),
            })
        );
        expect(db.worldMap.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { campaignId: 'c1', parentMarkerId: null },
                select: { id: true, name: true, imageUrl: true },
            })
        );
    });

    it('shows the armour class and speed the sheet computes, not the stored ones', async () => {
        db.character.findMany.mockResolvedValue([
            {
                id: 'h1',
                name: 'Lyra',
                level: 5,
                armorClass: 15,
                speed: 30,
                constitution: 10,
            },
        ]);
        bakedStatsFor.mockResolvedValue(
            new Map([['h1', { maxHp: 30, armorClass: 18, speed: 40 }]])
        );

        const { party } = await readDmDashboard('c1', d20);

        expect(party[0]).toMatchObject({
            armorClass: 18,
            speed: 40,
            figures: [],
        });
        expect(bakedStatsFor).toHaveBeenCalledTimes(1);
    });

    it('returns the last scene with its last played and next chapter, ', async () => {
        db.$queryRaw.mockResolvedValueOnce([
            {
                id: 's1',
                title: 'The old bridge',
                subtitle: 'Dusk',
                status: 'ready',
                playedAt: null,
                sectionIds: ['a', 'b', 'c'],
                titles: ['Arrival', 'Toll', 'Crossing'],
                playedIds: ['a', 'b'],
            },
        ]);

        const res = await readDmDashboard('c1', d20);

        expect(res.latestSession).toEqual({
            id: 's1',
            title: 'The old bridge',
            subtitle: 'Dusk',
            playedAt: null,
            lastChapter: { id: 'b', title: 'Toll' },
            nextChapter: { id: 'c', title: 'Crossing' },
        });
    });

    it('a fully played scene has no next chapter', async () => {
        db.$queryRaw.mockResolvedValueOnce([
            {
                id: 's1',
                title: 'Done',
                subtitle: null,
                status: 'played',
                playedAt: new Date('2026-11-21T18:00:00.000Z'),
                sectionIds: ['a', 'b'],
                titles: ['One', 'Two'],
                playedIds: ['a', 'b'],
            },
        ]);

        const res = await readDmDashboard('c1', d20);

        expect(res.latestSession?.nextChapter).toBeNull();
        expect(res.latestSession?.lastChapter).toEqual({
            id: 'b',
            title: 'Two',
        });
        expect(res.latestSession?.playedAt).toBe('2026-11-21T18:00:00.000Z');
    });

    it('returns the last ended game session with its headline', async () => {
        const headline = { battles: 2, victories: 1 };

        db.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([
            {
                id: 'gs1',
                name: 'Session 3',
                startedAt: new Date('2026-12-01T18:00:00Z'),
                endedAt: new Date('2026-12-01T21:30:00Z'),
                headline,
            },
        ]);

        const res = await readDmDashboard('c1', d20);

        expect(res.lastGameSession).toEqual({
            id: 'gs1',
            name: 'Session 3',
            startedAt: '2026-12-01T18:00:00.000Z',
            endedAt: '2026-12-01T21:30:00.000Z',
            headline,
        });
        expect(res.latestSession).toBeNull();
    });

    it('names the figures of the hero by the rules of the campaign and drops the raw columns', async () => {
        db.character.findMany.mockResolvedValue([GRIM_HERO]);

        expect((await readDmDashboard('c1', wfrp)).party).toEqual([
            { id: 'h1', name: 'Otto', ...GRIM_FIGURES },
        ]);

        const {
            constitution: _constitution,
            archetype: _archetype,
            characteristics: _characteristics,
            ...shown
        } = GRIM_HERO;

        expect((await readDmDashboard('c1', d20)).party).toEqual([
            { ...shown, figures: [] },
        ]);
    });

    it('shows the hit points of the built hero, as the sheet and the list do', async () => {
        db.character.findMany.mockResolvedValue([
            GRIM_HERO,
            { ...GRIM_HERO, id: 'h2' },
        ]);
        bakedStatsFor.mockResolvedValue(new Map([['h1', { maxHp: 19 }]]));

        const { party } = await readDmDashboard('c1', wfrp);

        expect(party.map((h) => h.figures[0].value)).toEqual([19, 15]);
        expect(bakedStatsFor).toHaveBeenCalledTimes(1);
    });

    it('builds the figures from rows without the free text, the history and the unworn items', async () => {
        db.character.findMany.mockResolvedValue([GRIM_HERO]);

        await readDmDashboard('c1', wfrp);

        // the second read feeds the build: egress is the budget here
        expect(db.character.findMany.mock.calls[1][0]).toEqual({
            where: { id: { in: ['h1'] } },
            omit: {
                notes: true,
                notesAuthorId: true,
                goals: true,
                reviewNote: true,
                seenLevel: true,
                languages: true,
                alignment: true,
                createdAt: true,
                updatedAt: true,
            },
            include: {
                inventory: {
                    omit: { backpack: true, stash: true, updatedAt: true },
                },
            },
        });
    });

    it('select без важких полів', async () => {
        await readDmDashboard('c1', d20);

        selectsOf().forEach((s) =>
            FORBIDDEN.forEach((k) => expect(s).not.toHaveProperty(k))
        );
    });
});

describe('readPlayerDashboard', () => {
    beforeEach(() => {
        db.worldMap.findFirst.mockResolvedValue(null);
        db.worldReveal.findMany.mockResolvedValue([]);
    });

    it('без героя — порожній результат без запиту учасника', async () => {
        db.character.findFirst.mockResolvedValue(null);

        expect(await readPlayerDashboard('c1', 'u1', d20)).toEqual({
            hero: null,
            activeBattle: null,
            worldMap: null,
        });
        expect(db.battleParticipant.findFirst).not.toHaveBeenCalled();
    });

    it('герой без бою', async () => {
        db.character.findFirst.mockResolvedValue({ id: 'h1' });
        db.battleParticipant.findFirst.mockResolvedValue(null);

        expect(await readPlayerDashboard('c1', 'u1', d20)).toEqual({
            hero: { id: 'h1', figures: [] },
            activeBattle: null,
            worldMap: null,
        });
    });

    it('names the figures of the hero by the rules of the campaign', async () => {
        db.character.findFirst.mockResolvedValue(GRIM_HERO);
        db.battleParticipant.findFirst.mockResolvedValue(null);

        expect((await readPlayerDashboard('c1', 'u1', wfrp)).hero).toEqual({
            id: 'h1',
            name: 'Otto',
            ...GRIM_FIGURES,
        });
    });

    it('shows the player the hit points of the built hero', async () => {
        db.character.findFirst.mockResolvedValue(GRIM_HERO);
        db.character.findMany.mockResolvedValue([GRIM_HERO]);
        db.battleParticipant.findFirst.mockResolvedValue(null);
        bakedStatsFor.mockResolvedValue(new Map([['h1', { maxHp: 19 }]]));

        const { hero } = await readPlayerDashboard('c1', 'u1', wfrp);

        expect(hero?.figures[0].value).toBe(19);
    });

    it('fogged root map carries the player reveals, also without a hero', async () => {
        db.worldMap.findFirst.mockResolvedValue({
            id: 'm1',
            name: 'World',
            imageUrl: '/w.webp',
            fogEnabled: true,
            width: 1000,
            height: 500,
            revealRadius: 0.04,
        });
        db.worldReveal.findMany.mockResolvedValue([
            { shape: { t: 'p', x: 0.5, y: 0.5 } },
        ]);
        db.character.findFirst.mockResolvedValue(null);

        expect((await readPlayerDashboard('c1', 'u1', d20)).worldMap).toEqual({
            id: 'm1',
            name: 'World',
            imageUrl: '/w.webp',
            fog: {
                width: 1000,
                height: 500,
                radius: 0.04,
                shapes: [{ t: 'p', x: 0.5, y: 0.5 }],
            },
        });
        expect(db.worldReveal.findMany).toHaveBeenCalledWith({
            where: {
                map: { campaignId: 'c1', parentMarkerId: null },
                character: { controlledBy: 'u1' },
            },
            select: { shape: true },
        });
    });

    it('map without fog has no veil', async () => {
        db.worldMap.findFirst.mockResolvedValue({
            id: 'm1',
            name: 'World',
            imageUrl: '/w.webp',
            fogEnabled: false,
            width: 1000,
            height: 500,
            revealRadius: 0.04,
        });
        db.character.findFirst.mockResolvedValue(null);

        expect((await readPlayerDashboard('c1', 'u1', d20)).worldMap).toEqual({
            id: 'm1',
            name: 'World',
            imageUrl: '/w.webp',
        });
    });

    it('герой у бою — hp з tempHp, where з кампанією й active', async () => {
        db.character.findFirst.mockResolvedValue({ id: 'h1' });
        db.battleParticipant.findFirst.mockResolvedValue({
            battleId: 'b1',
            currentHp: 5,
            maxHp: 20,
            tempHp: 3,
        });

        const res = await readPlayerDashboard('c1', 'u1', d20);

        expect(res.activeBattle).toEqual({
            battleId: 'b1',
            hp: { current: 5, max: 20, temp: 3 },
        });
        expect(db.battleParticipant.findFirst.mock.calls[0][0].where).toEqual({
            sourceId: 'h1',
            sourceType: 'character',
            battle: { campaignId: 'c1', status: 'active' },
        });
        selectsOf().forEach((s) =>
            FORBIDDEN.forEach((k) => expect(s).not.toHaveProperty(k))
        );
    });
});

describe('sourceUpdateState', () => {
    const setup = (opts: {
        createdFromId?: string | null;
        source?: number | null;
        sync?: {
            sourceCampaignId: string;
            sourceVersion: number | null;
        } | null;
    }) => {
        db.campaign.findUnique.mockImplementation(
            async ({ where }: { where: { id: string } }) =>
                where.id === 'c1'
                    ? {
                          createdFromId: opts.createdFromId ?? null,
                          sourceSync: opts.sync ?? null,
                      }
                    : opts.source == null
                      ? null
                      : { contentVersion: opts.source }
        );
    };

    it('is null without a source', async () => {
        setup({});

        expect(await sourceUpdateState('c1')).toBeNull();
        expect(db.campaign.findUnique).toHaveBeenCalledTimes(1);
    });

    it('is null when the source is gone', async () => {
        setup({ createdFromId: 's1', source: null });

        expect(await sourceUpdateState('c1')).toBeNull();
    });

    it('has updates when the source is ahead of the synced version', async () => {
        setup({
            createdFromId: 's1',
            source: 5,
            sync: { sourceCampaignId: 's1', sourceVersion: 3 },
        });

        expect(await sourceUpdateState('c1')).toEqual({
            sourceVersion: 5,
            hasUpdates: true,
        });
    });

    it('has no updates when versions match', async () => {
        setup({
            createdFromId: 's1',
            source: 3,
            sync: { sourceCampaignId: 's1', sourceVersion: 3 },
        });

        expect(await sourceUpdateState('c1')).toMatchObject({
            hasUpdates: false,
        });
    });

    it.each([
        [
            'null synced version (old clones)',
            { sourceCampaignId: 's1', sourceVersion: null },
        ],
        ['no sync row', null],
        [
            'sync row for another source',
            { sourceCampaignId: 'other', sourceVersion: 9 },
        ],
    ])('treats %s as having updates', async (_n, sync) => {
        setup({ createdFromId: 's1', source: 1, sync });

        expect(await sourceUpdateState('c1')).toEqual({
            sourceVersion: 1,
            hasUpdates: true,
        });
    });

    describe('layered campaign', () => {
        const layered = (published: number | null) => {
            latestPublishedVersion.mockResolvedValue(published);
            db.campaign.findUnique.mockImplementation(
                async ({ where }: { where: { id: string } }) =>
                    where.id === 'c1'
                        ? {
                              createdFromId: null,
                              baseSourceId: 's1',
                              baseVersion: 5,
                              sourceSync: null,
                          }
                        : { contentVersion: 9 }
            );
        };

        it('ignores edits of the template that were never published', async () => {
            layered(5);

            expect(await sourceUpdateState('c1')).toEqual({
                sourceVersion: 9,
                hasUpdates: false,
            });
        });

        it('has updates once a newer version is published', async () => {
            layered(7);

            expect(await sourceUpdateState('c1')).toEqual({
                sourceVersion: 9,
                hasUpdates: true,
            });
        });

        it('has none for a template that was never published', async () => {
            layered(null);

            expect(await sourceUpdateState('c1')).toMatchObject({
                hasUpdates: false,
            });
        });
    });

    it('readDmDashboard exposes the version only when updates exist', async () => {
        setup({
            createdFromId: 's1',
            source: 5,
            sync: { sourceCampaignId: 's1', sourceVersion: 3 },
        });

        expect((await readDmDashboard('c1', d20)).sourceUpdate).toEqual({
            sourceVersion: 5,
        });

        setup({
            createdFromId: 's1',
            source: 3,
            sync: { sourceCampaignId: 's1', sourceVersion: 3 },
        });

        expect((await readDmDashboard('c1', d20)).sourceUpdate).toBeNull();
    });
});

describe('readPlayerNavState', () => {
    it('returns the world flag and the active battle id without loading the hero card', async () => {
        db.worldMap.count.mockResolvedValue(1);
        db.character.findFirst.mockResolvedValue({ id: 'h1' });
        db.battleParticipant.findFirst.mockResolvedValue({ battleId: 'b1' });

        expect(await readPlayerNavState('c1', 'u1')).toEqual({
            hasWorld: true,
            activeBattleId: 'b1',
        });
        expect(db.character.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({ select: { id: true } })
        );
    });

    it('has no battle id for a player without a hero', async () => {
        db.worldMap.count.mockResolvedValue(0);
        db.character.findFirst.mockResolvedValue(null);

        expect(await readPlayerNavState('c1', 'u1')).toEqual({
            hasWorld: false,
            activeBattleId: undefined,
        });
        expect(db.battleParticipant.findFirst).not.toHaveBeenCalled();
    });
});
