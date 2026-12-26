import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');

export type Counts = Record<string, number>;

const total = (c: Counts): number =>
    Object.values(c).reduce((sum, n) => sum + n, 0);

const changes = (
    from: Counts,
    to: Counts,
    keep: (before: number, after: number) => boolean
): string[] =>
    [...new Set([...Object.keys(from), ...Object.keys(to)])]
        .filter((key) => keep(from[key] ?? 0, to[key] ?? 0))
        .map((key) => `${key}: ${from[key] ?? 0} -> ${to[key] ?? 0}`)
        .sort();

/** New and higher entries. A lower entry elsewhere does not pay for them. */
export const growthOf = (next: Counts, prev: Counts): string[] =>
    changes(prev, next, (before, after) => after > before);

export const allowGrowthReason = (argv: string[]): string | null => {
    const i = argv.indexOf('--allow-growth');

    if (i < 0) return null;

    return argv[i + 1]?.trim() && !argv[i + 1].startsWith('--')
        ? argv[i + 1].trim()
        : '';
};

/** Old path -> new path */
type Renames = ReadonlyMap<string, string>;

export type RenamesOf = (file: string) => Renames;

/** Files git sees as renamed (at least 80% of the text is the same) since the ratchet file was last committed. A new file that is not in the index has no pair. */
export function renamesSince(file: string, root = ROOT): Renames {
    const git = (...args: string[]) =>
        execFileSync('git', args, { cwd: root, encoding: 'utf8' });

    const sha = git('log', '-1', '--format=%H', '--', file).trim();

    if (!sha) return new Map();

    const fields = git(
        'diff',
        '-M80%',
        '-l0',
        '--diff-filter=R',
        '--name-status',
        '-z',
        sha
    ).split('\0');

    const renames = new Map<string, string>();

    for (let i = 0; i + 2 < fields.length; i += 3)
        renames.set(fields[i + 1], fields[i + 2]);

    return renames;
}

/** `[group ]path[#function]`, `edges:path` */
const ENTRY_KEY = /^(\w+ |edges:)?([^#]+)(#.*)?$/;

const renamedKey = (key: string, renames: Renames): string | null => {
    const [, group = '', file = '', part = ''] = ENTRY_KEY.exec(key) ?? [];

    const target = renames.get(file);

    return target ? group + target + part : null;
};

/** New key -> old key of the entries that only changed their path */
function movesOf(next: Counts, prev: Counts, renames: Renames) {
    const moves = new Map<string, string>();

    for (const [from, count] of Object.entries(prev)) {
        const to = renamedKey(from, renames);

        if (to && !(from in next) && !(to in prev) && next[to] <= count)
            moves.set(to, from);
    }

    return moves;
}

export type GrowthVerdict =
    | { ok: true; message?: string }
    | { ok: false; message: string };

const listed = (lines: string[]): string =>
    lines.map((line) => `\n  ${line}`).join('');

export const growthVerdict = (
    file: string,
    next: Counts,
    prev: Counts,
    argv: string[],
    renamesOf: RenamesOf = () => new Map()
): GrowthVerdict => {
    if (!growthOf(next, prev).length) return { ok: true };

    const moves = movesOf(next, prev, renamesOf(file));

    const paid = new Set(moves.values());

    const without = (counts: Counts, keys: { has(key: string): boolean }) =>
        Object.fromEntries(
            Object.entries(counts).filter(([key]) => !keys.has(key))
        );

    const [rest, before] = [without(next, moves), without(prev, paid)];

    const grown = growthOf(rest, before);

    const moved = moves.size
        ? `moved in ${file}, no reason needed:${listed([...moves].map(([to, from]) => `${from} -> ${to}: ${next[to]}`))}`
        : '';

    if (!grown.length) return { ok: true, message: moved };

    const reason = allowGrowthReason(argv);

    const size = `${total(prev)} -> ${total(next)}`;

    if (reason)
        return {
            ok: true,
            message: `ratchet growth allowed in ${file}; paste into the commit message:\nRatchet-growth: ${file} ${size} - ${reason}${listed(grown)}${moved && `\n${moved}`}`,
        };

    const lowered = changes(before, rest, (was, is) => is < was);

    const fallen =
        lowered.length && total(next) <= total(prev)
            ? `\nthe total does not grow (${size}); a split needs a reason, a moved file does not once git sees the rename (\`git mv\`, or \`git add\` of the new path); these entries fell:${listed(lowered)}`
            : '';

    return {
        ok: false,
        message: `refusing new or higher entries in ${file}:${listed(grown)}${fallen}${moved && `\n${moved}`}\nratchets only shrink; to accept deliberately rerun with --allow-growth "<reason>"${reason === '' ? ' (reason is empty)' : ''}`,
    };
};

/** Prints every message, stops the process when one of the verdicts refuses */
export const settleVerdicts = (verdicts: readonly GrowthVerdict[]): void => {
    for (const { ok, message } of verdicts)
        if (message) (ok ? console.info : console.error)(message);

    if (verdicts.some((v) => !v.ok)) process.exit(1);
};

export const enforceNoGrowth = (
    file: string,
    next: Counts,
    prev: Counts,
    argv: string[] = process.argv
): void =>
    settleVerdicts([growthVerdict(file, next, prev, argv, renamesSince)]);

export const readCountsFile = (file: string): Counts | null => {
    const full = path.join(ROOT, file);

    return fs.existsSync(full)
        ? (JSON.parse(fs.readFileSync(full, 'utf8')) as Counts)
        : null;
};
