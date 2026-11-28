import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

export type Counts = Record<string, number>;

const total = (c: Counts): number =>
    Object.values(c).reduce((sum, n) => sum + n, 0);

const grownKeys = (next: Counts, prev: Counts): string[] =>
    Object.entries(next)
        .filter(([key, n]) => n > (prev[key] ?? 0))
        .map(([key, n]) => `${key}: ${prev[key] ?? 0} -> ${n}`)
        .sort();

/** Growth is the ratchet's total going up; moves and splits with the same or lower total pass. */
export const growthOf = (next: Counts, prev: Counts): string[] =>
    total(next) > total(prev) ? grownKeys(next, prev) : [];

export const movesOf = (next: Counts, prev: Counts): string[] =>
    total(next) > total(prev) ? [] : grownKeys(next, prev);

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
    grown: string[],
    argv: string[]
): GrowthVerdict => {
    if (!grown.length) return { ok: true };

    const reason = allowGrowthReason(argv);

    const list = grown.map((g) => `  ${g}`).join('\n');

    if (reason)
        return {
            ok: true,
            message: `ratchet growth allowed in ${file}; paste into the commit message:\nRatchet-growth: ${file} - ${reason}\n${list}`,
        };

    return {
        ok: false,
        message: `refusing to grow ${file}:\n${list}\nratchets only shrink; to accept deliberately rerun with --allow-growth "<reason>"${reason === '' ? ' (reason is empty)' : ''}`,
    };
};

export const enforceNoGrowth = (
    file: string,
    next: Counts,
    prev: Counts,
    argv: string[] = process.argv
): void => {
    const moves = movesOf(next, prev);

    if (moves.length)
        console.info(
            `${file}: per-key moves with a non-growing total:\n${moves.map((m) => `  ${m}`).join('\n')}`
        );

    const verdict = growthVerdict(file, growthOf(next, prev), argv);

    if (verdict.message)
        (verdict.ok ? console.info : console.error)(verdict.message);

    if (!verdict.ok) process.exit(1);
};

export const readCountsFile = (file: string): Counts | null => {
    const full = path.join(ROOT, file);

    return fs.existsSync(full)
        ? (JSON.parse(fs.readFileSync(full, 'utf8')) as Counts)
        : null;
};
