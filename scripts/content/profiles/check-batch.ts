import * as fs from 'fs';

import { CYRILLIC, type Entry,parseKind, readTemplateRows } from './content';

import {
    spellProfileDocSchema,
    spellProfileFactsSchema,
} from '@/lib/server/spells/profile-schema';
import {
    unitProfileDocSchema,
    unitProfileFactsSchema,
} from '@/lib/server/units/profile-schema';

const USAGE = 'usage: tsx scripts/content/profiles/check-batch.ts <file> <units|spells> <template>';

interface Node {
    type?: string;
    attrs?: { level?: number };
    text?: string;
    content?: Node[];
}

const textsOf = (node: Node): string[] =>
    node.type === 'text' ? [node.text ?? ''] : (node.content ?? []).flatMap(textsOf);

/** Lore is headings level 2, paragraphs and bullet lists; every block holds text. */
export function loreShapeProblems(lore: { content?: Node[] }): string[] {
    const blocks = lore.content ?? [];

    const problems = blocks.flatMap((b, i) => {
        if (b.type === 'paragraph' || b.type === 'bulletList') return [];

        if (b.type === 'heading')
            return b.attrs?.level === 2 ? [] : [`block ${i}: heading level ${b.attrs?.level}, expected 2`];

        return [`block ${i}: unexpected type "${b.type}"`];
    });

    if (blocks.length === 0) problems.push('empty lore');

    if (!blocks.some((b) => b.type === 'paragraph')) problems.push('lore has no paragraphs');

    return problems;
}

interface Facts {
    tags?: string[];
    fields?: { key: string; value: string }[];
    text?: Node;
}

const factsStrings = (facts: Facts): string[] => [
    ...(facts.tags ?? []),
    ...(facts.fields ?? []).flatMap((f) => [f.key, f.value]),
    ...textsOf(facts.text ?? {}),
];

export function languageProblems(lang: 'en' | 'uk', lore: Node, facts: Facts): string[] {
    const loreTexts = textsOf(lore);

    const all = [...loreTexts, ...factsStrings(facts)];

    if (lang === 'en')
        return all.some((s) => CYRILLIC.test(s)) ? ['en contains Cyrillic'] : [];

    const problems: string[] = [];

    if (!loreTexts.some((s) => CYRILLIC.test(s))) problems.push('uk lore has no Cyrillic');

    const loreBlocks = (lore.content ?? []).filter((b) => !textsOf(b).some((s) => CYRILLIC.test(s)));

    if (loreBlocks.length > 0 && loreTexts.some((s) => CYRILLIC.test(s)))
        problems.push(`uk lore: ${loreBlocks.length} block(s) without Cyrillic`);

    if (!factsStrings(facts).some((s) => CYRILLIC.test(s))) problems.push('uk facts have no Cyrillic');

    return problems;
}

function check(file: string, rawKind: string, template: string): string[] {
    const kind = parseKind(rawKind);

    const known = new Set(readTemplateRows(kind, template).map((r) => r.name));

    const [docSchema, factsSchema] =
        kind === 'units'
            ? [unitProfileDocSchema, unitProfileFactsSchema]
            : [spellProfileDocSchema, spellProfileFactsSchema];

    const batch = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Entry>;

    const problems: string[] = [];

    for (const [name, entry] of Object.entries(batch)) {
        const add = (msg: string) => problems.push(`${name}: ${msg}`);

        if (!known.has(name)) add(`not a ${kind} name in ${template}`);

        for (const lang of ['en', 'uk'] as const) {
            const profile = entry[lang] as { lore?: unknown; facts?: unknown } | undefined;

            if (!profile?.lore || !profile.facts) {
                add(`${lang} missing lore or facts`);
                continue;
            }

            const lore = docSchema.safeParse(profile.lore);

            const facts = factsSchema.safeParse(profile.facts);

            if (!lore.success) add(`${lang} lore schema: ${lore.error.issues[0]?.message}`);
            else for (const p of loreShapeProblems(lore.data)) add(`${lang} ${p}`);

            if (!facts.success)
                add(`${lang} facts schema: ${facts.error.issues[0]?.path.join('.')} ${facts.error.issues[0]?.message}`);

            if (lore.success && facts.success)
                for (const p of languageProblems(lang, lore.data, facts.data)) add(p);
        }
    }

    return problems;
}

if (require.main === module) {
    const [, , file, kind, template] = process.argv;

    if (!file || !kind || !template) {
        console.error(USAGE);
        process.exit(1);
    }

    const problems = check(file, kind, template);

    for (const p of problems) console.log(p);

    console.log(problems.length === 0 ? 'ok' : `${problems.length} problem(s)`);
    process.exit(problems.length === 0 ? 0 : 1);
}
