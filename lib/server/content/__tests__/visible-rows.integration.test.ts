import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { contentLayer, invalidateCampaignLayer } from '@/lib/db/content-layer';
import { createScopedDatabase } from '@/lib/server/content/write-context';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const scoped = createScopedDatabase(raw.$extends(contentLayer()));

vi.mock('@/lib/db', () => ({
    get prisma() {
        return scoped;
    },
}));

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { contentPreviewState } from '@/lib/server/assistant/actions/content/preview';
import { findCustomConditionUsage } from '@/lib/server/campaigns/rules/condition-usage';
import { featInUse } from '@/lib/server/feats/feat-usage';
import { featUpdateError } from '@/systems/d20/server/content/background-usage';

const marker = `usage-${randomUUID()}`;

const template = `${marker}-tpl`;

const layered = `${marker}-layered`;

const plain = `${marker}-plain`;

const feat = (name: string) => `${marker}-feat-${name}`;

const spell = (name: string) => `${marker}-spell-${name}`;

const KEY = 'custom:paci';

const marks = [{ condition: KEY }];

const campaign = (id: string, extra: object = {}) =>
    raw.campaign.create({
        data: {
            id,
            name: id,
            dmUserId: marker,
            inviteCode: randomUUID(),
            ...extra,
        },
    });

const conditionSpells = async (campaignId: string) =>
    (await findCustomConditionUsage(campaignId, KEY)).spells.map((s) => [
        s.id,
        s.name,
    ]);

describe.skipIf(!isLocalDevDatabaseEnv())(
    'usage checks in a campaign on a template',
    () => {
        beforeAll(async () => {
            await raw.user.create({
                data: {
                    id: marker,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                },
            });
            await campaign(template);
            await campaign(plain);
            await campaign(layered, { baseSourceId: template, baseVersion: 2 });

            const version = { sourceCampaignId: template, validFrom: 1 };

            const updatedAt = new Date();

            const background = (name: string, featName: string) => ({
                id: `${marker}-bg-${name}`,
                name,
                originFeatId: feat(featName),
                updatedAt,
            });

            await raw.backgroundBase.createMany({
                data: [
                    { ...background('kept', 'kept'), ...version },
                    { ...background('changed', 'changed'), ...version },
                    { ...background('hidden', 'hidden'), ...version },
                    { ...background('closed', 'closed'), ...version, validTo: 2 },
                    { ...background('later', 'later'), ...version, validFrom: 3 },
                ],
            });
            await raw.background.create({
                data: {
                    ...background('changed', 'other'),
                    id: `${marker}-bg-local`,
                    campaignId: layered,
                    sourceId: `${marker}-bg-changed`,
                },
            });
            await raw.campaignContentHide.create({
                data: {
                    campaignId: layered,
                    table: 'backgrounds',
                    id: `${marker}-bg-hidden`,
                },
            });

            const spellRow = (name: string) => ({
                id: spell(name),
                name,
                type: 'target',
                damageType: 'all',
                spellEffects: marks,
            });

            await raw.spellBase.createMany({
                data: ['a kept', 'b changed', 'c cleared'].map((name) => ({
                    ...spellRow(name),
                    ...version,
                })),
            });
            await raw.spell.createMany({
                data: [
                    {
                        ...spellRow('b renamed'),
                        campaignId: layered,
                        sourceId: spell('b changed'),
                    },
                    {
                        ...spellRow('c local'),
                        campaignId: layered,
                        sourceId: spell('c cleared'),
                        spellEffects: [],
                    },
                    { ...spellRow('d plain'), campaignId: plain },
                ],
            });
            await raw.gameClass.create({
                data: {
                    campaignId: plain,
                    name: 'Calmer',
                    features: [{ level: 1, abilities: marks }],
                },
            });
            await raw.character.create({
                data: {
                    id: `${marker}-hero`,
                    campaignId: layered,
                    type: 'player',
                    name: 'Hero',
                    class: 'Fighter',
                    race: 'Human',
                    controlledBy: marker,
                    backgroundId: `${marker}-bg-kept`,
                },
            });
            invalidateCampaignLayer();
        });

        afterAll(async () => {
            const campaignId = { startsWith: marker };

            const base = { where: { sourceCampaignId: template } };

            await raw.character.deleteMany({ where: { campaignId } });
            await raw.background.deleteMany({ where: { campaignId } });
            await raw.spell.deleteMany({ where: { campaignId } });
            await raw.gameClass.deleteMany({ where: { campaignId } });
            await raw.campaignContentHide.deleteMany({ where: { campaignId } });
            await raw.backgroundBase.deleteMany(base);
            await raw.spellBase.deleteMany(base);
            await raw.campaign.deleteMany({ where: { id: campaignId } });
            await raw.user.deleteMany({ where: { id: marker } });
            await raw.$disconnect();
        });

        it.each([
            ['kept', true],
            ['other', true],
            ['changed', false],
            ['hidden', false],
            ['closed', false],
            ['later', false],
        ])(
            'a feat of a template background counts as the campaign sees it: %s',
            async (name, used) => {
                expect(await featInUse(layered, feat(name))).toBe(used);
                expect(await featInUse(plain, feat(name))).toBe(false);
            }
        );

        it('a condition is found in template spells, a changed one once and under its public id', async () => {
            expect(await conditionSpells(layered)).toEqual([
                [spell('a kept'), 'a kept'],
                [spell('b changed'), 'b renamed'],
            ]);
            expect(await conditionSpells(plain)).toEqual([
                [spell('d plain'), 'd plain'],
            ]);
            expect(
                (await findCustomConditionUsage(plain, KEY)).classes
            ).toMatchObject([{ name: 'Calmer' }]);
        });

        it('the assistant preview of a feat lists the template backgrounds that grant it', async () => {
            const preview = async (name: string) =>
                (
                    await contentPreviewState(
                        { campaignId: layered } as never,
                        'feats',
                        feat(name),
                        {}
                    )
                ).tables.backgrounds.map((row) => row.id);

            expect(await preview('kept')).toEqual([`${marker}-bg-kept`]);
            expect(await preview('other')).toEqual([`${marker}-bg-changed`]);
            expect(await preview('hidden')).toEqual([]);
        });

        it('the picks of an origin feat stay while a hero has its template background', async () => {
            const change = (name: string) =>
                featUpdateError(
                    layered,
                    { id: feat(name), choices: [] },
                    {
                        choices: [
                            {
                                id: 'asi',
                                label: 'Scores',
                                kind: 'abilityScore',
                                points: 1,
                            },
                        ],
                    }
                );

            expect(await change('kept')).toBe(API_ERRORS.BACKGROUND_ASI_IN_USE);
            expect(await change('other')).toBeNull();
        });
    }
);
