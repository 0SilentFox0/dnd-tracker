#!/usr/bin/env tsx
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { BrowserContext } from 'playwright';

import type { ShotDef, ShotMeta } from '@/lib/onboarding/help/shots';
import { captureShot, prepareContext } from '@/scripts/help/capture';
import {
    assertSignedInBefore,
    type Claims,
    launchBrowser,
    localBaseUrl,
    login,
    withSession,
} from '@/scripts/help/session';
import { SHOTS } from '@/scripts/help/shot-defs';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

const OUT_DIR = path.join(process.cwd(), 'public', 'help-shots');

const META_FILE = path.join(
    process.cwd(),
    'lib/onboarding/help/shots.generated.json'
);

function selected(ids: string[]): ShotDef[] {
    if (!ids.length) return SHOTS;

    return ids.map((id) => {
        const def = SHOTS.find((shot) => shot.id === id);

        if (!def) throw new Error(`Unknown shot: ${id}`);

        return def;
    });
}

function saveShot(id: string, shot: { webp: Buffer; meta: ShotMeta }) {
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(path.join(OUT_DIR, `${id}.webp`), shot.webp);

    const all: Record<string, ShotMeta> = JSON.parse(
        readFileSync(META_FILE, 'utf8')
    );

    all[id] = shot.meta;

    const sorted = Object.fromEntries(
        Object.entries(all).sort(([a], [b]) => a.localeCompare(b))
    );

    writeFileSync(META_FILE, `${JSON.stringify(sorted, null, 4)}\n`);
    console.info(`${id}: ${Math.round(shot.webp.length / 1024)} KB`);
}

async function captureAll(
    context: BrowserContext,
    { claims, defs }: { claims: Claims; defs: ShotDef[] }
) {
    const fixtures = await import('@/scripts/help/fixtures');

    try {
        const redaction = await fixtures.redactionOf(claims);

        for (const def of defs) {
            const vars = await fixtures.ensureFixture(
                claims.sub,
                fixtures.fixtureKeyOf(def)
            );

            const target = def.path.replace(/\{(\w+)\}/g, (_, name) => {
                if (!vars[name])
                    throw new Error(`${def.id}: the fixture has no {${name}}`);

                return vars[name];
            });

            const page = await context.newPage();

            saveShot(
                def.id,
                await captureShot(page, { def, path: target, redaction })
            );
            await page.close();
        }
    } finally {
        await fixtures.disconnect();
    }
}

async function main() {
    const args = process.argv.slice(2);

    const baseURL = localBaseUrl(process.env.HELP_SHOTS_URL);

    if (args.includes('--login')) return login(baseURL);

    const defs = selected(args);

    assertSeedTarget(process.env.DATABASE_URL, false);
    assertSignedInBefore();

    const browser = await launchBrowser({ headless: true });

    try {
        await withSession({ browser, baseURL }, async (context, claims) => {
            await prepareContext(context, { baseURL, userId: claims.sub });
            await captureAll(context, { claims, defs });
        });
    } finally {
        await browser.close();
    }
}

main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
