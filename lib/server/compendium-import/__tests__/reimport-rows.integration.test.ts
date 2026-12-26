import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const localDb = await vi.hoisted(async () => {
    const { isLocalDevDatabaseEnv, singleConnectionDatabaseUrl } = await import(
        '@/lib/server/test-support/local-db'
    );

    if (!isLocalDevDatabaseEnv()) return false;

    for (const key of ['DATABASE_URL', 'DIRECT_URL'] as const)
        process.env[key] = singleConnectionDatabaseUrl(key);

    return true;
});

vi.mock('@/lib/cache/tags', async (original) => ({
    ...(await original<object>()),
    invalidateReference: vi.fn(),
}));

import { prismaImportRepository } from '../repository';
import { confirmImport, type ImportInput, previewImport } from '../service';

import { prisma } from '@/lib/db';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { withCampaignContentWrite } from '@/lib/server/content/write';

const userId = randomUUID(),
    secret = 'synthetic-reimport-rows-integration-secret';

let campaignId: string;

const actor = () => ({
    campaignId,
    userId,
    isDM: true,
    via: 'session' as const,
    scopes: null,
});

const file = (hp: number) => ({
    _meta: { edition: 'classic', sources: [{ json: 'HB' }] },
    spell: [
        {
            name: 'Quiet Light',
            source: 'HB',
            level: 1,
            school: 'V',
            time: [{ number: 1, unit: 'action' }],
            range: { type: 'point', distance: { type: 'self' } },
            duration: [{ type: 'instant' }],
            entries: [`A light of ${hp} candles nobody hears.`],
        },
    ],
    monster: [
        {
            name: 'Mild Beast',
            source: 'HB',
            ac: [12],
            hp: { average: hp },
            str: 14,
            dex: 10,
            con: 10,
            int: 6,
            wis: 10,
            cha: 6,
            cr: '1',
        },
    ],
    race: [{ name: 'Quiet Folk', source: 'HB', entries: [`${hp} of them.`] }],
});

const attack = (name: string) => ({
    name,
    type: 'melee',
    attackBonus: 3,
    damageType: 'slashing',
    damageDice: '1d6',
});

const ability = (id: string) => ({
    id,
    name: id,
    trigger: { event: 'passive' },
    effects: [
        { kind: 'modifyStat', stat: 'armor', flat: 1 },
        { kind: 'modifyStat', stat: 'strength', flat: 2 },
    ],
});

async function commit(root: object, key: string) {
    const input: ImportInput = { json: JSON.stringify(root) };

    const { token } = await previewImport(
        actor(),
        input,
        secret,
        prismaImportRepository
    );

    return confirmImport(
        actor(),
        input,
        token,
        key,
        secret,
        prismaImportRepository
    );
}

const stored = () =>
    Promise.all([
        prisma.spell.findFirstOrThrow({ where: { campaignId } }),
        prisma.unit.findFirstOrThrow({ where: { campaignId } }),
        prisma.race.findFirstOrThrow({ where: { campaignId } }),
    ]);

const edit = (kind: 'spells' | 'units' | 'races', id: string, body: object) => {
    const resource = CONTENT_RESOURCES[kind] as AnyContentResource;

    return withCampaignContentWrite(campaignId, async () =>
        resource.update(
            actor(),
            await resource.find(actor(), id, 'write'),
            resource.schemas.update.parse(body)
        )
    );
};

describe.skipIf(!localDb)('a second import over the rows of the DM', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: userId,
                email: `${userId}@reimport-rows.example.test`,
                displayName: 'Reimport rows DM',
            },
        });
        campaignId = (
            await createCampaignFromBundle({
                userId,
                name: `Reimport rows ${userId}`,
                bundle: null,
                system: { key: 'dnd5e' },
            })
        ).campaign.id;
    });
    afterAll(async () => {
        await prisma.campaign.deleteMany({
            where: { id: campaignId, dmUserId: userId },
        });
        await prisma.user.deleteMany({ where: { id: userId } });
        await prisma.$disconnect();
    });

    it('keeps effects, attacks, abilities and the fields the file does not name', async () => {
        await commit(file(20), 'first');

        const [spell, unit, race] = await stored();

        const mine = {
            spells: {
                spellEffects: [
                    { kind: 'heal', amount: '1d8' },
                    { kind: 'tempHp', amount: 5 },
                ],
                raceModifiers: [
                    { raceId: race.id, percent: 50 },
                    { raceId: 'dm-race', percent: -20 },
                ],
            },
            units: {
                attacks: ['Claw', 'Bite', 'Spit'].map(attack),
                abilities: [ability('dm-one'), ability('dm-two')],
                immunities: ['fire', 'poison'],
                knownSpells: [spell.id],
                spellcasting: { spells: [{ spellId: spell.id, castLevel: 2 }] },
                initiative: 4,
            },
            races: { abilities: [ability('dm-one'), ability('dm-two')] },
        };

        await edit('spells', spell.id, mine.spells);
        await edit('units', unit.id, mine.units);
        await edit('races', race.id, mine.races);

        const before = await stored();

        for (const key of ['same', 'same-again']) {
            const report = await commit(file(20), key);

            expect(report.counts).toMatchObject({ created: 0, updated: 0 });
            expect(await stored()).toEqual(before);
        }

        for (const key of ['revised', 'revised-again']) {
            const report = await commit(file(33), key);

            expect(report.issueCounts.LOCAL_CONFLICT).toBeUndefined();

            const after = await stored();

            expect(after[0]).toMatchObject(mine.spells);
            expect(after[1]).toMatchObject({ ...mine.units, maxHp: 33 });
            expect(after[2]).toMatchObject(mine.races);
            expect(after[0].description).toContain('33 candles');
        }
    });
});
