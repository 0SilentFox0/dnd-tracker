import fs from 'node:fs';
import path from 'node:path';

import {
    importSpecs,
    resolveSpec,
    ROOT,
} from '../../lib/__tests__/helpers/static-graph';
import { enforceNoGrowth } from './ratchet-growth';

export const BASELINE_FILE = 'ratchets/import-cycles-baseline.json';

const SCAN_DIRS = ['app', 'components', 'lib', 'systems', 'scripts', 'types'];

const SKIP_DIRS = new Set(['node_modules', '.next', '.git']);

export type Graph = Map<string, string[]>;

export function importsOf(file: string, source: string): string[] {
    return importSpecs(source)
        .map((spec) => resolveSpec(file, spec))
        .filter((f): f is string => !!f)
        .map((f) => path.relative(ROOT, f));
}

function listSources(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];

    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);

        if (e.isDirectory())
            return SKIP_DIRS.has(e.name) ? [] : listSources(full);

        return /\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.d.ts')
            ? [full]
            : [];
    });
}

export function scanGraph(): Graph {
    const graph: Graph = new Map();

    for (const dir of SCAN_DIRS)
        for (const file of listSources(path.join(ROOT, dir)))
            graph.set(
                path.relative(ROOT, file),
                importsOf(file, fs.readFileSync(file, 'utf8'))
            );

    return graph;
}

/** Tarjan; components of size > 1 (or a self-import), each sorted, list sorted. */
export function findSccs(graph: Graph): string[][] {
    const index = new Map<string, number>();

    const low = new Map<string, number>();

    const onStack = new Set<string>();

    const stack: string[] = [];

    const result: string[][] = [];

    let counter = 0;

    const strongConnect = (root: string) => {
        const work: { node: string; i: number }[] = [{ node: root, i: 0 }];

        index.set(root, counter);
        low.set(root, counter++);
        stack.push(root);
        onStack.add(root);

        while (work.length) {
            const frame = work[work.length - 1];

            const edges = graph.get(frame.node) ?? [];

            if (frame.i < edges.length) {
                const next = edges[frame.i++];

                if (!graph.has(next)) continue;

                if (!index.has(next)) {
                    index.set(next, counter);
                    low.set(next, counter++);
                    stack.push(next);
                    onStack.add(next);
                    work.push({ node: next, i: 0 });
                } else if (onStack.has(next)) {
                    low.set(
                        frame.node,
                        Math.min(
                            low.get(frame.node) as number,
                            index.get(next) as number
                        )
                    );
                }

                continue;
            }

            work.pop();

            const parent = work[work.length - 1];

            if (parent)
                low.set(
                    parent.node,
                    Math.min(
                        low.get(parent.node) as number,
                        low.get(frame.node) as number
                    )
                );

            if (low.get(frame.node) === index.get(frame.node)) {
                const scc: string[] = [];

                let n: string;

                do {
                    n = stack.pop() as string;
                    onStack.delete(n);
                    scc.push(n);
                } while (n !== frame.node);

                if (scc.length > 1 || graph.get(scc[0])?.includes(scc[0]))
                    result.push(scc.sort());
            }
        }
    };

    for (const node of graph.keys()) if (!index.has(node)) strongConnect(node);

    return result.sort((a, b) => a[0].localeCompare(b[0]));
}

export const formatSccs = (sccs: string[][]) =>
    sccs.map((scc) => scc.join(' | ')).sort();

export function sccEdgeCount(graph: Graph, scc: string[]): number {
    const members = new Set(scc);

    return scc.reduce(
        (sum, f) =>
            sum + (graph.get(f) ?? []).filter((t) => members.has(t)).length,
        0
    );
}

/** Baseline entry: "a | b | c #<intra-SCC edges>"; the suffix is optional for old baselines. */
export const formatSccsWithEdges = (graph: Graph, sccs: string[][]) =>
    sccs.map((scc) => `${scc.join(' | ')} #${sccEdgeCount(graph, scc)}`).sort();

export type ParsedScc = { files: string[]; edges: number | null };

export function parseScc(entry: string): ParsedScc {
    const m = /^(.*) #(\d+)$/.exec(entry);

    return {
        files: (m ? m[1] : entry).split(' | '),
        edges: m ? Number(m[2]) : null,
    };
}

