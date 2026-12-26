import * as fs from 'fs';
import * as path from 'path';

import { parseCommandArgs } from './cli-args';
import {
    bundleToPack,
    leakedIds,
    modulesMismatch,
    type SlugMap,
} from './export';
import { writeIcons } from './icons-file';
import {
    listPackKeys,
    PACK_PROFILE_FILES,
    packPath,
    readManifest,
    TEMPLATES_DIR,
} from './pack';

import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import { tableKey } from '@/lib/server/templates/bundle';
import { exportCampaign } from '@/lib/server/templates/publish/export-campaign';
import type {
    PackKind,
    TemplateManifest,
} from '@/lib/utils/templates/manifest';
import { assertLocalTarget } from '@/scripts/shared/db-target/local-target';

const KIND_ORDER: readonly PackKind[] = [
    'spell-groups',
    'spells',
    'races',
    'classes',
    'feats',
    'backgrounds',
    'careers',
    'units',
    'main-skills',
    'skills',
    'artifact-sets',
    'artifacts',
    'skillTrees',
    'tracks',
];

const USAGE =
    'pnpm template export <key> --from <campaignId> [--system <system>] [--name <name>] [--slugs <file>]';

const write = (file: string, value: unknown) =>
    fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

export async function exportCommand(args: string[]): Promise<void> {
    const { key, options } = parseCommandArgs(args, undefined, true, 'export');

    if (!options['--from']) throw new Error(USAGE);

    assertLocalTarget(process.env.DATABASE_URL);

    try {
        const bundle = await exportCampaign(prisma as never, options['--from']);

        const slugs = JSON.parse(
            fs.readFileSync(
                options['--slugs'] ??
                    path.join(__dirname, '..', key, 'slugs.json'),
                'utf8'
            )
        ) as SlugMap;

        const campaignModules = (
            bundle.rules as { system?: { modules?: string[] } } | undefined
        )?.system?.modules;

        const existing = listPackKeys().includes(key)
            ? readManifest(key)
            : undefined;

        if (existing) {
            const mismatch = modulesMismatch(existing, campaignModules);

            if (mismatch) console.warn(`${key}: ${mismatch}`);
        }

        const base: TemplateManifest = existing ?? {
            key,
            system: options['--system'] ?? '',
            ...(campaignModules && { modules: campaignModules }),
            names: {
                en: options['--name'] ?? key,
                uk: options['--name'] ?? key,
            },
            locales: ['en'],
            rules: { file: 'rules.json' },
            kinds: [],
            icons: {},
            ...(bundle.credits ? { credits: bundle.credits } : {}),
            counts: {},
        };

        if (!base.system)
            throw new Error('--system is required for a new pack');

        const kinds =
            base.kinds.length > 0
                ? base.kinds
                : KIND_ORDER.filter(
                      (kind) =>
                          ((bundle as unknown as Record<string, unknown[]>)[
                              tableKey(kind)
                          ]?.length ?? 0) > 0
                  );

        const pack = bundleToPack(bundle, { ...base, kinds }, slugs);

        const dir = path.join(TEMPLATES_DIR, key);

        fs.mkdirSync(dir, { recursive: true });
        write(packPath(key, 'manifest.json'), pack.manifest);
        write(packPath(key, 'rules.json'), pack.rules);
        for (const kind of kinds)
            write(packPath(key, `${kind}.json`), pack.rows[kind]);
        writeIcons(key, pack.icons);

        if (pack.profiles)
            write(packPath(key, PACK_PROFILE_FILES.unitProfiles), pack.profiles);

        if (pack.spellProfiles)
            write(
                packPath(key, PACK_PROFILE_FILES.spellProfiles),
                pack.spellProfiles
            );

        console.info(`${key}: ${JSON.stringify(pack.manifest.counts)}`);

        const leaks = leakedIds(pack);

        if (Object.keys(leaks).length > 0)
            console.warn(
                `ids left inside rows (not resolvable by name): ${JSON.stringify(leaks)}`
            );
    } finally {
        await prisma.$disconnect();
    }
}
