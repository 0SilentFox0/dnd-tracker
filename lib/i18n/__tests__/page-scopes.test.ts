import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { exists, parse, read, ROOT } from '../test/namespace-parser';
import { collectUses, reach, rootsOf } from '../test/route-namespaces';

import {
    CAMPAIGN_BASE,
    type RouteKey,
    routeNamespaces,
} from '@/lib/i18n/scopes/route-scopes';
import { ROOT_NAMESPACES } from '@/lib/i18n/scopes/scopes';

/** Not walked: `campaigns` has its own, stricter check (route-scopes.test.ts), `dev` answers 404 in production. */
const walk = (dir: string): string[] =>
    readdirSync(join(ROOT, dir)).flatMap((name) => {
        const rel = `${dir}/${name}`;

        if (
            name === '__tests__' ||
            rel === 'app/(app)/campaigns' ||
            rel === 'app/(app)/dev'
        )
            return [];

        if (statSync(join(ROOT, rel)).isDirectory()) return walk(rel);

        return name === 'page.tsx' ? [rel] : [];
    });

/** A key relative to the file's own hook that happens to start with a namespace name. */
const RELATIVE_KEYS = new Set(['units|components/ops/TimeSeriesChart.tsx']);

const NAMED: Record<string, readonly string[]> = { CAMPAIGN_BASE };

function declared(file: string): string[] {
    const found = read(file).matchAll(
        /<LocaleScope\s+namespaces=\{\s*(\[[^\]]*\]|\w+)\s*\}/g
    );

    const routes = [...read(file).matchAll(/<RouteScope\s+route="([^"]+)"/g)];

    const fromRoutes = routes.flatMap(([, route]) =>
        routeNamespaces(route as RouteKey, null)
    );

    const fromLocale = [...found].flatMap(([, value]) => {
        if (value.startsWith('['))
            return [...value.matchAll(/["'](\w+)["']/g)].map((m) => m[1]);

        if (!NAMED[value]) throw new Error(`${file}: unknown scope ${value}`);

        return [...NAMED[value]];
    });

    return [...fromRoutes, ...fromLocale];
}

const chainOf = (page: string) => {
    const roots = rootsOf(page);

    return exists('app/layout.tsx') ? ['app/layout.tsx', ...roots] : roots;
};

describe('page scopes outside a campaign', () => {
    const pages = walk('app');

    it('finds the pages', () => {
        expect(pages).toContain('app/(app)/admin/users/page.tsx');
        expect(pages.length).toBeGreaterThan(20);
    });

    it.each(pages)('%s: client code reads only what a scope provides', (page) => {
        const roots = chainOf(page);

        const graph = reach(roots, true);

        const files = [...graph.keys()];

        const scope = new Set<string>([
            ...ROOT_NAMESPACES,
            ...roots.flatMap(declared),
            ...files.flatMap((f) => parse(f).scope.lit),
        ]);

        const client = files.filter((f) => graph.get(f)!.has('client'));

        // a key outside a component is only a text ref, translated where it is shown
        const missing = collectUses(client).filter(
            (u) =>
                !scope.has(u.ns) &&
                !RELATIVE_KEYS.has(`${u.ns}|${u.file}`) &&
                (u.kind === 'hook' || /^(app|components)\//.test(u.file))
        );

        expect(missing.map((u) => `${u.ns} (${u.kind}) in ${u.file}`)).toEqual(
            []
        );
    });
});
