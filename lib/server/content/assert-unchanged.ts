import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import { type EditBase, staleFields } from '@/lib/utils/content/edit-patch';

/** A field changed elsewhere since the editor was seeded is a conflict, not overwritten */
export function assertUnchanged(
    base: EditBase | null | undefined,
    body: object,
    current: object
) {
    if (!base || typeof base !== 'object') return;

    const stale = Object.entries(
        staleFields(
            base,
            body as Record<string, unknown>,
            current as Record<string, unknown>
        )
    );

    if (stale.length > 0)
        throw new ContentError(
            API_ERRORS.CONTENT_CHANGED,
            409,
            stale.map(([field, now]) => ({
                path: [field],
                message: API_ERRORS.CONTENT_CHANGED,
                current: now,
            }))
        );
}
