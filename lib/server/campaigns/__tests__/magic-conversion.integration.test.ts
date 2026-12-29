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

const log = vi.hoisted(() => ({ broken: false }));

// the class rows are cached by Next, which is not running here
vi.mock('next/cache', () => ({
    unstable_cache: (load: unknown) => load,
    revalidateTag: () => undefined,
}));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: vi.fn(async () => undefined) },
}));
vi.mock('@/lib/server/characters/log', async (original) => {
    const real =
        await original<typeof import('@/lib/server/characters/log')>();

    return {
        writeCharacterLog: async (
            ...args: Parameters<typeof real.writeCharacterLog>
        ) => {
            if (log.broken) throw new Error('log is down');

            return real.writeCharacterLog(...args);
        },
    };
});

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import { previewConversion } from '@/lib/server/campaigns/rules-history/convert/prepare';
import { readRulesVersion } from '@/lib/server/campaigns/rules-history/read';
import { restoreRulesVersion } from '@/lib/server/campaigns/rules-history/restore';
import { restParty } from '@/lib/server/characters/core/rest-handler';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';
import { parseRules } from '@/lib/utils/rules/schema';

const marker = `magic-conv-${randomUUID().slice(0, 8)}`;

const dm = `${marker}-dm`;

// short: a copy key is `<level>:<spellId>` and the sheet bounds its length
const spellId = `mc-${randomUUID().slice(0, 8)}`;

const rulesOf = (persistResources: boolean) => ({
    system: { key: 'dnd5e' },
    outOfCombat: { persistResources, xp: false },
});

const SPENT = { '2': 1, '3': 2 };

const rage = { used: 1, rest: 'long' };

const START = { hp: 5, slotsSpent: SPENT, charges: { rage } };

let campaignId = '';

let heroId = '';

const actor = () => sessionDmActor(campaignId, dm);

const createHero = async () =>
    (
        await prisma.character.create({
            data: {
                campaignId,
                type: CharacterType.PLAYER,
                status: CharacterStatus.ACTIVE,
                controlledBy: dm,
                name: marker,
                class: 'wizard',
                race: 'human',
                level: 5,
                spellSlots: {
                    '1': { max: 4 },
                    '2': { max: 3 },
                    '3': { max: 2 },
                },
                knownSpells: [spellId],
                resources: START,
            },
        })
    ).id;

const resources = async () =>
    (
        await prisma.character.findUniqueOrThrow({
            where: { id: heroId },
            select: { resources: true },
        })
    ).resources as Record<string, unknown>;

const setResources = (next: object) =>
    prisma.character.update({
        where: { id: heroId },
        data: { resources: next as Prisma.InputJsonValue },
    });

const stored = async () =>
    (
        await prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { rules: true },
        })
    ).rules;

const versions = () =>
    prisma.campaignRulesVersion.count({ where: { campaignId } });

const logs = () =>
    prisma.characterLog.findMany({
        where: { characterId: heroId, kind: 'magic_convert' },
        orderBy: { createdAt: 'asc' },
    });

const patchOf = (payment: MagicPayment) => ({ magicLayers: { payment } });

const preview = async (payment: MagicPayment) =>
    (await previewConversion(actor(), patchOf(payment)))!;

const save = (payment: MagicPayment, conversion: string) =>
    updateCampaignRules(actor(), { ...patchOf(payment), conversion });

const switchTo = async (payment: MagicPayment) => {
    const view = await preview(payment);

    await save(payment, view.expected);

    return view;
};

const mana = (used: number) => ({
    'pool:magic:mana': { used, rest: 'long' },
});

