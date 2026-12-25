import type { Prisma } from '@prisma/client';

import type { WorldIds } from './battle-world';

import { prisma } from '@/lib/db';
import { invalidateCampaignLayer } from '@/lib/db/content-layer';

/** `plain`: rows of the campaign itself; `layered`: rows of a published template under the campaign */
export type LibraryKind = 'plain' | 'layered';

const SPELLS = 400;

const UNITS = 200;

const KNOWN = 12;

const TEXT = 'What this entry does, told at the length of a real one. '.repeat(
    25
);

const SPELL = {
    name: 'Fire bolt',
    type: 'target',
    damageType: 'damage',
    level: 1,
    dice: 1,
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
    spellEffects: [
        {
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType: 'fire',
        },
    ],
} satisfies Omit<Prisma.SpellUncheckedCreateInput, 'campaignId'>;

const unitId = (ids: WorldIds, n: number) => `${ids.campaign}-unit-${n}`;

const raceId = (ids: WorldIds, n: number) => `${ids.campaign}-race-${n}`;

const knownId = (ids: WorldIds, n: number) => `${ids.campaign}-spell-${n}`;

export const worldSpell = (ids: WorldIds) => ({ ...SPELL, id: ids.spell });

function spellRows(ids: WorldIds) {
    return [
        worldSpell(ids),
        {
            ...SPELL,
            id: ids.transformSpell,
            name: 'Shape of a beast',
            spellEffects: [
                {
                    kind: 'transform',
                    options: [unitId(ids, 1), unitId(ids, 2)],
                    revertAtZero: true,
                    duration: { rounds: 5 },
                },
            ],
        },
        {
            ...SPELL,
            id: ids.summonSpell,
            name: 'Call of the pack',
            targeting: { kind: 'self' },
            spellEffects: [
                { kind: 'summon', group: ' race 3', tier: 4, count: 1 },
            ],
        },
        ...Array.from({ length: SPELLS }, (_, n) => ({
            ...SPELL,
            id: knownId(ids, n),
            name: `Spell ${n}`,
            description: TEXT,
            ...(n === 0 && { cost: 'reaction' }),
            ...(n === 1 && {
                cost: 'reaction',
                // nobody has a slot for it, so it is read and offers no window
                level: 5,
                spellEffects: [{ kind: 'interruptCast' }],
            }),
        })),
    ];
}

const raceRows = (ids: WorldIds) =>
    Array.from({ length: 10 }, (_, n) => ({
        id: raceId(ids, n),
        name: `Race ${n}`,
        updatedAt: new Date(),
    }));

const unitRows = (ids: WorldIds) =>
    Array.from({ length: UNITS }, (_, n) => ({
        id: unitId(ids, n),
        name: `Unit ${n}`,
        raceId: raceId(ids, n % 10),
        level: 1 + (n % 7),
        maxHp: 30 + n,
        statblock: { traits: TEXT },
    }));

export const libraryKnownSpells = (ids: WorldIds): string[] => [
    ids.spell,
    ids.transformSpell,
    ids.summonSpell,
    ...Array.from({ length: KNOWN }, (_, n) => knownId(ids, n)),
];

export async function dropLibrary({ campaign, template }: WorldIds) {
    const base = { where: { sourceCampaignId: template } };

    await prisma.spellBase.deleteMany(base);
    await prisma.raceBase.deleteMany(base);
    await prisma.unitBase.deleteMany(base);
    await prisma.campaignContentHide.deleteMany({
        where: { campaignId: campaign },
    });
    invalidateCampaignLayer();
}

/** In the layered world the campaign also has a spell of its own over a template one and hides another. */
export async function seedLibrary(ids: WorldIds, kind: LibraryKind) {
    if (kind === 'plain') {
        const own = { campaignId: ids.campaign };

        await prisma.race.createMany({
            data: raceRows(ids).map((row) => ({ ...row, ...own })),
        });
        await prisma.unit.createMany({
            data: unitRows(ids).map((row) => ({ ...row, ...own })),
        });
        await prisma.spell.createMany({
            data: spellRows(ids).map((row) => ({ ...row, ...own })),
        });

        return;
    }

    const released = { sourceCampaignId: ids.template, validFrom: 1 };

    await prisma.raceBase.createMany({
        data: raceRows(ids).map((row) => ({ ...row, ...released })),
    });
    await prisma.unitBase.createMany({
        data: unitRows(ids).map((row) => ({ ...row, ...released })),
    });
    await prisma.spellBase.createMany({
        data: spellRows(ids).map((row) => ({ ...row, ...released })),
    });
    await prisma.campaign.update({
        where: { id: ids.campaign },
        data: { baseSourceId: ids.template, baseVersion: 1 },
    });
    await prisma.campaignContentHide.create({
        data: {
            campaignId: ids.campaign,
            table: 'spells',
            id: knownId(ids, 2),
        },
    });
    await prisma.spell.update({
        where: { id: knownId(ids, 0), campaignId: ids.campaign },
        data: { name: 'Spell of the campaign' },
    });
}
