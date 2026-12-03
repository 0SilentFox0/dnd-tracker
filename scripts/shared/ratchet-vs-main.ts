import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const DIR = 'ratchets';

export const ratchetSize = (json: unknown): number => {
    if (typeof json === 'number') return json;

    if (typeof json === 'string') return 1;

    if (Array.isArray(json))
        return json.reduce<number>(
            (sum, el) =>
                sum + (el && typeof el === 'object' ? 1 : ratchetSize(el)),
            0
        );

    if (json && typeof json === 'object')
        return Object.values(json).reduce<number>(
            (sum, v) => sum + ratchetSize(v),
            0
        );

    return 0;
};

export type Growth = { name: string; base: number; current: number };

export const ratchetGrowth = (
    name: string,
    current: unknown,
    base: unknown | null
): Growth | null => {
    const b = base === null ? 0 : ratchetSize(base);

    const c = ratchetSize(current);

    return c > b ? { name, base: b, current: c } : null;
};

export const approvedFiles = (messages: string): Set<string> => {
    const out = new Set<string>();

    for (const line of messages.split('\n')) {
        const m = /^\s*Ratchet-growth:\s*(\S+\.json)\s+-\s+\S/.exec(line);

        if (m) out.add(m[1]);
    }

    return out;
};

const git = (args: string[]): string =>
    execFileSync('git', args, {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
    });

const findBase = (): string | null => {
    for (const ref of ['main', 'origin/main'])
        try {
            return git(['merge-base', 'HEAD', ref]).trim();
        } catch {
            // try the next ref
        }

    return null;
};

const baseContent = (base: string, file: string): unknown | null => {
    try {
        return JSON.parse(git(['show', `${base}:${file}`]));
    } catch {
        return null;
    }
};

function main() {
    const base = findBase();

    if (!base) {
        console.info('ratchets:vs-main: no main history available, skipping');

        return;
    }

    const approved = approvedFiles(git(['log', '--format=%B', `${base}..HEAD`]));

    const grown = fs
        .readdirSync(path.join(ROOT, DIR))
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) => {
            const file = `${DIR}/${f}`;

            const current = JSON.parse(
                fs.readFileSync(path.join(ROOT, file), 'utf8')
            );

            const g = ratchetGrowth(file, current, baseContent(base, file));

            return g && !approved.has(file) ? [g] : [];
        });

    if (!grown.length) {
        console.info('ratchets:vs-main: no unapproved growth vs main');

        return;
    }

    console.error(
        `ratchet growth vs ${base.slice(0, 9)} without approval:\n${grown
            .map((g) => `  ${g.name}: ${g.base} -> ${g.current}`)
            .join(
                '\n'
            )}\nadd a commit trailer "Ratchet-growth: <file> - <reason>" if deliberate`
    );
    process.exit(1);
}

if (process.argv[1]?.endsWith('ratchet-vs-main.ts')) main();
