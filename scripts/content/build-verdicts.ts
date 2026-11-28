import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Verdict = 'FULL' | 'PARTIAL' | 'NONE';
type CoverageSet = 'spells' | 'monsterActions' | 'feats' | 'talents' | 'skills';
interface Entry {
    verdict: Verdict;
    keys: string[];
    set: CoverageSet;
}
type TemplateKey = 'srd-5.2' | 'grim-d100' | 'heroes-homm';
type VerdictFile = Record<
    TemplateKey,
    Partial<Record<CoverageSet, Record<string, Omit<Entry, 'set'>>>>
>;
interface Parsed {
    name: string;
    verdict: Verdict;
    keys: string[];
    set: CoverageSet;
    template: TemplateKey;
    source: string;
    ordinal?: number;
}
interface PackRow {
    slug: string;
    name: string;
}

const ROOT = process.cwd();

const REPORTS = join(ROOT, 'docs/superpowers/research/2026-11-28-content-gaps');

const read = (p: string) => readFileSync(p, 'utf8');

const readReport = (f: string) => read(join(REPORTS, f)).split('\n');

const loadPack = (key: string, file: string): PackRow[] =>
    JSON.parse(read(join(ROOT, 'data/templates', key, `${file}.json`)));

const norm = (s: string) =>
    s
        .toLowerCase()
        .replace(/[’`ʼ']/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();

// "<template>/<set>:<report name>" -> pack slug, for names that do not match by name
const SLUG_ALIASES: Record<string, string> = {
    'heroes-homm/spells:Відродження лісу': 'forest-rebirth',
};

function section(lines: string[], from: RegExp, to?: RegExp): string[] {
    const start = lines.findIndex((l) => from.test(l));

    if (start < 0) throw new Error(`section not found: ${from}`);

    let end = lines.length;

    if (to) {
        const e = lines.findIndex((l, i) => i > start && to.test(l));

        if (e >= 0) end = e;
    }

    return lines.slice(start + 1, end);
}

function parseSrd(file: string, source: string): Parsed[] {
    const out: Parsed[] = [];

    const re =
        /^- (\[mon\] )?(.+?)(?: \(L\d+\))? - (FULL|PARTIAL|NONE)(?: - (.*)| \[.*\])?$/;

    for (const l of section(readReport(file), /^## 4\./, /^## 5/)) {
        const m = re.exec(l);

        if (!m) continue;

        const keys = (m[4] ?? '')
            .replace(/\[[^\]]*\]/g, '')
            .split(',')
            .map((k) => k.trim())
            .filter((k) => k && k.toLowerCase() !== 'none');

        out.push({
            name: m[2].trim(),
            verdict: m[3] as Verdict,
            keys,
            set: m[1] ? 'monsterActions' : 'spells',
            template: 'srd-5.2',
            source,
        });
    }

    return out;
}

function parseGrim(): Parsed[] {
    const out: Parsed[] = [];

    const lines = readReport('gap-grim.md');

    let set: CoverageSet | null = null;

    const re = /^- `(FULL|PARTIAL|NONE) \| ([^|]*?) \| [^`]*` \(\d+\): (.*)$/;

    for (const l of section(lines, /^## 4\./)) {
        if (/^### SPELLS/.test(l)) set = 'spells';
        else if (/^### TALENTS/.test(l)) set = 'talents';

        const m = re.exec(l);

        if (!m || !set) continue;

        const keys = m[2]
            .split('/')
            .map((k) => k.trim())
            .filter((k) => k && k !== '—');

        for (const name of m[3].split(';')) {
            if (name.trim())
                out.push({
                    name: name.trim(),
                    verdict: m[1] as Verdict,
                    keys,
                    set,
                    template: 'grim-d100',
                    source: 'grim',
                });
        }
    }

    return out;
}

const HOMM_VERDICT: Record<string, Verdict> = {
    F: 'FULL',
    'F*': 'FULL',
    P: 'PARTIAL',
    N: 'NONE',
};

function parseHomm(): Parsed[] {
    const out: Parsed[] = [];

    const lines = readReport('gap-homm.md');

    const re = /^- (F\*|F|P|N) (.*)$/;

    const parts: [RegExp, RegExp, string][] = [
        [/^## 5a\./, /^## 5b\./, '5a'],
        [/^## 5b\./, /^## 5c\./, '5b'],
        [/^## 5c\./, /^## 6/, '5c'],
    ];

    for (const [from, to, tag] of parts) {
        for (const l of section(lines, from, to)) {
            const m = re.exec(l);

            if (!m) continue;

            let rest = m[2];

            let name: string;

            let set: CoverageSet;

            let template: TemplateKey = 'heroes-homm';

            let ordinal: number | undefined;

            if (tag === '5a') {
                name = rest.replace(/\s+\(L\d+\).*$/, '');
                set = 'spells';
            } else if (tag === '5b') {
                const sm = /^#(\d+) (.*)$/.exec(rest);

                if (!sm) throw new Error(`bad skill line: ${l}`);

                ordinal = Number(sm[1]);
                rest = sm[2];
                name = rest
                    .replace(/ \[[^\]]*\]\s*$/, '')
                    .replace(/ \((?:mastery|[^)]*ability note)[^)]*\)\s*$/, '')
                    .trim();
                set = 'skills';
            } else {
                name = rest.replace(/:.*$/, '');
                set = 'feats';
                template = 'srd-5.2';
            }

            out.push({
                name: name.trim(),
                verdict: HOMM_VERDICT[m[1]],
                keys: [],
                set,
                template,
                source: `homm-${tag}`,
                ordinal,
            });
        }
    }

    return out;
}

interface Index {
    exact: Map<string, string[]>;
    fuzzy: Map<string, string[]>;
}

function buildIndex(rows: { slug: string; names: string[] }[]): Index {
    const exact = new Map<string, string[]>();

    const fuzzy = new Map<string, string[]>();

    const push = (m: Map<string, string[]>, k: string, slug: string) => {
        const a = m.get(k) ?? [];

        if (!a.includes(slug)) a.push(slug);

        m.set(k, a);
    };

    for (const r of rows)
        for (const n of r.names) {
            push(exact, n, r.slug);
            push(fuzzy, norm(n), r.slug);
        }

    return { exact, fuzzy };
}

function pickSlug(
    idx: Index,
    name: string,
    taken: Set<string>
): string | undefined {
    const lookups = [
        (i: Index) => i.exact.get(name),
        (i: Index) => i.fuzzy.get(norm(name)),
    ];

    for (const f of lookups) {
        const c = f(idx)?.find((s) => !taken.has(s));

        if (c) return c;
    }

    return undefined;
}

function prefixSlug(idx: Index, name: string, taken: Set<string>) {
    const n = norm(name);

    let best: { len: number; slug: string } | undefined;

    for (const [k, slugs] of idx.fuzzy) {
        const slug = slugs.find((x) => !taken.has(x));

        if (slug && n.startsWith(k + ' ') && (!best || k.length > best.len))
            best = { len: k.length, slug };
    }

    return best?.slug;
}

const uk = JSON.parse(
    read(join(ROOT, 'data/templates/heroes-homm/i18n/uk.json'))
) as Record<string, { text?: string; en?: string } | string>;

const ukNames = (kind: string, slug: string): string[] => {
    const v = uk[`${kind}/${slug}/name`];

    if (!v) return [];

    return typeof v === 'string'
        ? [v]
        : ([v.text, v.en].filter(Boolean) as string[]);
};

const spellsSrd = loadPack('srd-5.2', 'spells');

const featsSrd = loadPack('srd-5.2', 'feats');

const spellsGrim = loadPack('grim-d100', 'spells');

const talentsGrim = loadPack('grim-d100', 'feats');

const spellsHomm = loadPack('heroes-homm', 'spells');

const skillsHomm = loadPack('heroes-homm', 'skills');

const withNames = (rows: PackRow[], kind?: string) =>
    rows.map((r) => ({
        slug: r.slug,
        names: [r.name, ...(kind ? ukNames(kind, r.slug) : [])],
    }));

const isMonsterSlug = (slug: string) => (slug.match(/_/g) ?? []).length >= 2;

const indexes: Record<string, Index> = {
    'srd-5.2/all': buildIndex(withNames(spellsSrd)),
    'srd-5.2/feats': buildIndex(withNames(featsSrd)),
    'grim-d100/spells': buildIndex(withNames(spellsGrim)),
    'grim-d100/talents': buildIndex(withNames(talentsGrim)),
    'heroes-homm/spells': buildIndex(withNames(spellsHomm, 'spells')),
    'heroes-homm/skills': buildIndex(withNames(skillsHomm, 'skills')),
};

const parsed = [
    ...parseSrd('gap-srd-al.md', 'srd-al'),
    ...parseSrd('gap-srd-mz.md', 'srd-mz'),
    ...parseGrim(),
    ...parseHomm(),
];

const result: VerdictFile = {
    'srd-5.2': {},
    'grim-d100': {},
    'heroes-homm': {},
};

const taken = new Map<string, Set<string>>();

const unmatched: string[] = [];

const totals = new Map<string, Record<Verdict, number>>();

for (const p of parsed) {
    const isSrdSpellRow =
        p.template === 'srd-5.2' && p.source.startsWith('srd-');

    const lookup = isSrdSpellRow ? 'srd-5.2/all' : `${p.template}/${p.set}`;

    const idx = indexes[lookup];

    const t = taken.get(lookup) ?? new Set<string>();

    taken.set(lookup, t);

    const slug =
        SLUG_ALIASES[`${lookup}:${p.name}`] ??
        SLUG_ALIASES[`${p.template}/${p.set}:${p.name}`] ??
        pickSlug(idx, p.name, t) ??
        (p.set === 'skills' ? prefixSlug(idx, p.name, t) : undefined);

    if (!slug) {
        unmatched.push(`${lookup}: ${p.name} (${p.source})`);
        continue;
    }

    t.add(slug);

    if (isSrdSpellRow)
        p.set =
            p.set === 'monsterActions' || isMonsterSlug(slug)
                ? 'monsterActions'
                : 'spells';

    const group = `${p.template}/${p.set}`;

    (result[p.template][p.set] ??= {})[slug] = {
        verdict: p.verdict,
        keys: p.keys,
    };

    const tot = totals.get(group) ?? { FULL: 0, PARTIAL: 0, NONE: 0 };

    tot[p.verdict]++;
    totals.set(group, tot);
}

writeFileSync(
    join(REPORTS, 'verdicts.json'),
    JSON.stringify(result, null, 2) + '\n'
);

const counts = new Map<string, number>();

for (const p of parsed) {
    const g = `${p.template}/${p.set}`;

    counts.set(g, (counts.get(g) ?? 0) + 1);
}
for (const [g, t] of [...totals].sort()) {
    const n = t.FULL + t.PARTIAL + t.NONE;

    console.log(
        `${g}: matched ${n}/${counts.get(g)} FULL ${t.FULL} PARTIAL ${t.PARTIAL} NONE ${t.NONE}`
    );
}

const unusedGrim = (g: string, rows: PackRow[]) =>
    rows.filter((r) => !taken.get(g)?.has(r.slug)).map((r) => r.slug);

for (const [g, rows] of [
    ['srd-5.2/all', spellsSrd],
    ['grim-d100/spells', spellsGrim],
    ['grim-d100/talents', talentsGrim],
    ['heroes-homm/spells', spellsHomm],
    ['heroes-homm/skills', skillsHomm],
] as [string, PackRow[]][]) {
    const u = unusedGrim(g, rows);

    if (u.length)
        console.log(
            `pack rows without verdict in ${g}: ${u.length} ${u.slice(0, 8).join(', ')}`
        );
}
console.log(`unmatched: ${unmatched.length}`);
for (const u of unmatched) console.log('  ' + u);
