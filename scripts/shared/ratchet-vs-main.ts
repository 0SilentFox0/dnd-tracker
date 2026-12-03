import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { BASELINE_FILE, cycleFileCounts } from './cycles';

const ROOT = path.resolve(__dirname, '../..');

const DIR = 'ratchets';

const cycleSize = (json: unknown[], withEdges: boolean): number =>
    Object.entries(cycleFileCounts(json as string[])).reduce(
        (sum, [k, n]) => sum + (withEdges || !k.startsWith('edges:') ? n : 0),
        0
    );

const hasEdges = (json: unknown): boolean =>
    Array.isArray(json) &&
    json.every((e) => typeof e === 'string' && / #\d+$/.test(e));

export const ratchetSize = (json: unknown, name?: string): number => {
    if (name === BASELINE_FILE && Array.isArray(json))
        return cycleSize(json, true);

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
    // a ratchet file new on this branch adds a guard, its exemptions are the starting point
    if (base === null) return null;

    if (name === BASELINE_FILE && Array.isArray(current)) {
        const withEdges = hasEdges(base) && hasEdges(current);

        const b = Array.isArray(base) ? cycleSize(base, withEdges) : 0;

        const c = cycleSize(current, withEdges);

        return c > b ? { name, base: b, current: c } : null;
    }

    const b = ratchetSize(base);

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

export type PushRef = {
    localRef: string;
    localSha: string;
    remoteRef: string;
    remoteSha: string;
};

const ZERO_SHA = /^0+$/;

export const parsePushRefs = (stdin: string): PushRef[] =>
    stdin.split('\n').flatMap((line) => {
        const [localRef, localSha, remoteRef, remoteSha] = line
            .trim()
            .split(/\s+/);

        return localRef && localSha && remoteRef && remoteSha
            ? [{ localRef, localSha, remoteRef, remoteSha }]
            : [];
    });

export const isDeletion = (ref: PushRef): boolean => ZERO_SHA.test(ref.localSha);

export type BaseInputs = {
    remoteSha: string;
    remoteKnownLocally: boolean;
    mergeBase: string | null;
};

export const chooseBase = (i: BaseInputs): string | null =>
    !ZERO_SHA.test(i.remoteSha) && i.remoteKnownLocally
        ? i.remoteSha
        : i.mergeBase;

const git = (args: string[]): string =>
    execFileSync('git', args, {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
    });

const tryGit = (args: string[]): string | null => {
    try {
        return git(args).trim();
    } catch {
        return null;
    }
};

const mergeBaseWithMain = (sha: string): string | null =>
    tryGit(['merge-base', sha, 'origin/main']) ??
    tryGit(['merge-base', sha, 'main']);

const hasOriginMain = (): boolean =>
    tryGit(['rev-parse', '--verify', '-q', 'origin/main']) !== null;

const contentAt = (rev: string | null, file: string): unknown | null => {
    try {
        return JSON.parse(
            rev === null
                ? fs.readFileSync(path.join(ROOT, file), 'utf8')
                : git(['show', `${rev}:${file}`])
        );
    } catch {
        return null;
    }
};

const filesAt = (rev: string | null): string[] =>
    (rev === null
        ? fs.readdirSync(path.join(ROOT, DIR)).map((f) => `${DIR}/${f}`)
        : git(['ls-tree', '--name-only', rev, `${DIR}/`]).split('\n')
    ).filter((f) => f.endsWith('.json'));

type Check = { base: string; local: string | null };

const checkOne = ({ base, local }: Check): Growth[] => {
    const range = [`${base}..${local ?? 'HEAD'}`];

    if (hasOriginMain()) range.push('--not', 'origin/main');

    const approved = approvedFiles(git(['log', '--format=%B', ...range]));

    return filesAt(local).flatMap((file) => {
        const current = contentAt(local, file);

        const g = ratchetGrowth(file, current, contentAt(base, file));

        return g && !approved.has(file) ? [g] : [];
    });
};

const readStdin = (): string => {
    try {
        return fs.readFileSync(0, 'utf8');
    } catch {
        return '';
    }
};

function checks(): Check[] | null {
    if (!process.argv.includes('--pre-push')) {
        const base = mergeBaseWithMain('HEAD');

        return base ? [{ base, local: null }] : null;
    }

    return parsePushRefs(readStdin())
        .filter((r) => !isDeletion(r))
        .flatMap((r) => {
            const base = chooseBase({
                remoteSha: r.remoteSha,
                remoteKnownLocally:
                    tryGit(['cat-file', '-e', `${r.remoteSha}^{commit}`]) !==
                    null,
                mergeBase: mergeBaseWithMain(r.localSha),
            });

            return base ? [{ base, local: r.localSha }] : [];
        });
}

function main() {
    let list: Check[] | null;

    try {
        list = checks();
    } catch {
        list = null;
    }

    if (!list?.length) {
        console.info('ratchets:vs-main: no history to compare, skipping');

        return;
    }

    const grown = list.flatMap((c) =>
        checkOne(c).map((g) => ({ ...g, baseShort: c.base.slice(0, 9) }))
    );

    if (!grown.length) {
        console.info('ratchets:vs-main: no unapproved growth');

        return;
    }

    console.error(
        `ratchet growth without approval:\n${grown
            .map((g) => `  ${g.name} (vs ${g.baseShort}): ${g.base} -> ${g.current}`)
            .join(
                '\n'
            )}\nadd a commit trailer "Ratchet-growth: <file> - <reason>" if deliberate`
    );
    process.exit(1);
}

if (process.argv[1]?.endsWith('ratchet-vs-main.ts')) main();
