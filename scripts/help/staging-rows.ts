import { Prisma } from '@prisma/client';

import { LORE_TEMPLATES } from '@/lib/constants/campaign/lore';
import { CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { createCharacter } from '@/lib/server/characters/operations/create';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { jsonContentInput } from '@/lib/utils/common/records/json';
import { notificationHref } from '@/lib/utils/notifications/href';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { LoreChapter, LoreTemplate } from '@/types/campaign/lore';

const GRIM_HERO = 'Gerda Thornwood';

const rulesOf = async (campaignId: string) =>
    parseRules(
        (
            await prisma.campaign.findUniqueOrThrow({
                where: { id: campaignId },
                select: { rules: true },
            })
        ).rules
    );

const GRIM_BASE = {
    ws: 38,
    bs: 31,
    s: 33,
    t: 36,
    i: 34,
    ag: 40,
    dex: 29,
    int: 32,
    wp: 37,
    fel: 28,
};

async function grimCharacteristics(campaignId: string) {
    const system = ruleSystemOf(await rulesOf(campaignId));

    return {
        ...system.characteristics.defaults?.(),
        base: GRIM_BASE,
        fate: 2,
    };
}

/** The sheet of the Grim shots: every tab of the system needs a hero */
export async function ensureGrimHero(campaignId: string, userId: string) {
    const find = () =>
        prisma.character.findFirst({
            where: { campaignId, name: GRIM_HERO },
            select: { id: true },
        });

    if (!(await find())) {
        const response = await createCharacter(
            new Request('http://localhost', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    name: GRIM_HERO,
                    type: CharacterType.PLAYER,
                    controlledBy: userId,
                    race: 'Human',
                    characteristics: await grimCharacteristics(campaignId),
                }),
            }),
            campaignId,
            sessionDmActor(campaignId, userId)
        );

        if (!response.ok)
            throw new Error(`The Grim hero: ${await response.text()}`);
    }

    const hero = await find();

    if (!hero) throw new Error('The Grim hero was not created.');

    await prisma.character.update({
        where: { id: hero.id },
        data: { experience: 600 },
    });

    return hero.id;
}

/** A class level whose choices are not made yet: the sheet marks it */
export async function ensureLevelUp(campaignId: string) {
    const id = demoIds(campaignId).characters.cleric;

    const { classes } = await prisma.character.findUniqueOrThrow({
        where: { id },
        select: { classes: true },
    });

    const [first, ...rest] = classes as Prisma.JsonObject[];

    await prisma.character.update({
        where: { id },
        data: { level: 6, classes: [{ ...first, level: 6 }, ...rest] },
    });

    return id;
}

const firstAcquaintance = (campaignId: string) =>
    prisma.acquaintance.findFirstOrThrow({
        where: { campaignId, name: 'Ivo Pell' },
        select: { id: true, sourcePageId: true, sourceSectionId: true },
    });

export async function ensureJournalEntry(campaignId: string) {
    const person = await firstAcquaintance(campaignId);

    const id = `${campaignId}entry`;

    await prisma.acquaintanceEntry.upsert({
        where: { id },
        create: {
            id,
            acquaintanceId: person.id,
            pageId: person.sourcePageId,
            sectionId: person.sourceSectionId,
            text: 'Lent the party a brass tuning pin and asked for it back.',
        },
        update: {},
    });
}

export async function ensureMarkerNote(
    campaignId: string,
    authorUserId: string
) {
    const marker = await prisma.worldMarker.findFirstOrThrow({
        where: { map: { campaignId }, name: 'Listening Grove' },
        select: { id: true },
    });

    const id = `${campaignId}note`;

    await prisma.worldNote.upsert({
        where: { id },
        create: {
            id,
            markerId: marker.id,
            authorUserId,
            visibility: 'public',
            text: 'The roots answer if you hum the third note.',
        },
        update: {},
    });
}

/** Opening the page reads it, so every run makes it unread again */
export async function ensureUnseenAcquaintance(
    campaignId: string,
    userId: string
) {
    const { id: refId } = await firstAcquaintance(campaignId);

    const key = { userId, type: 'acquaintance', refId };

    await prisma.playerNotification.upsert({
        where: { userId_type_refId: key },
        create: {
            ...key,
            campaignId,
            href: notificationHref(campaignId, 'acquaintance', refId),
        },
        update: { readAt: null },
    });
}

/** A scale in the rules: the sheet shows its number */
export async function ensureScale(campaignId: string) {
    const { rules } = await prisma.campaign.findUniqueOrThrow({
        where: { id: campaignId },
        select: { rules: true },
    });

    const { scales } = parseRules(rules);

    if (scales.list.length) return;

    await prisma.campaign.update({
        where: { id: campaignId },
        data: {
            rules: {
                ...(rules as Prisma.JsonObject),
                scales: {
                    list: [READY_SCALES.courage.build(3)],
                    seeded: ['courage'],
                },
            },
        },
    });
}

const loreChapter = (
    template: LoreTemplate,
    ...paragraphs: string[]
): LoreChapter => ({
    id: template,
    template,
    title: '',
    doc: {
        type: 'doc',
        content: paragraphs.map((text) => ({
            type: 'paragraph',
            ...(text && { content: [{ type: 'text', text }] }),
        })),
    },
});

const LORE_TEXTS: Partial<Record<LoreTemplate, string[]>> = {
    world: [
        'The Vale is a long green valley between two mountain ridges. Its villages live by the river and trade at the autumn fair.',
        'Old stone markers stand along every road. Nobody remembers who raised them, but travellers still leave bread at their feet.',
    ],
    history: [
        'Forty winters ago the river flooded and the lower town was rebuilt on the hill. The drowned streets are still there on a clear day.',
    ],
};

/** The lore editor and the first section of the rule book */
export const ensureLore = (campaignId: string) => {
    const chapters = jsonContentInput(
        LORE_TEMPLATES.map((template) =>
            loreChapter(template, ...(LORE_TEXTS[template] ?? ['']))
        )
    );

    return prisma.campaignLore.upsert({
        where: { campaignId },
        create: { campaignId, chapters, version: 1 },
        update: { chapters },
    });
};
