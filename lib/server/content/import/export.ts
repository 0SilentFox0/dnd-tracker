import 'server-only';
import '@/lib/server/systems/registry';
import { ArtifactSlot } from '@/lib/constants/artifacts';
import { prisma } from '@/lib/db';
import type { Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translator';
import { assertCan } from '@/lib/server/content/access';
import { loadNames } from '@/lib/server/content/import/names';
import { systemContentKinds } from '@/lib/server/systems/lookup';
import {
    artifactAbilities,
    featAbilities,
    ownerAbilities,
    raceAbilities,
    skillAbilities,
    unitAbilities,
} from '@/lib/utils/abilities/read';
import type { Actor } from '@/lib/utils/api/actor';
import { NEED } from '@/lib/utils/api/need';
import { localeOrRequest } from '@/lib/utils/api/translate-error';
import { armorStatsFromRow } from '@/lib/utils/artifacts/armor-stats';
import {
    isWeaponSlot,
    weaponStatsFromRow,
} from '@/lib/utils/artifacts/weapon-stats';
import { IMPORT_SPECS } from '@/lib/utils/content/import/fields';
import { refKindsOf } from '@/lib/utils/content/import/kinds';
import { recordToCells } from '@/lib/utils/content/import/mapping';
import { toCsv } from '@/lib/utils/content/import/table';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import { flattenStoredColumns } from '@/lib/utils/rules/systems/column-view';
import type { IdName } from '@/types/common';
import type { ImportKind, ImportRecord } from '@/types/content-import';

export type ExportDeps = {
    loadRecords(campaignId: string, kind: ImportKind): Promise<ImportRecord[]>;
    loadNames(campaignId: string, kind: ImportKind): Promise<IdName[]>;
    locale?: Locale;
};

const query = (campaignId: string) => ({
    where: { campaignId },
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
});

const asRecords = (rows: object[]) => rows as ImportRecord[];

const moduleRecord = (kind: ImportKind) => (row: object) =>
    (systemContentKinds()[kind]?.toImportRecord?.(row as never) ??
        row) as ImportRecord;

export const EXPORT_LOADERS: Record<
    ImportKind,
    (campaignId: string) => Promise<ImportRecord[]>
> = {
    units: async (c) =>
        asRecords(
            (await prisma.unit.findMany(query(c))).map((r) => ({
                ...flattenStoredColumns(r),
                abilities: unitAbilities(r),
            }))
        ),
    spells: async (c) => asRecords(await prisma.spell.findMany(query(c))),
    skills: async (c) =>
        asRecords(
            (await prisma.skill.findMany(query(c))).map((r) => ({
                ...r,
                abilities: skillAbilities(r),
            }))
        ),
    'main-skills': async (c) =>
        asRecords(await prisma.mainSkill.findMany(query(c))),
    'spell-groups': async (c) =>
        asRecords(await prisma.spellGroup.findMany(query(c))),
    races: async (c) =>
        asRecords(
            (await prisma.race.findMany(query(c))).map((r) => ({
                ...r,
                abilities: raceAbilities(r),
            }))
        ),
    classes: async (c) => asRecords(await prisma.gameClass.findMany(query(c))),
    backgrounds: async (c) =>
        asRecords(await prisma.background.findMany(query(c))),
    careers: async (c) =>
        asRecords(
            (await prisma.career.findMany(query(c))).map(
                moduleRecord('careers')
            )
        ),
    feats: async (c) =>
        asRecords(
            (await prisma.feat.findMany(query(c))).map((r) => ({
                ...r,
                abilities: featAbilities(r),
            }))
        ),
    artifacts: async (c) =>
        asRecords(
            (await prisma.artifact.findMany(query(c))).map((r) => ({
                ...r,
                abilities: artifactAbilities(r),
                weapon: isWeaponSlot(r.slot)
                    ? weaponStatsFromRow(r)
                    : undefined,
                armor:
                    r.slot === ArtifactSlot.ARMOR
                        ? (armorStatsFromRow(r) ?? undefined)
                        : undefined,
                item: itemStatsFromRow(r) ?? undefined,
            }))
        ),
    'artifact-sets': async (c) => {
        const sets = await prisma.artifactSet.findMany(query(c));

        const members = await prisma.artifact.findMany({
            where: { campaignId: c, setId: { in: sets.map((r) => r.id) } },
            select: { id: true, setId: true },
            orderBy: { createdAt: 'asc' },
        });

        return asRecords(
            sets.map((r) => ({
                ...r,
                abilities: ownerAbilities(r),
                artifactIds: members
                    .filter((a) => a.setId === r.id)
                    .map((a) => a.id),
            }))
        );
    },
};

export const DEFAULT_DEPS: ExportDeps = {
    loadRecords: (c, k) => EXPORT_LOADERS[k](c),
    loadNames,
};

export async function exportCsv(
    actor: Actor,
    kind: ImportKind,
    deps: ExportDeps = DEFAULT_DEPS
): Promise<string> {
    assertCan(actor, NEED.read('dm'));

    const locale = await localeOrRequest(deps.locale);

    const t = await getTranslator(locale);

    const spec = IMPORT_SPECS[kind];

    const refKinds = refKindsOf(spec);

    const [records, ...refLists] = await Promise.all([
        deps.loadRecords(actor.campaignId, kind),
        ...refKinds.map((k) => deps.loadNames(actor.campaignId, k)),
    ]);

    const names = new Map(
        refKinds.map((k, i) => [
            k,
            new Map((refLists[i] as IdName[]).map((r) => [r.id, r.name])),
        ])
    );

    const nameOf = (k: ImportKind, id: string) => names.get(k)?.get(id);

    return toCsv(
        spec.fields.map((f) => t(f.labelKey)),
        records.map((r) => recordToCells(spec, r, nameOf, locale))
    );
}
