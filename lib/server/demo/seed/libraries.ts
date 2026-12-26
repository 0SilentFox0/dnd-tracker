import type { Prisma } from '@prisma/client';

import { upsertHero } from './heroes';
import type { DemoIds } from './ids';
import { json, type NamedRow, type SrdIdOf, type Tx } from './lib';
import { rangerSpells } from './ranger';
import { demoIdOf, resolveTokens } from './tokens';

import {
    CampaignKind,
    CampaignVisibility,
} from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import type { DemoPack } from '@/lib/schemas/content/demo-pack';
import { DEMO_RULES, DEMO_SOURCE, demoPack } from '@/lib/server/demo/pack';
import type { DemoSeedHook } from '@/lib/server/systems/types';
import {
    type Bundle,
    BUNDLE_TABLES,
    type BundleTable,
    delegateOf,
} from '@/lib/server/templates/bundle';
import { importBundle } from '@/lib/server/templates/import/bundle';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import { templateLocaleWhere } from '@/lib/server/templates/locale-filter';
import { exportCampaign } from '@/lib/server/templates/publish/export-campaign';
import { spellProfilesOf } from '@/lib/server/templates/spell-profiles';
import { baselineFromBundle } from '@/lib/server/templates/sync/hash';
import { profilesOf } from '@/lib/server/templates/unit-profiles';
import { templateKeyWhere } from '@/lib/utils/templates/registry';

function removeMissingSpellChoices(
    value: unknown,
    spellIds: ReadonlySet<string>
): unknown {
    if (Array.isArray(value))
        return value.map((item) => removeMissingSpellChoices(item, spellIds));

    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
            key,
            key === 'spells' && Array.isArray(child)
                ? child.filter(
                      (spell) =>
                          !spell ||
                          typeof spell !== 'object' ||
                          !('spellId' in spell) ||
                          typeof spell.spellId !== 'string' ||
                          spellIds.has(spell.spellId)
                  )
                : removeMissingSpellChoices(child, spellIds),
        ])
    );
}

/** Rows reachable from the seed ids through id references (a spell summons a unit, a unit casts spells); the importer rejects refs to rows outside the bundle. */
export function referenceClosure(
    rows: readonly NamedRow[],
    seedIds: ReadonlySet<string>
) {
    const byId = new Map(rows.map((row) => [row.id, row]));

    const used = new Set(seedIds);

    const queue = [...seedIds];

    while (queue.length > 0) {
        const row = byId.get(queue.pop() as string);

        if (!row) continue;

        for (const ref of collectKeysAndStrings(row))
            if (byId.has(ref) && !used.has(ref)) {
                used.add(ref);
                queue.push(ref);
            }
    }

    return used;
}

export async function removeUserCreatedRows(
    tx: Pick<Prisma.TransactionClient, 'character' | 'battleMap'>,
    campaignId: string,
    keepCharacterIds: string[]
) {
    await tx.character.deleteMany({
        where: { campaignId, id: { notIn: keepCharacterIds } },
    });
    await tx.battleMap.deleteMany({ where: { campaignId } });
}

const includedRows = (bundle: Bundle, kind: 'units' | 'spells') =>
    DEMO_SOURCE.kinds[kind].map((slug) => {
        const row = (bundle[kind] as Array<NamedRow & { slug?: string }>).find(
            (candidate) => candidate.slug === slug
        );

        if (!row)
            throw new Error(
                `Template “${DEMO_SOURCE.from}” has no row “${slug}” in ${kind}.`
            );

        return row;
    });

/** The part of the SRD bundle a demo copy gets: every reference inside it must resolve inside it. */
export function demoBundleOf(
    sourceBundle: Bundle,
    hooks: readonly DemoSeedHook[]
): Bundle {
    const used = referenceClosure(
        [...sourceBundle.units, ...sourceBundle.spells] as NamedRow[],
        new Set(
            [
                ...includedRows(sourceBundle, 'units'),
                ...includedRows(sourceBundle, 'spells'),
                ...rangerSpells(sourceBundle.spells),
            ].map(({ id }) => id)
        )
    );

    const usedRows = <T>(rows: T[]) =>
        rows.filter((row) => used.has((row as NamedRow).id));

    return {
        ...sourceBundle,
        units: usedRows(sourceBundle.units),
        races: sourceBundle.races.map((race) =>
            removeMissingSpellChoices(race, used)
        ) as Bundle['races'],
        spells: usedRows(sourceBundle.spells),
        unitProfiles: profilesOf(sourceBundle, used),
        spellProfiles: spellProfilesOf(sourceBundle, used),
        ...Object.fromEntries(
            hooks.flatMap((hook) => hook.ownedTables).map((key) => [key, []])
        ),
    };
}

