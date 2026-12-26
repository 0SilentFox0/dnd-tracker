/**
 * Moves files by lists of `old<TAB>new` lines and rewrites every import and written path.
 * pnpm exec tsx scripts/shared/move-files.ts <list.tsv>... [--dry-run]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import {
    CODE_FILE,
    pathRewriter,
    resolveSpec,
    rewriteCode,
    rewriteCss,
    rewriteJson,
    scanCode,
    type Tree,
} from './move-files-rewrite';

const { posix } = path;

const FROZEN =
    /^(\.superpowers|docs\/archive|docs\/superpowers|prisma\/migrations)\//;

const PATH_TEXT =
    /^(ratchets\/.*\.json|\.github\/|\.claude\/rules\/|docs\/architecture\/|docs\/STATUS\.md$|scripts\/.*\.sh$|scripts\/git-hooks\/|[^/]*\.json$|(CLAUDE|ARCHITECTURE|README)\.md$)/;

export type Move = { from: string; to: string };

export type Report = {
    errors: string[];
    moved: Move[];
    skipped: Move[];
    missing: Move[];
    rewritten: string[];
    leftovers: string[];
    globs: string[];
};

function git(root: string, args: string[]) {
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))
    );

    return execFileSync('git', args, {
        cwd: root,
        env: { ...env, NODE_ENV: process.env.NODE_ENV },
        encoding: 'utf8',
        maxBuffer: 1 << 28,
    })
        .split('\0')
        .filter(Boolean);
}

export function parseList(text: string): Move[] {
    return text
        .split('\n')
        .map((line) => line.replace(/\r$/, ''))
        .filter((line) => line.trim() && !line.startsWith('#'))
        .map((line) => {
            const [from = '', to = '', ...rest] = line.split('\t');

            if (!from || !to || rest.length)
                throw new Error(`not "old<TAB>new": ${line}`);

            return { from: from.trim(), to: to.trim() };
        });
}

function checkMoves(root: string, moves: Move[], tracked: Set<string>) {
    const errors: string[] = [];

    const plan = {
        moved: [] as Move[],
        skipped: [] as Move[],
        missing: [] as Move[],
    };

    const olds = new Set(moves.map((m) => m.from));

    const seen = new Set<string>();

    for (const move of moves) {
        const { from, to } = move;

        for (const name of [from, to]) {
            if (posix.normalize(name) !== name || /^(\.\.|\/)/.test(name))
                errors.push(`not a repo path: ${name}`);
        }

        if (seen.has(`<${from}`)) errors.push(`listed twice: ${from}`);

        if (seen.has(`>${to}`)) errors.push(`target repeats: ${to}`);

        if (olds.has(to)) errors.push(`chain: ${from} -> ${to}`);

        seen.add(`<${from}`).add(`>${to}`);

        if (tracked.has(from)) {
            if (fs.existsSync(path.join(root, to)))
                errors.push(`target is taken: ${to}`);
            else plan.moved.push(move);
        } else if (tracked.has(to)) plan.skipped.push(move);
        else plan.missing.push(move);
    }

    return { errors, ...plan };
}

const snapshotMoves = (moves: Move[], tracked: Set<string>): Move[] => {
    const snap = (file: string) =>
        posix.join(
            posix.dirname(file),
            '__snapshots__',
            `${posix.basename(file)}.snap`
        );

    return moves
        .map((m) => ({ from: snap(m.from), to: snap(m.to) }))
        .filter(
            (m) => tracked.has(m.from) && !moves.some((o) => o.from === m.from)
        );
};

/** Root configs and what they import by relative paths run without the `@/` alias. */
function withoutAlias(read: (file: string) => string, tree: Tree) {
    const queue = [...tree.files].filter(
        (f) => !f.includes('/') && CODE_FILE.test(f)
    );

    const found = new Set(queue);

    for (const file of queue) {
        const to = tree.moves.get(file) ?? file;

        for (const { value } of scanCode(file, read(file)).specs) {
            if (!value.startsWith('.')) continue;

            const next = resolveSpec(value, { from: file, to }, tree);

            if (next && CODE_FILE.test(next) && !found.has(next)) {
                found.add(next);
                queue.push(next);
            }
        }
    }

    return found;
}

