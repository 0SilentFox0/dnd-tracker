import 'server-only';
import type { ContentImportInput } from '@/lib/schemas/content/import';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { planImport } from '@/lib/server/content/import/import-content';
import { loadKeys } from '@/lib/server/content/import/slug';
import { addedLinks, externalLinks } from '@/lib/utils/ai/external-links';
import type { Actor } from '@/lib/utils/api/access/actor';
import type { ImportKind } from '@/types/content/import';

type Row = Record<string, unknown>;

export const recordLinks = (
    resource: Pick<AnyContentResource, 'linksOf'>,
    row: Row | null
): string[] =>
    row ? [...externalLinks(row), ...(resource.linksOf?.(row) ?? [])] : [];

async function contentImportLinks(
    actor: Actor,
    kind: ImportKind,
    { rows, mode }: Pick<ContentImportInput, 'rows' | 'mode'>
): Promise<string[]> {
    const { resource, plans } = await planImport(actor, kind, { rows, mode });

    const links: string[] = [];

    for (const [i, { status, existingId, body }] of plans.entries()) {
        const incoming = [rows[i], body];

        if (status !== 'pending' || !externalLinks(incoming).size) continue;

        const saved = existingId
            ? ((await resource.find(actor, existingId, 'write')) as Row | null)
            : null;

        links.push(...addedLinks(recordLinks(resource, saved), incoming));
    }

    return links;
}

/** `units.import` adds the units whose exact name is free and skips the rest. */
async function unitImportLinks(actor: Actor, units: Row[]): Promise<string[]> {
    const taken = new Set(
        (await loadKeys(actor.campaignId, 'units')).map((unit) => unit.name)
    );

    return [
        ...externalLinks(units.filter(({ name }) => !taken.has(String(name)))),
    ];
}

/** Links an import brings, each row compared with the very record it updates; undefined for other operations. */
export async function importLinks(
    actor: Actor,
    operation: string,
    input: Row
): Promise<string[] | undefined> {
    if (operation !== 'content.import' && operation !== 'units.import')
        return undefined;

    if (!externalLinks(input).size) return [];

    return operation === 'units.import'
        ? unitImportLinks(actor, (input.body as { units: Row[] }).units)
        : contentImportLinks(
              actor,
              input.kind as ImportKind,
              input.body as ContentImportInput
          );
}
