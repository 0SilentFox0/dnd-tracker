import { readFileSync } from 'node:fs';
import path from 'node:path';

import { parseArtifactHtml } from './parse-artifact';

import { prisma } from '@/lib/db';
import { scenarioContentSchema } from '@/lib/schemas/campaign/scenario';
import { contentWrite } from '@/lib/server/scenario/content-write';
import { pruneVersions, snapshotIfDue } from '@/lib/server/scenario/versions';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';
import type {
    ScenarioPageKind,
    ScenarioPageStatus,
} from '@/types/campaign/scenario';

type Entry = {
    file: string;
    kind: ScenarioPageKind;
    arc?: string;
    status: ScenarioPageStatus;
    sortOrder: number;
    characterName?: string;
};

async function main() {
    const args = process.argv.slice(2);

    const [manifestPath, campaignId] = args.filter((a) => !a.startsWith('--'));

    const dryRun = args.includes('--dry-run');

    const force = args.includes('--force');

    if (!manifestPath || !campaignId)
        throw new Error(
            'Usage: pnpm import-scenario <manifest.json> <campaignId> [--dry-run] [--force] [--allow-remote]'
        );

    const host = assertSeedTarget(
        process.env.DATABASE_URL,
        args.includes('--allow-remote')
    );

    console.info(`БД: ${host}${dryRun ? ' (dry-run)' : ''}`);

    const entries = JSON.parse(readFileSync(manifestPath, 'utf8')) as Entry[];

    const characters = await prisma.character.findMany({
        where: { campaignId },
        select: { id: true, name: true },
    });

    for (const entry of entries) {
        const parsed = parseArtifactHtml(
            readFileSync(
                path.join(path.dirname(manifestPath), entry.file),
                'utf8'
            ),
            entry.kind
        );

        const content = scenarioContentSchema.parse(parsed.content);

        const characterId = entry.characterName
            ? (characters.find((c) =>
                  c.name.includes(entry.characterName as string)
              )?.id ?? null)
            : null;

        if (entry.characterName && !characterId)
            console.warn(
                `! персонажа «${entry.characterName}» не знайдено — «${parsed.title}» без прив'язки`
            );

        const data = {
            campaignId,
            kind: entry.kind,
            arc: entry.arc ?? null,
            title: parsed.title,
            subtitle: parsed.subtitle,
            status: entry.status,
            sortOrder: entry.sortOrder,
            characterId,
            ...contentWrite(parsed.title, content),
        };

        const existing = await prisma.scenarioPage.findFirst({
            where: { campaignId, title: parsed.title },
            select: { id: true },
        });

        // re-import would wipe DM edits and played/revealed flags — existing pages are skipped unless --force
        if (existing && !force) {
            console.info(
                `skip ${entry.kind} «${parsed.title}»: вже є (перезапис — --force)`
            );
            continue;
        }

        const bytes = Buffer.byteLength(JSON.stringify(content));

        console.info(
            `${existing ? 'update' : 'create'} ${entry.kind} «${parsed.title}»: ${content.sections.length} розділів, ${content.sections.reduce((n, s) => n + s.rows.length, 0)} рядків, ${bytes} байт`
        );

        if (dryRun) continue;

        if (existing) {
            await snapshotIfDue(prisma, existing.id, 'import', { force: true });
            await prisma.scenarioPage.update({
                where: { id: existing.id },
                data: { ...data, version: { increment: 1 } },
            });
            await pruneVersions(prisma, existing.id);
        } else {
            await prisma.scenarioPage.create({ data });
        }
    }

    await prisma.$disconnect();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
