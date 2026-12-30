import { readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

import {
    exists,
    NS,
    parse,
    read,
    REEXPORTS,
    ROOT,
    ukMsgs,
    type Use,
} from './namespace-parser';
import { type RoleRoot, roleRootCollector } from './role-roots';

for (const ns of NS) ukMsgs[ns] = JSON.parse(read(`messages/uk/${ns}.json`));

// ---------- graph per route ----------
export function campaignPages(): string[] {
    const pages: string[] = [];

    const walk = (dir: string) => {
        for (const n of readdirSync(join(ROOT, dir))) {
            const rel = `${dir}/${n}`;

            if (n === '__tests__' || n === 'node_modules') continue;

            if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
            else if (n === 'page.tsx') pages.push(rel);
        }
    };

    walk('app/(app)/campaigns');

    return pages.sort();
}

const SEG_FILES = ['layout', 'template', 'loading', 'error', 'not-found'];

export const rootsOf = (page: string): string[] => {
    const dir = dirname(page);

    const parts = dir.split('/');

    const out = [page];

    for (let i = 2; i <= parts.length; i++) {
        const d = parts.slice(0, i).join('/');

        for (const s of SEG_FILES) for (const e of ['tsx', 'ts']) if (exists(`${d}/${s}.${e}`)) out.push(`${d}/${s}.${e}`);
    }

    return out;
};
export const routeName = (p: string) => dirname(p).replace(/^app\/campaigns\/?/, '') || '/';

export type Mode = 'server' | 'client';

const exportsName = (file: string, name: string, depth = 0): boolean => {
    if (depth > 8) return true;

    const info = parse(file);

    if (!info.barrel) return new RegExp(`export\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|var|function\\*?|class|enum|type|interface)\\s+${name}\\b|export\\s*\\{[^}]*\\b${name}\\b|export\\s+default`).test(info.text) || name === 'default' || /export\s*\*/.test(info.text);

    return REEXPORTS.get(file)!.some((r) => (r.star ? exportsName(r.target, name, depth + 1) : r.map.some((x) => x.split('=')[0] === name || x === '*=*')));
};

export function reach(
    roots: string[],
    blockSystems: boolean,
    parents?: Map<string, string>,
    opts: {
        skip?: (file: string) => boolean;
        mode?: Mode;
        /** an import not to follow */
        cut?: (file: string, target: string) => boolean;
    } = {}
) {
    const seen = new Map<string, Set<Mode>>();

    const barrelSeen = new Set<string>();

    const queue: [string, Mode, string[] | null, string?][] = roots.map((r) => [r, opts.mode ?? 'server', null]);

    while (queue.length) {
        const [f, m0, names, par] = queue.pop()!;

        if (blockSystems && f.startsWith('systems/')) continue;

        if (opts.skip?.(f)) continue;

        const info = parse(f);

        if (info.serverOnly) continue;

        const m: Mode = info.useClient ? 'client' : m0;

        if (info.barrel && names) {
            for (const n of names) {
                const key = `${f}::${n}::${m}`;

                if (barrelSeen.has(key)) continue;

                barrelSeen.add(key);
                for (const r of REEXPORTS.get(f)!) {
                    const hit = r.map.find((x) => x.split('=')[0] === n);

                    if (hit) queue.push([r.target, m, [hit.split('=')[1]], f]);
                    else if (r.star && exportsName(r.target, n)) queue.push([r.target, m, [n], f]);
                    else if (r.map.includes('*=*')) queue.push([r.target, m, null, f]);
                }
            }

            if (!seen.has(f)) seen.set(f, new Set([m]));
            else seen.get(f)!.add(m);

            continue;
        }

        const set = seen.get(f) ?? new Set<Mode>();

        if (set.has(m)) continue;

        set.add(m);
        seen.set(f, set);

        if (par && parents && !parents.has(f)) parents.set(f, par);

        if (info.barrel) {
            for (const r of REEXPORTS.get(f)!) queue.push([r.target, m, null, f]);
            continue;
        }

        for (const e of info.edges)
            if (!opts.cut?.(f, e.target)) queue.push([e.target, m, e.names, f]);
    }

    return seen;
}

/** Literal-key false positives: tour anchors, hint ids, metric names and text refs that only look like `ns.key`. */
export const FALSE_POSITIVE_FILES: ReadonlySet<string> = new Set([
    'lib/onboarding/demo-tours.ts',
    'lib/onboarding/hints.ts',
    'lib/ops/metrics-catalog.ts',
    'lib/utils/battle/view/health.ts',
]);

/** Namespaces translated on the server (getTranslator), so their literal keys never reach the client bundle. */
export const SERVER_TRANSLATED: ReadonlySet<string> = new Set(['errors', 'assistant', 'compendiumReport']);

export type UseKind = 'hook' | 'server' | 'literal' | 'template';
export interface NsUse { ns: string; file: string; kind: UseKind }
export interface RouteGraph {
    page: string;
    chain: string[];
    files: ReadonlySet<string>;
    uses: NsUse[];
    declaredRoutes: string[];
    usesBase: boolean;
    roleRoots: RoleRoot[];
}

const countsUse = (u: Use, file: string) =>
    !((u.how === 'literal' || u.how === 'template') && (FALSE_POSITIVE_FILES.has(file) || SERVER_TRANSLATED.has(u.ns)));

export function collectUses(files: Iterable<string>): NsUse[] {
    const out: NsUse[] = [];

    const seen = new Set<string>();

    for (const file of files) {
        for (const u of parse(file).uses) {
            if (!countsUse(u, file)) continue;

            const id = `${u.ns}|${file}|${u.how}`;

            if (seen.has(id)) continue;

            seen.add(id);
            out.push({ ns: u.ns, file, kind: u.how });
        }
    }

    return out;
}

const ROUTE_ATTR = /<RouteScope[^>]*route=["']([^"']+)["']/g;

export function routeGraph(page: string): RouteGraph {
    const roots = rootsOf(page);

    const chain = roots.filter((r) => r.endsWith('/layout.tsx'));

    const roleRoots = roleRootCollector();

    const graph = reach(roots, true, undefined, { skip: roleRoots.skip });

    const clientFiles = [...graph].filter(([, modes]) => modes.has('client')).map(([f]) => f);

    const declaredRoutes = [...chain, page].flatMap((f) => [...read(f).matchAll(ROUTE_ATTR)].map((m) => m[1]));

    return {
        page,
        chain,
        files: new Set(graph.keys()),
        uses: collectUses(clientFiles),
        declaredRoutes,
        usesBase: chain.includes('app/(app)/campaigns/layout.tsx'),
        roleRoots: roleRoots.found(),
    };
}

const withoutNs = new Map<string, ReturnType<typeof reach>>();

/** True when every client path from the roots to `file` goes through an `onDemand` import that loads `ns` */
export function providedOnDemand(
    roots: string[],
    ns: string,
    file: string
): boolean {
    const key = `${ns}|${roots.join()}`;

    let graph = withoutNs.get(key);

    if (!graph) {
        graph = reach(roots, true, undefined, {
            skip: roleRootCollector().skip,
            cut: (from, target) =>
                !!parse(from).onDemand.get(target)?.split(' ').includes(ns),
        });
        withoutNs.set(key, graph);
    }

    return !graph.get(file)?.has('client');
}
