#!/usr/bin/env tsx
// pnpm content:coverage (--template <key> | --campaign <id>) [--json]  (read-only)
import * as fs from 'node:fs';

import {
    loadCampaignRows,
    loadPackMarkReaders,
    loadTemplateRows,
    loadVerdicts,
} from './lib/load';
import { buildReport, formatReport } from './lib/report';

const USAGE =
    'pnpm content:coverage (--template <key> | --campaign <id>) [--json]';

function option(args: string[], name: string): string | undefined {
    const i = args.indexOf(name);

    return i >= 0 ? args[i + 1] : undefined;
}

async function main() {
    const args = process.argv.slice(2);

    const template = option(args, '--template');

    const campaign = option(args, '--campaign');

    if (!template === !campaign) throw new Error(USAGE);

    if (campaign && fs.existsSync('.env.local'))
        process.loadEnvFile('.env.local');

    const verdicts = loadVerdicts();

    let key: string;

    let rows;

    if (template) {
        key = template;
        rows = loadTemplateRows(template, verdicts[template]);
    } else {
        const loaded = await loadCampaignRows(campaign as string, verdicts);

        key = loaded.templateKey ?? `campaign:${campaign}`;
        rows = loaded.rows;
    }

    const report = buildReport(key, rows, verdicts[key] ?? {}, {
        extraReaders: loadPackMarkReaders(key),
        listStale: Boolean(template),
    });

    console.log(
        args.includes('--json')
            ? JSON.stringify(report, null, 2)
            : formatReport(report)
    );
}

main()
    .catch((e) => {
        console.error(e instanceof Error ? e.message : e);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (process.argv.includes('--campaign'))
            await (await import('@/lib/db')).prisma.$disconnect();
    });
