import 'server-only';
import { prisma } from '@/lib/db';
import { nameKey } from '@/lib/utils/content/import/mapping';
import type { PackRef, RulesPack } from '@/lib/utils/rules/share/pack';
import type { IdName } from '@/types/common';

const SELECT = { id: true, name: true } as const;

const find = (kind: PackRef['kind'], where: object): Promise<IdName[]> =>
    kind === 'units'
        ? prisma.unit.findMany({ where, select: SELECT })
        : prisma.spell.findMany({ where, select: SELECT });

const KINDS = ['units', 'spells'] as const;

/** The campaign's creatures and spells behind `ids` */
export async function namesOfIds(campaignId: string, ids: string[]) {
    const names = new Map<string, { kind: PackRef['kind']; name: string }>();

    if (ids.length === 0) return names;

    for (const kind of KINDS)
        for (const { id, name } of await find(kind, {
            campaignId,
            id: { in: ids },
        }))
            names.set(id, { kind, name });

    return names;
}

/** `ref:N` -> the campaign's rows of that kind with that name */
export async function idsOfRefs(campaignId: string, pack: RulesPack) {
    const found = new Map<string, string[]>();

    for (const kind of KINDS) {
        const refs = pack.refs?.filter((r) => r.kind === kind) ?? [];

        if (refs.length === 0) continue;

        const rows = await find(kind, {
            campaignId,
            name: { in: refs.map((r) => r.name.trim()), mode: 'insensitive' },
        });

        for (const ref of refs)
            found.set(
                ref.id,
                rows
                    .filter((row) => nameKey(row.name) === nameKey(ref.name))
                    .map((row) => row.id)
            );
    }

    return found;
}