describe.skipIf(!isLocalDevDatabaseEnv())('switching the payment', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: dm,
                email: `${dm}@example.invalid`,
                displayName: marker,
            },
        });
    });

    beforeEach(async () => {
        log.broken = false;
        await prisma.campaign.deleteMany({ where: { name: marker } });
        campaignId = (
            await prisma.campaign.create({
                data: {
                    name: marker,
                    dmUserId: dm,
                    inviteCode: randomUUID(),
                    rules: rulesOf(true),
                },
            })
        ).id;
        await prisma.spell.create({
            data: {
                id: spellId,
                campaignId,
                name: 'Spark',
                level: 1,
                type: 'target',
                damageType: 'damage',
            },
        });
        heroId = await createHero();
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        await prisma.user.deleteMany({ where: { id: dm } });
    });

    it('turns slots into mana: sheet, version and log together', async () => {
        const view = await switchTo('mana');

        expect(view.heroes[0].after).toMatchObject({
            kind: 'mana',
            left: 14,
            max: 27,
        });
        expect(await resources()).toEqual({
            hp: 5,
            charges: { rage, ...mana(13) },
        });
        expect(await stored()).toMatchObject(patchOf('mana'));
        expect(await versions()).toBe(2);

        const [entry, ...rest] = await logs();

        expect(rest).toEqual([]);
        expect(entry.data).toMatchObject({
            from: 'system',
            to: 'mana',
            before: { slotsSpent: SPENT },
            after: { charges: mana(13) },
        });
    });

    it('gives the exact slots back right away', async () => {
        await switchTo('mana');

        const view = await switchTo('system');

        expect(view.heroes[0].exact).toBe(true);
        expect(await resources()).toEqual(START);
    });

    it('restores a version with the exact reserve', async () => {
        await switchTo('mana');

        const version = await readRulesVersion(actor(), '1');

        expect(version.restore.blocked).toBeNull();
        expect(version.conversion?.heroes[0].exact).toBe(true);

        await restoreRulesVersion(actor(), '1', {
            expected: version.expected,
            conversion: version.conversion!.expected,
        });

        expect(await stored()).toEqual(rulesOf(true));
        expect(await resources()).toEqual(START);
    });

    it('keeps the share when the mana comes back in tens', async () => {
        await switchTo('mana');
        await switchTo('system');

        const tens = [20, 30, 50, 60, 70, 90, 100, 110, 130];

        const patch = {
            magicLayers: { payment: 'mana' as const, prices: tens },
        };

        const conversion = (await previewConversion(actor(), patch))!;

        expect(conversion.heroes[0].exact).toBe(false);

        await updateCampaignRules(actor(), {
            ...patch,
            conversion: conversion.expected,
        });

        expect((await resources()).charges).toEqual({ rage, ...mana(130) });
    });

    it('answers stale instead of waiting for a hero another writer holds', async () => {
        const { expected } = await preview('mana');

        let release = () => {};

        const held = new Promise<void>((resolve) => {
            release = resolve;
        });

        let locked = () => {};

        const taken = new Promise<void>((resolve) => {
            locked = resolve;
        });

        const writer = prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM characters WHERE id = ${heroId} FOR UPDATE`;
            locked();
            await held;
        });

        await taken;

        try {
            await expect(save('mana', expected)).rejects.toMatchObject({
                message: API_ERRORS.MAGIC_CONVERSION_STALE,
                status: 409,
            });
        } finally {
            release();
            await writer;
        }

        expect(await stored()).toEqual(rulesOf(true));
        expect(await resources()).toEqual(START);
    });

    it('refuses a rollback whose hero table is out of date', async () => {
        await switchTo('mana');

        const version = await readRulesVersion(actor(), '1');

        await setResources({ charges: mana(20) });

        await expect(
            restoreRulesVersion(actor(), '1', {
                expected: version.expected,
                conversion: version.conversion!.expected,
            })
        ).rejects.toMatchObject({
            message: API_ERRORS.MAGIC_CONVERSION_STALE,
            status: 409,
        });
        expect(await stored()).toMatchObject(patchOf('mana'));
        expect(await resources()).toEqual({ charges: mana(20) });
    });

    it('recounts after a cast', async () => {
        await switchTo('mana');
        await setResources({ hp: 5, charges: { rage, ...mana(5) } });

        const view = await switchTo('system');

        expect(view.heroes[0].exact).toBe(false);
        expect((await resources()).slotsSpent).toEqual({ '3': 1 });
    });

    it('does not bring back what a long rest restored', async () => {
        await switchTo('mana');

        await restParty(
            {
                userId: dm,
                isDM: true,
                campaign: {
                    id: campaignId,
                    maxLevel: 20,
                    rules: parseRules(await stored()),
                },
            } as unknown as CampaignAccessResult,
            { kind: 'long', characterIds: [heroId] }
        );

        const view = await switchTo('system');

        expect(view.heroes[0].exact).toBe(false);
        expect((await resources()).slotsSpent).toBeUndefined();
    });

    const refusedAsStale = async (change: () => Promise<unknown>) => {
        const { expected } = await preview('mana');

        await change();

        const before = await resources();

        await expect(save('mana', expected)).rejects.toMatchObject({
            message: API_ERRORS.MAGIC_CONVERSION_STALE,
            status: 409,
        });
        expect(await stored()).toEqual(rulesOf(true));
        expect(await versions()).toBe(0);
        expect(await resources()).toEqual(before);
        expect(await logs()).toEqual([]);
    };

    it('refuses when the reserve changed after the preview', () =>
        refusedAsStale(() => setResources({ slotsSpent: { '1': 4 } })));

    it('refuses when a hero was created after the preview', () =>
        refusedAsStale(createHero));

    it('leaves nothing behind when the log fails', async () => {
        const { expected } = await preview('mana');

        log.broken = true;

        await expect(save('mana', expected)).rejects.toThrow('log is down');
        expect(await stored()).toEqual(rulesOf(true));
        expect(await versions()).toBe(0);
        expect(await resources()).toEqual(START);
    });

    it('shows a full reserve and keeps the sheet when nothing is kept', async () => {
        await prisma.campaign.update({
            where: { id: campaignId },
            data: { rules: rulesOf(false) },
        });

        const view = await switchTo('mana');

        expect(view.persists).toBe(false);
        expect(view.heroes[0].after).toMatchObject({ left: 27, max: 27 });
        expect(await resources()).toEqual(START);
    });

    it('prepares copies and spends on them', async () => {
        // only a class-mode hero may cast from a higher level, so lower spells fill its places
        const wizard = await prisma.gameClass.create({
            data: {
                campaignId,
                name: marker,
                caster: 'full',
                spellcastingAbility: 'intelligence',
            },
        });

        await prisma.campaign.update({
            where: { id: campaignId },
            data: { rules: { ...rulesOf(true), classes: { enabled: true } } },
        });

        await prisma.character.update({
            where: { id: heroId },
            data: {
                classes: [{ classId: wizard.id, level: 5 }],
                resources: { slotsSpent: { '1': 2 } },
            },
        });

        const view = await switchTo('copies');

        expect(view.heroes[0].prepared).toEqual([
            { spell: 'Spark', level: 1, count: 4 },
            { spell: 'Spark', level: 2, count: 3 },
            { spell: 'Spark', level: 3, count: 2 },
        ]);
        expect(await resources()).toMatchObject({
            copies: {
                [`1:${spellId}`]: 4,
                [`2:${spellId}`]: 3,
                [`3:${spellId}`]: 2,
            },
            charges: { [`pool:magic:copy:2:${spellId}`]: { used: 1 } },
        });
        expect((await resources()).slotsSpent).toBeUndefined();
    });
});
