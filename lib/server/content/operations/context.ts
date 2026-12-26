import { z } from 'zod';

import { invalidateReference, type ReferenceKindValue } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Locale } from '@/lib/i18n/config';
import { ContentError } from '@/lib/server/content/errors';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { afterContentCommit } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/access/actor';
import { IMPORT_KINDS } from '@/lib/utils/content/import/kinds';

export type CoreContentOperationId = keyof typeof CONTENT_OPERATIONS;

type BodyOf<K extends CoreContentOperationId> =
    (typeof CONTENT_OPERATIONS)[K] extends { body: infer B extends z.ZodType }
        ? z.output<B>
        : never;

// contentOperationSchema already validated the body; this only narrows the type.
export const bodyOf = <K extends CoreContentOperationId>(_id: K, body: unknown) =>
    body as BodyOf<K>;

export const kindOf = (value: unknown) => value as (typeof IMPORT_KINDS)[number];

export async function owned<T extends { campaignId: string }>(
    row: T | null,
    actor: Actor,
    message: string = API_ERRORS.NOT_FOUND
): Promise<T> {
    if (!row || row.campaignId !== actor.campaignId)
        throw new ContentError(message, 404);

    return row;
}

export const invalidate = (actor: Actor, kind: ReferenceKindValue) =>
    afterContentCommit(() => invalidateReference(kind, actor.campaignId));

export type OperationContext = {
    actor: Actor;
    input: Record<string, unknown>;
    body: unknown;
    locale?: Locale | null;
    param: (key: string) => string;
};
