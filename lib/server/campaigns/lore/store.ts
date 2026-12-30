import { LORE_TEMPLATES } from '@/lib/constants/campaign/lore';
import { prisma } from '@/lib/db';
import type { Translator } from '@/lib/i18n/translate/translator';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { jsonContentInput } from '@/lib/utils/common/records/json';
import { EMPTY_DOC, isDocEmpty, stripSecrets } from '@/lib/utils/scenario/doc';
import type { CampaignLore, LoreChapter } from '@/types/campaign/lore';
import type { BookLoreChapter } from '@/types/rule-book';

const emptyLore = (): CampaignLore => ({
    chapters: LORE_TEMPLATES.map((template) => ({
        id: template,
        template,
        title: '',
        doc: EMPTY_DOC,
    })),
    version: 0,
});

const isStoredChapters = (value: unknown): value is LoreChapter[] =>
    Array.isArray(value) &&
    value.every(
        (c) => isRecord(c) && typeof c.id === 'string' && isRecord(c.doc)
    );

export async function readCampaignLore(
    campaignId: string
): Promise<CampaignLore> {
    const row = await prisma.campaignLore.findUnique({
        where: { campaignId },
        select: { chapters: true, version: true },
    });

    return row && isStoredChapters(row.chapters)
        ? { chapters: row.chapters, version: row.version }
        : emptyLore();
}

/** Returns null on a version mismatch (stale write or a concurrent first save). */
export async function saveCampaignLore(
    campaignId: string,
    expectedVersion: number,
    chapters: LoreChapter[]
): Promise<CampaignLore | null> {
    const data = { chapters: jsonContentInput(chapters) };

    if (expectedVersion === 0) {
        try {
            await prisma.campaignLore.create({
                data: { campaignId, ...data },
            });
        } catch (e) {
            if ((e as { code?: string }).code === 'P2002') return null;

            throw e;
        }

        return { chapters, version: 1 };
    }

    const { count } = await prisma.campaignLore.updateMany({
        where: { campaignId, version: expectedVersion },
        data: { ...data, version: { increment: 1 } },
    });

    // not re-read: a later writer's version would pass as ours
    return count === 0 ? null : { chapters, version: expectedVersion + 1 };
}

/** What the book shows, to the DM as well: a chapter left empty goes away with its title. */
export function loreForPlayers(
    lore: CampaignLore,
    t: Translator
): BookLoreChapter[] {
    return lore.chapters.flatMap(({ id, template, title, doc }) => {
        const visible = stripSecrets(doc);

        if (isDocEmpty(visible)) return [];

        return [
            {
                id,
                title:
                    title.trim() || t(`ruleBook.lore.templates.${template}`),
                doc: visible,
            },
        ];
    });
}
