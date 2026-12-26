// pnpm ratchet:demo-branches [--write]: ratchets/demo-branches-exempt.json = { file: count } of demo-visitor branch identifiers (only shrinks)
import fs from 'node:fs';
import path from 'node:path';

import {
    enforceNoGrowth,
    readCountsFile,
} from '@/scripts/shared/ratchets/growth';

export const ROOT = path.resolve(__dirname, '../../..');

export const DEMO_BRANCHES_FILE = 'ratchets/demo-branches-exempt.json';

const SCAN_DIRS = ['lib', 'app', 'components'] as const;

const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__']);

const SOURCE_FILE = /\.tsx?$/;

const PATTERN =
    /\b(isDemo|isDemoKind|allowDemo\w*|\w*DemoAccess|requireCampaignDMOrDemo\w*|resolveDemoBattleId|demoReadOnly)\b/g;

export const countDemoBranches = (text: string): number =>
    text.match(PATTERN)?.length ?? 0;

const walk = (rel: string): string[] =>
    fs
        .readdirSync(path.join(ROOT, rel), { withFileTypes: true })
        .flatMap((entry) => {
            const next = path.posix.join(rel, entry.name);

            if (entry.isDirectory())
                return SKIP_DIRS.has(entry.name) ? [] : walk(next);

            return SOURCE_FILE.test(entry.name) && !entry.name.endsWith('.d.ts')
                ? [next]
                : [];
        });

export const scanDemoBranches = (): Record<string, number> => {
    const found: Record<string, number> = {};

    for (const file of SCAN_DIRS.flatMap((dir) => walk(dir)).sort()) {
        const n = countDemoBranches(
            fs.readFileSync(path.join(ROOT, file), 'utf8')
        );

        if (n > 0) found[file] = n;
    }

    return found;
};

export const readDemoBranchesExempt = (): Record<string, number> =>
    JSON.parse(fs.readFileSync(path.join(ROOT, DEMO_BRANCHES_FILE), 'utf8'));

export const demoBranchesProblems = (
    found: Record<string, number>,
    exempt: Record<string, number>
): string[] => [
    ...Object.entries(found)
        .filter(([file, n]) => n > (exempt[file] ?? 0))
        .map(([file, n]) => `new demo branches: ${file} has ${n}`),
    ...Object.entries(exempt)
        .filter(([file, max]) => (found[file] ?? 0) < max)
        .map(([file]) => `lower the entry: ${file}`),
];

if (require.main === module) {
    const found = scanDemoBranches();

    if (process.argv.includes('--write')) {
        enforceNoGrowth(
            DEMO_BRANCHES_FILE,
            found,
            readCountsFile(DEMO_BRANCHES_FILE) ?? found
        );

        fs.writeFileSync(
            path.join(ROOT, DEMO_BRANCHES_FILE),
            JSON.stringify(found, null, 4) + '\n'
        );

        console.log(
            `${DEMO_BRANCHES_FILE}: ${Object.keys(found).length} files`
        );
    } else {
        const problems = demoBranchesProblems(found, readDemoBranchesExempt());

        problems.forEach((p) => console.error(p));
        process.exit(problems.length ? 1 : 0);
    }
}
