import 'server-only';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { loadKeys } from '@/lib/server/content/import/slug';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { externalLinks } from '@/lib/utils/ai/external-links';
import type { Actor } from '@/lib/utils/api/actor';
import { nameKey } from '@/lib/utils/content/import';
import type { ImportKind } from '@/types/content-import';

type Row = Record<string, unknown>;

export const recordLinks = (
    resource: Pick<AnyContentResource, 'linksOf'>,
    row: Row | null
): string[] =>
    row ? [...externalLinks(row), ...(resource.linksOf?.(row) ?? [])] : [];

/** Links already held by the records an import updates by name; other operations show them in the preview. */
export async function importedLinks(
    actor: Actor,
    operation: string,
    input: Row
): Promise<string[]> {
    const body = (input.body ?? {}) as { rows?: Row[]; units?: Row[] };

    const target: { kind: ImportKind; rows?: Row[] } | null =
        operation === 'content.import'
            ? { kind: input.kind as ImportKind, rows: body.rows }
            : operation === 'units.import'
              ? { kind: 'units', rows: body.units }
              : null;

    if (!target) return [];

    const names = new Set(
        (target.rows ?? []).flatMap((row) =>
            typeof row.name === 'string' && externalLinks(row).size
                ? [nameKey(row.name)]
                : []
        )
    );

    const resource = CONTENT_RESOURCES[target.kind];

    if (!resource || !names.size) return [];

    const matched = (await loadKeys(actor.campaignId, target.kind)).filter((row) =>
        names.has(nameKey(row.name))
    );

    const links: string[] = [];

    for (const { id } of matched)
        links.push(
            ...recordLinks(
                resource,
                (await resource.find(actor, id, 'write')) as Row | null
            )
        );

    return links;
}
