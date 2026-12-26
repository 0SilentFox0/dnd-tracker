import { randomUUID } from 'node:crypto';

import 'server-only';
import { ContentError } from '@/lib/server/content/errors';
import { resolveArtifactIconForPersistence } from '@/lib/supabase/storage/artifact-icon-storage';

export async function persistIcon(
    campaignId: string,
    icon: string | null,
    objectBaseName: string
): Promise<string | null> {
    const resolved = await resolveArtifactIconForPersistence(icon, {
        campaignId,
        objectBaseName,
    });

    if (!resolved.ok)
        throw new ContentError(
            resolved.message,
            422,
            undefined,
            resolved.params
        );

    return resolved.value;
}

/** For a link field: a pasted data URL goes to storage, everything else stays as it was sent. */
export async function persistInlineImage<T extends string | null | undefined>(
    campaignId: string,
    value: T
): Promise<T | string | null> {
    return value?.trim().startsWith('data:')
        ? persistIcon(campaignId, value, randomUUID())
        : value;
}
