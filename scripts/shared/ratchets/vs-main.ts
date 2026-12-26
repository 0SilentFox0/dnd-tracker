import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { BASELINE_FILE, cycleFileCounts } from './cycles';
import { FUNCTION_LENGTH_FILE } from './function-length';

const ROOT = path.resolve(__dirname, '../../..');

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
                sum +
                (el && typeof el === 'object'
                    ? ((el as { count?: number }).count ?? 1)
                    : ratchetSize(el)),
            0
        );

    if (json && typeof json === 'object')
        return Object.values(json).reduce<number>(
            (sum, v) => sum + ratchetSize(v),
            0
        );

    return 0;
};

/** `what` is set when something else than the size of the file grew */
export type Growth = {
    name: string;
    base: number;
    current: number;
    what?: string;
};

const LONG_FUNCTION_STEPS = [120, 200];

/** Three functions of 130 lines instead of one of 429 are fewer lines, but more functions to split */
const longFunctionGrowth = (
    name: string,
    current: unknown,
    base: unknown
): Growth | null => {
    const over = (json: unknown, lines: number): number =>
        Object.values(json as Record<string, number>).filter((n) => n > lines)
            .length;

    for (const lines of LONG_FUNCTION_STEPS)
        if (over(current, lines) > over(base, lines))
            return {
                name,
                what: `over ${lines} lines`,
                base: over(base, lines),
                current: over(current, lines),
            };

    return null;
};

const LEAKS_FILE = 'ratchets/known-5e-leaks.json';

/** A leak moved from stored shapes to behaviour keeps the size of the file */
const leakSectionGrowth = (
    name: string,
    current: unknown,
    base: unknown
): Growth | null => {
    for (const section of ['storage', 'behaviour']) {
        const before = (base as Record<string, unknown>)[section];

        if (before === undefined) continue;

        const b = ratchetSize(before);

        const c = ratchetSize(
            (current as Record<string, unknown>)[section] ?? {}
        );

        if (c > b) return { name, what: section, base: b, current: c };
    }

    return null;
};

export const ratchetGrowth = (
    name: string,
    current: unknown,
    base: unknown | null,
    baseSize?: number | null
): Growth | null => {
    // a ratchet file new on this branch adds a guard, its exemptions are the starting point
    if (base === null) return null;

    const cycles = name === BASELINE_FILE && Array.isArray(current);

    const withEdges = hasEdges(base) && hasEdges(current);

    const sizeOf = (json: unknown): number => {
        if (!cycles) return ratchetSize(json);

        return Array.isArray(json) ? cycleSize(json, withEdges) : 0;
    };

    const b = baseSize ?? sizeOf(base);

    const c = sizeOf(current);

    if (c > b) return { name, base: b, current: c };

    if (name === LEAKS_FILE) return leakSectionGrowth(name, current, base);

    return name === FUNCTION_LENGTH_FILE
        ? longFunctionGrowth(name, current, base)
        : null;
};

export type Trailer = {
    file: string;
    sha: string;
    /** The number after `->`; older trailers name none */
    size: number | null;
};

const TRAILER =
    /^\s*Ratchet-growth:\s*(\S+\.json)(?:\s+(?:\d+\s*)?->\s*(\d+))?\s+-\s+\S/;

/** `log` is `git log --format=%H%n%B%x00`, the newest commit first */
export const growthTrailers = (log: string): Trailer[] =>
    log.split('\0').flatMap((commit) => {
        const [sha, ...lines] = commit.trim().split('\n');

        return lines.flatMap((line) => {
            const m = TRAILER.exec(line);

            return m
                ? [{ file: m[1], sha, size: m[2] ? Number(m[2]) : null }]
                : [];
        });
    });

/** A trailer approves the number it names, one without a number the size in its own commit; everything above is new growth. */
export const unapprovedGrowth = (
    name: string,
    current: unknown,
    base: unknown | null,
    trailer: { size: number | null; atCommit: unknown | null } | null
): Growth | null => {
    const growth = ratchetGrowth(name, current, base);

    if (!growth || !trailer?.atCommit) return growth;

    return ratchetGrowth(name, current, trailer.atCommit, trailer.size);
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

export const isDeletion = (ref: PushRef): boolean =>
    ZERO_SHA.test(ref.localSha);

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

/** Trailers of commits main already had approve nothing, unless the checked tip is main itself (CI on a push) */
export const logRange = (
    base: string,
    tip: string,
    onMain: boolean
): string[] => [`${base}..${tip}`, ...(onMain ? [] : ['--not', 'origin/main'])];

const checkOne = ({ base, local }: Check): Growth[] => {
    const tip = local ?? 'HEAD';

    const range = logRange(
        base,
        tip,
        !hasOriginMain() ||
            tryGit(['merge-base', '--is-ancestor', tip, 'origin/main']) !== null
    );

    const trailers = growthTrailers(
        git(['log', '--topo-order', '--format=%H%n%B%x00', ...range])
    );

    return filesAt(local).flatMap((file) => {
        const trailer = trailers.find((t) => t.file === file);

        const growth = unapprovedGrowth(
            file,
            contentAt(local, file),
            contentAt(base, file),
            trailer
                ? { size: trailer.size, atCommit: contentAt(trailer.sha, file) }
                : null
        );

        return growth ? [growth] : [];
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
        if (process.argv.includes('--require-base')) {
            console.error('ratchets:vs-main: no history to compare');
            process.exit(1);
        }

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
            .map(
                (g) =>
                    `  ${g.name} (vs ${g.baseShort}${g.what ? `, functions ${g.what}` : ''}): ${g.base} -> ${g.current}`
            )
            .join(
                '\n'
            )}\nthe first number is the base or what the newest trailer approved; if deliberate, add a commit trailer "Ratchet-growth: <file> <old> -> <new> - <reason>"`
    );
    process.exit(1);
}

if (process.argv[1]?.endsWith('ratchet-vs-main.ts')) main();
