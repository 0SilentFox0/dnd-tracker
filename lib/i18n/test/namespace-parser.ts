import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

export const ROOT = process.cwd();

export const read = (f: string) => readFileSync(join(ROOT, f), 'utf8');

export const exists = (f: string) => existsSync(join(ROOT, f));

export const NS = readdirSync(join(ROOT, 'messages/uk'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .sort();

const NSSET = new Set(NS);

type J = Record<string, unknown>;

const isObj = (v: unknown): v is J =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

export const ukMsgs: Record<string, J> = {};

const resolvesPath = (ns: string, path: string[]): boolean => {
    let cur: unknown = ukMsgs[ns];

    for (const seg of path) {
        if (!isObj(cur) || !(seg in cur)) return false;

        cur = cur[seg];
    }

    return true;
};

// ---------- source parsing ----------
const EXTS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

const resolveFile = (spec: string): string | undefined => {
    const base = normalize(spec);

    return [...EXTS.map((e) => base + e), base].find(
        (p) =>
            /\.tsx?$/.test(p) && exists(p) && statSync(join(ROOT, p)).isFile()
    );
};

const TYPE_IMPORT =
    /(?:import|export)\s+type\s[^;"']*?from\s*["'][^"']+["'];?/g;

const ALL_TYPE_INLINE = /import\s*\{([^}]*)\}\s*from\s*["'][^"']+["'];?/g;

const USE_CLIENT =
    /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use client["']/;

export interface Use {
    ns: string;
    sub: string;
    how: 'hook' | 'server' | 'literal' | 'template';
    syncServerHook?: boolean;
}

interface Edge {
    target: string;
    names: string[] | null;
}

interface Info {
    text: string;
    useClient: boolean;
    serverOnly: boolean;
    imports: string[];
    edges: Edge[];
    /** `onDemand('ns', () => import(…))`: imported file -> the namespaces loaded with it, space-separated */
    onDemand: ReadonlyMap<string, string>;
    barrel: boolean;
    uses: Use[];
    dynamic: { call: string; arg: string }[];
    rootCalls: string[];
    scope: {
        lit: string[];
        battle: boolean;
        slots: string[];
        rulesForm: boolean;
        log: boolean;
    };
    tourLike: boolean;
}

export const cache = new Map<string, Info>();

function callArgs(text: string, start: number): string | null {
    let depth = 0;

    let i = start;

    for (; i < text.length; i++) {
        const c = text[i];

        if (c === '(' || c === '[' || c === '{') depth++;
        else if (c === ')' || c === ']' || c === '}') {
            depth--;

            if (depth === 0) return text.slice(start + 1, i);
        }

        if (i - start > 600) return null;
    }

    return null;
}

const splitTop = (s: string): string[] => {
    const out: string[] = [];

    let d = 0,
        cur = '',
        q = '';

    for (const c of s) {
        if (q) {
            cur += c;

            if (c === q) q = '';

            continue;
        }

        if (c === '"' || c === "'" || c === '`') {
            q = c;
            cur += c;
            continue;
        }

        if ('([{'.includes(c)) d++;

        if (')]}'.includes(c)) d--;

        if (c === ',' && d === 0) {
            out.push(cur);
            cur = '';
        } else cur += c;
    }

    if (cur.trim()) out.push(cur);

    return out;
};

const STR = /^\s*(["'`])([\w.]*)\1\s*$/;

export const REEXPORTS = new Map<
    string,
    { target: string; star: boolean; map: string[] }[]
>();

type Declared = (readonly [target: string, ns: string])[];

const ON_DEMAND =
    /\bonDemand(?:<[^(]*>)?\(\s*(\[[^\]]*\]|["']\w+["']),\s*\(\)\s*=>\s*import\(\s*["']([^"']+)["']\s*\)/g;

const onDemandCalls = (
    code: string,
    resolveSpec: (spec: string) => string | undefined
): Declared =>
    [...code.matchAll(ON_DEMAND)].flatMap((m) => {
        const t = resolveSpec(m[2]);

        return t ? [[t, (m[1].match(/\w+/g) ?? []).join(' ')] as const] : [];
    });

/** Another import of the same file would render it without the texts */
const onlyOnDemand = (declared: Declared, edges: Edge[]) =>
    new Map(
        declared.filter(
            ([t]) =>
                edges.filter((e) => e.target === t).length ===
                declared.filter(([other]) => other === t).length
        )
    );

/** The modules a file imports and, for a barrel, what it re-exports */
function parseImports(file: string, stripped: string) {
    const reexports: { target: string; star: boolean; map: string[] }[] = [];

    const imports: string[] = [];

    const edges: Edge[] = [];

    const resolveSpec = (spec: string) => {
        const abs = spec.startsWith('@/')
            ? spec.slice(2)
            : join(dirname(file), spec);

        return resolveFile(abs);
    };

    const noComments = stripped
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');

    const parseNames = (clause: string): string[] | null => {
        const c = clause.trim();

        if (c.startsWith('*') || !c) return null;

        const out: string[] = [];

        const def = /^([\w$]+)\s*(?:,|$)/.exec(c);

        if (def) out.push('default');

        const br = /\{([^}]*)\}/.exec(c);

        if (br)
            for (const part of br[1].split(',')) {
                const n = part
                    .trim()
                    .split(/\s+as\s+/)[0]
                    .replace(/^type\s+/, '');

                if (n) out.push(n);
            }

        if (/\*\s*as\s/.test(c)) return null;

        return out;
    };

    const declared = onDemandCalls(noComments, resolveSpec);

    const stmtRe =
        /(import|export)\s+([^;"']*?)\s*from\s*["'](@\/[^"']+|\.{1,2}\/[^"']*)["']/g;

    let rest = noComments;

    for (const m of noComments.matchAll(stmtRe)) {
        const t = resolveSpec(m[3]);

        if (!t) continue;

        imports.push(t);

        if (m[1] === 'import')
            edges.push({ target: t, names: parseNames(m[2]) });
        else {
            // export-from: record re-export mapping; names = what this barrel provides
            const star = /^\*/.test(m[2].trim());

            const br = /\{([^}]*)\}/.exec(m[2]);

            const map: string[] = [];

            if (br)
                for (const part of br[1].split(',')) {
                    const [orig, exp] = part.trim().split(/\s+as\s+/);

                    if (orig)
                        map.push(
                            `${exp ?? orig}=${orig.replace(/^type\s+/, '')}`
                        );
                }

            reexports.push({
                target: t,
                star: star && !/\*\s*as\s/.test(m[2]),
                map,
            });

            if (/\*\s*as\s/.test(m[2]))
                reexports[reexports.length - 1].map.push('*=*');
        }
    }
    for (const m of noComments.matchAll(
        /(?:import\s*\(\s*|import\s+)["'](@\/[^"']+|\.{1,2}\/[^"']*)["']/g
    )) {
        const t = resolveSpec(m[1]);

        if (t) {
            imports.push(t);
            edges.push({ target: t, names: null });
        }
    }
    rest = noComments
        .replace(/(?:import|export)\s+[^;]*?from\s*["'][^"']+["'];?/g, '')
        .replace(/(?:import|export)\s*(?:\(\s*)?["'][^"']+["']\)?;?/g, '')
        .trim();

    const barrel = reexports.length > 0 && rest === '';

    const onDemand = onlyOnDemand(declared, edges);

    return { imports, edges,
        onDemand, reexports, barrel };
}

/** Where a file takes translations from: hooks, server calls and literal keys */
function parseUses(text: string) {
    const uses: Use[] = [];

    const dynamic: Info['dynamic'] = [];

    const rootCalls: string[] = [];

    const addNs = (full: string, how: Use['how']) => {
        const [ns, ...rest] = full.split('.');

        uses.push({ ns, sub: rest.join('.'), how });
    };

    const hookRe =
        /\b(useTranslations|useTranslator|getTranslations|getTranslator)\s*(?:<[^>(]*>)?\(/g;

    for (const m of text.matchAll(hookRe)) {
        const call = m[1];

        const args = callArgs(text, m.index! + m[0].length - 1);

        if (args === null) continue;

        const parts = splitTop(args);

        const server = call.startsWith('get');

        let arg: string | undefined;

        if (call === 'getTranslator') arg = parts[1];
        else if (call === 'getTranslations' && parts[0]?.includes('namespace'))
            arg = parts[0].replace(/^[\s\S]*namespace\s*:/, '');
        else arg = parts[0];

        if (arg === undefined || !arg.trim()) {
            rootCalls.push(call);
            continue;
        }

        const s = arg.trim().replace(/[}\s]+$/, '');

        const lit = STR.exec(s);

        if (lit) {
            if (NSSET.has(lit[2].split('.')[0]))
                addNs(lit[2], server ? 'server' : 'hook');
            else dynamic.push({ call, arg: `UNKNOWN-NS ${lit[2]}` });
        } else dynamic.push({ call, arg: s.slice(0, 80) });
    }

    // literal keys
    const litRe = /["'`]([A-Za-z][A-Za-z0-9]*)\.([A-Za-z0-9_.]*)(\$\{)?/g;

    const seenLit = new Set<string>();

    const code = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:\\])\/\/.*$/gm, '$1');

    for (const m of code.matchAll(litRe)) {
        const ns = m[1];

        if (!NSSET.has(ns)) continue;

        const rest = m[2];

        const tmpl = !!m[3];

        if (!rest && !tmpl) continue;

        const trailingDot = rest.endsWith('.');

        const segs = rest.split('.').filter(Boolean);

        const ok =
            resolvesPath(ns, segs) ||
            ((tmpl || trailingDot) && resolvesPath(ns, segs));

        if (!ok) continue;

        const id = `${ns}.${rest}`;

        if (seenLit.has(id)) continue;

        seenLit.add(id);
        uses.push({ ns, sub: rest, how: tmpl ? 'template' : 'literal' });
    }

    return { uses, dynamic, rootCalls };
}

function parseScope(text: string): Info['scope'] {
    const scope = {
        lit: [] as string[],
        battle: false,
        slots: [] as string[],
        rulesForm: false,
        log: false,
    };

    if (/<ExtendLocaleScope/.test(text)) {
        for (const m of text.matchAll(
            /<ExtendLocaleScope\s+namespaces=\{\[([^\]]*)\]\}/g
        ))
            for (const s of m[1].matchAll(/["'](\w+)["']/g))
                scope.lit.push(s[1]);
        scope.battle = /BATTLE_NAMESPACES/.test(text);
        for (const m of text.matchAll(
            /system(?:Pack)?Scope\([\s\S]*?,\s*['"](\w+)['"]\s*\)/g
        ))
            scope.slots.push(m[1]);
        scope.rulesForm = /rulesFormScope\(/.test(text);
        scope.log = /logScope\(/.test(text);
    }

    return scope;
}

export function parse(file: string): Info {
    const hit = cache.get(file);

    if (hit) return hit;

    const text = read(file);

    const stripped = text
        .replace(TYPE_IMPORT, '')
        .replace(ALL_TYPE_INLINE, (m, inner: string) => {
            const items = inner
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);

            return items.length && items.every((s) => s.startsWith('type '))
                ? ''
                : m;
        });

    const { imports, edges, onDemand, reexports, barrel } = parseImports(
        file,
        stripped
    );

    const { uses, dynamic, rootCalls } = parseUses(text);

    const scope = parseScope(text);

    const info: Info = {
        text,
        useClient: USE_CLIENT.test(text),
        serverOnly:
            /["']server-only["']/.test(text) ||
            /^(lib\/server|app\/api)\//.test(file),
        imports,
        edges,
        onDemand,
        barrel,
        uses,
        dynamic,
        rootCalls,
        scope,
        tourLike: /data-tour|metric/i.test(text),
    };

    cache.set(file, info);
    REEXPORTS.set(file, reexports);

    return info;
}