function buildTree(moves: Move[], tracked: Set<string>): Tree {
    const files = new Set(tracked);

    // the tree as it was: files moved earlier stand at their old paths too
    for (const { from } of moves) files.add(from);

    const dirs = new Set<string>();

    for (const file of files) {
        for (let d = posix.dirname(file); d !== '.'; d = posix.dirname(d))
            dirs.add(d);
    }

    return {
        files,
        dirs,
        moves: new Map(moves.map((m) => [m.from, m.to])),
        origins: new Map(moves.map((m) => [m.to, m.from])),
        noAlias: new Set(),
    };
}

/** New content per current path, only for files that change. */
function planRewrites(
    root: string,
    tree: Tree,
    tracked: Set<string>,
    listed: Set<string>
) {
    const rename = pathRewriter(tree.moves);

    const writes = new Map<string, string>();

    for (const current of tracked) {
        const isCode = CODE_FILE.test(current);

        const isCss = current.endsWith('.css');

        if (FROZEN.test(current) || listed.has(current)) continue;

        if (!isCode && !isCss && !PATH_TEXT.test(current)) continue;

        const file = path.join(root, current);

        if (!fs.existsSync(file) || fs.lstatSync(file).isSymbolicLink())
            continue;

        const source = fs.readFileSync(file, 'utf8');

        const from = tree.origins.get(current) ?? current;

        const at = { from, to: tree.moves.get(from) ?? current };

        let next = source;

        if (isCode) next = rename(rewriteCode(source, at, tree));
        else if (isCss) next = rename(rewriteCss(source, at, tree));
        else if (/^ratchets\/.*\.json$/.test(current))
            next = rewriteJson(source, rename);
        else next = rename(source);

        if (next !== source) writes.set(current, next);
    }

    return writes;
}

