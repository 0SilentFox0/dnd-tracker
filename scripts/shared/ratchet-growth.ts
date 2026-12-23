import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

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

/** New and higher entries. A lower entry elsewhere does not pay for them, so a move or a split is growth too. */
export const growthOf = (next: Counts, prev: Counts): string[] =>
    changes(prev, next, (before, after) => after > before);

export const allowGrowthReason = (argv: string[]): string | null => {
    const i = argv.indexOf('--allow-growth');

    if (i < 0) return null;

    return argv[i + 1]?.trim() && !argv[i + 1].startsWith('--')
        ? argv[i + 1].trim()
        : '';
};

export type GrowthVerdict =
    | { ok: true; message?: string }
    | { ok: false; message: string };

export const growthVerdict = (
    file: string,
    next: Counts,
    prev: Counts,
    argv: string[]
): GrowthVerdict => {
    const grown = growthOf(next, prev);

    if (!grown.length) return { ok: true };

    const reason = allowGrowthReason(argv);

    const size = `${total(prev)} -> ${total(next)}`;

    const list = grown.map((g) => `  ${g}`).join('\n');

    if (reason)
        return {
            ok: true,
            message: `ratchet growth allowed in ${file}; paste into the commit message:\nRatchet-growth: ${file} ${size} - ${reason}\n${list}`,
        };

    const lowered = changes(prev, next, (before, after) => after < before);

    const moved =
        total(next) > total(prev)
            ? ''
            : `\nthe total does not grow (${size}); if this is a move or a split, these entries fell:\n${lowered.map((g) => `  ${g}`).join('\n')}`;

    return {
        ok: false,
        message: `refusing new or higher entries in ${file}:\n${list}${moved}\nratchets only shrink; to accept deliberately rerun with --allow-growth "<reason>"${reason === '' ? ' (reason is empty)' : ''}`,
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
): void => settleVerdicts([growthVerdict(file, next, prev, argv)]);

export const readCountsFile = (file: string): Counts | null => {
    const full = path.join(ROOT, file);

    return fs.existsSync(full)
        ? (JSON.parse(fs.readFileSync(full, 'utf8')) as Counts)
        : null;
};