const srdIdsOf =
    (bundle: Bundle, idMap: ReadonlyMap<string, string>): SrdIdOf =>
    (table, name) => {
        const rows = bundle[table as BundleTable] as NamedRow[] | undefined;

        const row = rows?.find((candidate) => candidate.name === name);

        const id = row && idMap.get(row.id);

        if (!id)
            throw new Error(`The demo copy has no ${table} row “${name}”.`);

        return id;
    };

async function clearLibraries(tx: Tx, campaignId: string, ids: DemoIds) {
    await removeUserCreatedRows(tx, campaignId, Object.values(ids.characters));
    await tx.character.updateMany({
        where: { campaignId },
        data: {
            backgroundId: null,
            classes: json([]),
            feats: json([]),
            knownSpells: json([]),
            backgroundChoices: json({}),
            backgroundFeatPicks: json({}),
            raceChoices: json({}),
        },
    });
    await tx.campaignSourceSync.deleteMany({ where: { campaignId } });
    await tx.unitProfile.deleteMany({ where: { campaignId } });
    await tx.spellProfile.deleteMany({ where: { campaignId } });

    for (const table of [...BUNDLE_TABLES].reverse())
        await delegateOf(tx, table).deleteMany({ where: { campaignId } });
}

async function officialSource() {
    const source = await prisma.campaign.findFirst({
        where: {
            kind: CampaignKind.TEMPLATE,
            visibility: CampaignVisibility.OFFICIAL,
            AND: [templateKeyWhere([DEMO_SOURCE.from]), templateLocaleWhere()],
        },
        select: { id: true, credits: true },
    });

    if (!source)
        throw new Error(
            `Official template “${DEMO_SOURCE.from}” was not found.`
        );

    return source;
}

/** Copies the SRD rows of the demo, builds the heroes on them and returns the pack with every token resolved. */
export async function copySrdLibraries(
    {
        campaignId,
        userId,
        ids,
    }: { campaignId: string; userId: string; ids: DemoIds },
    hooks: readonly DemoSeedHook[]
): Promise<DemoPack> {
    const source = await officialSource();

    const { campaign } = demoPack();

    const { maxLevel } = campaign;

    const demoBundle = demoBundleOf(
        await exportCampaign(prisma, source.id),
        hooks
    );

    const campaignBundle: Bundle = {
        ...demoBundle,
        settings: { ...demoBundle.settings, maxLevel, allowPlayerEdit: false },
        rules: DEMO_RULES,
    };

    return prisma.$transaction(
        async (tx) => {
            await clearLibraries(tx, campaignId, ids);

            const imported = await importBundle(tx, campaignBundle, campaignId);

            const srdId = srdIdsOf(demoBundle, imported.idMap);

            const pack = resolveTokens(demoPack(), {
                demo: (path) => demoIdOf(ids, path),
                srd: srdId,
            });

            await tx.campaign.update({
                where: { id: campaignId },
                data: {
                    createdFromId: source.id,
                    maxLevel,
                    rules: json(DEMO_RULES),
                    allowPlayerEdit: false,
                    credits: [campaign.credits, source.credits]
                        .filter(Boolean)
                        .join('\n\n'),
                },
            });
            await tx.campaignSourceSync.create({
                data: {
                    campaignId,
                    sourceCampaignId: source.id,
                    baseline: json(
                        baselineFromBundle(campaignBundle, imported.hashes)
                    ),
                },
            });

            for (const hero of pack.heroes)
                await upsertHero(tx, hero, {
                    campaignId,
                    userId,
                    maxLevel,
                    srdId,
                    rangerSpells: rangerSpells(demoBundle.spells),
                });

            return pack;
        },
        { timeout: 120_000, maxWait: 10_000 }
    );
}