function findLeftovers(
    texts: Map<string, string>,
    moves: Move[],
    tree: Tree
): { leftovers: string[]; globs: string[] } {
    const names = moves.map(({ from }) => {
        const file = posix.basename(from);

        const to = tree.moves.get(from) ?? from;

        return {
            renamed: posix.basename(to) !== file,
            file,
            stem: file.replace(CODE_FILE, ''),
            parent: posix.basename(posix.dirname(from)),
            from,
        };
    });

    const emptied = new Set(moves.map((m) => posix.dirname(m.from)));

    const leftovers: string[] = [];

    const globs: string[] = [];

    for (const [file, text] of texts) {
        text.split('\n').forEach((line, i) => {
            const at = `${file}:${i + 1}`;

            for (const [, value = ''] of line.matchAll(
                /['"`]([^'"`\s]+)['"`]/g
            )) {
                const old = names.find(
                    (n) =>
                        value === n.file ||
                        [n.file, n.stem].some((s) =>
                            value.endsWith(`${n.parent}/${s}`)
                        )
                );

                // a bare file name in a text is still right; a leading "/" is a URL
                const stillRight =
                    value.startsWith('/') ||
                    (file.endsWith('.md') &&
                        value === old?.file &&
                        !old.renamed);

                if (old && !stillRight && resolvesNowhere(value, file, tree))
                    leftovers.push(`${at}  ${value}  (was ${old.from})`);
            }

            for (const [glob] of line.matchAll(
                /[\w@./[\]()-]*\*[\w@./[\]()*{},-]*/g
            )) {
                const base = glob
                    .slice(0, glob.indexOf('*'))
                    .replace(/^(@|\.)\//, '');

                const dir = base.slice(0, base.lastIndexOf('/'));

                // `**` still reaches the new subfolders
                if (dir && emptied.has(dir) && !/^[^*]*\*\*/.test(glob))
                    globs.push(`${at}  ${glob}`);
            }
        });
    }

    return { leftovers, globs };
}

const isNameOf = (value: string, file: string) =>
    value === file || value === file.replace(CODE_FILE, '');

// a string that still points at an existing file is not a leftover
function resolvesNowhere(value: string, file: string, tree: Tree) {
    const bare = value.replace(/^@\//, '');

    if ([...tree.origins.keys()].some((to) => isNameOf(bare, to))) return false;

    const target = resolveSpec(value, { from: file, to: file }, tree);

    return !target || tree.moves.has(target);
}

function dirtyFiles(root: string) {
    const entries = git(root, [
        'status',
        '--porcelain',
        '-z',
        '--untracked-files=all',
        '--no-renames',
    ]);

    return new Set(entries.map((e) => e.slice(3)));
}

function apply(root: string, moved: Move[], writes: Map<string, string>) {
    for (const [file, text] of writes)
        fs.writeFileSync(path.join(root, file), text);

    for (const { from, to } of moved) {
        fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true });
        git(root, ['mv', '--', from, to]);
    }

    for (const { from } of moved) {
        let dir = posix.dirname(from);

        while (dir !== '.') {
            const full = path.join(root, dir);

            if (!fs.existsSync(full) || fs.readdirSync(full).length) break;

            fs.rmdirSync(full);
            dir = posix.dirname(dir);
        }
    }
}

export function moveFiles(
    root: string,
    lists: string[],
    { dryRun = false } = {}
): Report {
    const moves = lists.flatMap((l) => parseList(fs.readFileSync(l, 'utf8')));

    const tracked = new Set(git(root, ['ls-files', '-z']));

    const { errors, moved, skipped, missing } = checkMoves(
        root,
        moves,
        tracked
    );

    const report: Report = {
        errors,
        moved,
        skipped,
        missing,
        rewritten: [],
        leftovers: [],
        globs: [],
    };

    if (errors.length) return report;

    moved.push(...snapshotMoves(moved, tracked));

    const known = [...moved, ...skipped];

    const tree = buildTree(known, tracked);

    const read = (file: string) =>
        fs.readFileSync(
            path.join(
                root,
                tracked.has(file) ? file : (tree.moves.get(file) ?? file)
            ),
            'utf8'
        );

    tree.noAlias = withoutAlias(read, tree);

    const listed = new Set(
        lists.map((l) => path.relative(root, path.resolve(l)))
    );

    const writes = planRewrites(root, tree, tracked, listed);

    const dirty = dirtyFiles(root);

    const touched = new Set([...writes.keys(), ...moved.map((m) => m.from)]);

    report.rewritten = [...writes.keys()].map((f) => tree.moves.get(f) ?? f);
    report.errors = [...touched]
        .filter((f) => dirty.has(f))
        .map((f) => `uncommitted changes: ${f}`);

    const texts = new Map<string, string>();

    for (const file of tracked) {
        if (FROZEN.test(file) || listed.has(file)) continue;

        if (!CODE_FILE.test(file) && !PATH_TEXT.test(file)) continue;

        const full = path.join(root, file);

        if (!fs.existsSync(full)) continue;

        texts.set(
            tree.moves.get(file) ?? file,
            writes.get(file) ?? fs.readFileSync(full, 'utf8')
        );
    }

    Object.assign(report, findLeftovers(texts, known, tree));

    if (!dryRun && !report.errors.length) apply(root, moved, writes);

    return report;
}

function print(report: Report, dryRun: boolean) {
    const section = (title: string, lines: string[]) => {
        console.log(`\n${title}: ${lines.length}`);

        for (const line of lines) console.log(`  ${line}`);
    };

    const show = (moves: Move[]) => moves.map((m) => `${m.from} -> ${m.to}`);

    if (report.errors.length) {
        section('STOPPED, nothing changed', report.errors);

        return;
    }

    section(dryRun ? 'would move' : 'moved', show(report.moved));
    section('already at the new place', show(report.skipped));
    section('missing', show(report.missing));
    section(dryRun ? 'would rewrite' : 'rewritten', report.rewritten);
    section('leftover strings, check by hand', report.leftovers);
    section('globs over folders that lost files', report.globs);
    console.log(
        '\nimport order: run `pnpm exec eslint --fix` on the rewritten files'
    );
}

function main(argv: string[]) {
    const dryRun = argv.includes('--dry-run');

    const lists = argv.filter((a) => !a.startsWith('--'));

    if (!lists.length) throw new Error('usage: move-files <list.tsv>...');

    const [top = ''] = execFileSync('git', ['rev-parse', '--show-toplevel'], {
        encoding: 'utf8',
    }).split('\n');

    const report = moveFiles(top, lists, { dryRun });

    print(report, dryRun);

    if (report.errors.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
    main(process.argv.slice(2));
