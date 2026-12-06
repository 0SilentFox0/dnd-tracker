import { FEEDBACK_BUCKET } from '@/lib/constants/feedback';
import { DAY_MS } from '@/lib/constants/time';
import { prisma } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/admin';

const FOLDER_LIMIT = 1000;

const CHUNK = 50;

export async function sweepOrphanFeedbackImages(
    now = new Date()
): Promise<{ feedbackImagesDeleted: number }> {
    const bucket = createAdminClient().storage.from(FEEDBACK_BUCKET);

    const { data: folders, error } = await bucket.list('', {
        limit: FOLDER_LIMIT,
    });

    if (error || !folders) return { feedbackImagesDeleted: 0 };

    const cutoff = now.getTime() - DAY_MS;

    const stale: string[] = [];

    for (const folder of folders) {
        const { data: files } = await bucket.list(folder.name, {
            limit: FOLDER_LIMIT,
        });

        for (const file of files ?? []) {
            const created = file.created_at ? Date.parse(file.created_at) : NaN;

            if (created < cutoff) stale.push(`${folder.name}/${file.name}`);
        }
    }

    const orphans: string[] = [];

    for (let i = 0; i < stale.length; i += CHUNK) {
        const chunk = stale.slice(i, i + CHUNK);

        const used = await prisma.feedback.findMany({
            where: {
                OR: chunk.map((path) => ({
                    attachments: { array_contains: [path] },
                })),
            },
            select: { attachments: true },
        });

        const usedPaths = new Set(
            used.flatMap((row) =>
                Array.isArray(row.attachments) ? row.attachments : []
            )
        );

        orphans.push(...chunk.filter((path) => !usedPaths.has(path)));
    }

    if (orphans.length === 0) return { feedbackImagesDeleted: 0 };

    const { error: removeError } = await bucket.remove(orphans);

    return { feedbackImagesDeleted: removeError ? 0 : orphans.length };
}
