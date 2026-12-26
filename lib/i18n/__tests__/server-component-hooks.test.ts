import { describe, expect, it } from 'vitest';

import { readSource, walkSources } from '../test/import-graph';
import { reach } from '../test/route-namespaces';

import { ROOT_NAMESPACES } from '@/lib/i18n/scopes/scopes';

const USE_CLIENT = /^\s*(?:\/\/[^\n]*\n\s*)*["']use client["']/;

// the request config of server components loads only these namespaces (see lib/i18n/request.ts)
const REQUEST_NAMESPACES = ['common', 'validation'];

const SYNC_HOOK = /\buseTranslations\(\s*["'`]([A-Za-z]+)/g;

describe('server components', () => {
    it('call the sync useTranslations only for namespaces of the request config', () => {
        const roots = walkSources('app').filter(
            (f) =>
                /\/(page|layout|template|default)\.tsx$/.test(f) &&
                !USE_CLIENT.test(f)
        );

        const bad: string[] = [];

        for (const [file, modes] of reach(roots, false)) {
            if (!modes.has('server')) continue;

            for (const [, ns] of readSource(file).matchAll(SYNC_HOOK))
                if (!REQUEST_NAMESPACES.includes(ns))
                    bad.push(`${file}: ${ns}`);
        }

        expect(bad).toEqual([]);
    });
});

describe('app header', () => {
    it('reads only namespaces delivered by the root layout (it renders outside every scope)', () => {
        const graph = reach(['components/layout/header/HeaderGate.tsx'], false);

        const hook =
            /\b(?:useTranslations|useTranslator)\(\s*["'`]([A-Za-z]+)/g;

        const bad: string[] = [];

        expect(graph.size).toBeGreaterThan(20);

        for (const file of graph.keys()) {
            for (const [, ns] of readSource(file).matchAll(hook))
                if (!(ROOT_NAMESPACES as readonly string[]).includes(ns))
                    bad.push(`${file}: ${ns}`);
        }

        expect(bad).toEqual([]);
    });
});