/** Growth of found SCCs versus the baseline: new SCCs, gained files, more edges. */
export function sccGrowth(found: string[], baseline: string[]): string[] {
    const base = baseline.map(parseScc);

    return found.flatMap((entry) => {
        const scc = parseScc(entry);

        const overlap = base.filter((b) =>
            b.files.some((f) => scc.files.includes(f))
        );

        if (!overlap.length) return [`new cycle: ${scc.files.join(' | ')}`];

        const known = new Set(overlap.flatMap((b) => b.files));

        const gained = scc.files.filter((f) => !known.has(f));

        const out: string[] = [];

        if (gained.length)
            out.push(
                `cycle gained files: ${gained.join(', ')} (in ${scc.files[0]} ...)`
            );

        const baseEdges = overlap.every((b) => b.edges !== null)
            ? overlap.reduce((sum, b) => sum + (b.edges as number), 0)
            : null;

        if (baseEdges !== null && scc.edges !== null && scc.edges > baseEdges)
            out.push(
                `cycle gained edges: ${baseEdges} -> ${scc.edges} (${scc.files[0]} ...)`
            );

        return out;
    });
}

export const currentCycles = () => {
    const graph = scanGraph();

    return formatSccsWithEdges(graph, findSccs(graph));
};

const sameScc = (a: ParsedScc, b: ParsedScc): boolean =>
    a.files.length === b.files.length &&
    a.files.every((f, i) => f === b.files[i]) &&
    (a.edges === null || b.edges === null || a.edges === b.edges);

export function diffBaseline(found: string[], baseline: string[]) {
    const f = found.map(parseScc);

    const b = baseline.map(parseScc);

    return {
        added: found.filter((_, i) => !b.some((x) => sameScc(f[i], x))),
        removed: baseline.filter((_, i) => !f.some((x) => sameScc(x, b[i]))),
    };
}

export const cycleFileCounts = (sccs: string[]): Record<string, number> =>
    Object.fromEntries(
        sccs.flatMap((entry) => {
            const { files, edges } = parseScc(entry);

            return [
                ...files.map((f) => [f, 1] as const),
                ...(edges === null ? [] : [[`edges:${files[0]}`, edges]]),
            ];
        })
    );

/** Edge counts of SCCs whose baseline entry has no `#N` are unknown, so they are not comparable. */
export const comparableCounts = (
    found: string[],
    baseline: string[]
): Record<string, number> => {
    const unknown = baseline
        .map(parseScc)
        .filter((b) => b.edges === null);

    const counts = cycleFileCounts(found);

    for (const entry of found) {
        const f = parseScc(entry);

        if (unknown.some((u) => u.files.some((x) => f.files.includes(x))))
            delete counts[`edges:${f.files[0]}`];
    }

    return counts;
};

export const readBaseline = (): string[] =>
    JSON.parse(fs.readFileSync(path.join(ROOT, BASELINE_FILE), 'utf8'));

function main() {
    const start = Date.now();

    const found = currentCycles();

    const secs = ((Date.now() - start) / 1000).toFixed(1);

    if (process.argv.includes('--write')) {
        const old = readBaseline();

        enforceNoGrowth(
            BASELINE_FILE,
            comparableCounts(found, old),
            cycleFileCounts(old)
        );

        fs.writeFileSync(
            path.join(ROOT, BASELINE_FILE),
            JSON.stringify(found, null, 4) + '\n'
        );
        console.log(`baseline written: ${found.length} SCC (${secs}s)`);

        return;
    }

    const baseline = readBaseline();

    const { added, removed } = diffBaseline(found, baseline);

    console.log(`${found.length} SCC (${secs}s)`);

    if (added.length) {
        const growth = sccGrowth(added, baseline);

        console.error('new/changed cycles:\n' + added.join('\n'));

        if (growth.length)
            console.error('cycle growth:\n' + growth.join('\n'));
    }

    if (removed.length)
        console.error(
            'cycles gone or changed, shrink the baseline (pnpm cycles --write):\n' +
                removed.join('\n')
        );

    if (added.length || removed.length) process.exit(1);
}

if (process.argv[1]?.endsWith('cycles.ts')) main();
