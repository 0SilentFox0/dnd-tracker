import type {
    HelpArea,
    HelpArticleDef,
    OnboardingAudience,
    OnboardingRole,
} from '@/lib/onboarding/types';
import { normalizeSearchText } from '@/lib/utils/common/format/text-search';
import { isForRole } from '@/lib/utils/help/role';

export interface HelpDoc {
    slug: string;
    title: string;
    keywords: string;
    summary: string;
    headings: string[];
    body: string;
    audience: OnboardingAudience;
    area: HelpArea;
    pages: string[];
}

export interface HelpHit {
    slug: string;
    score: number;
    snippet: { before: string; match: string; after: string } | null;
}

const WEIGHTS = {
    title: 100,
    keywords: 60,
    summary: 30,
    headings: 20,
    body: 5,
} as const;

type Field = keyof typeof WEIGHTS;

const FIELDS = Object.keys(WEIGHTS) as Field[];

const WORD_START_BOOST = 1.5;

const ROLE_BOOST = 1.2;

const SUBSTRING_MIN = 3;

const STEM_MIN = 5;

const STEM_CUT = 2;

const SNIPPET_BEFORE = 40;

const SNIPPET_AFTER = 80;

const SUGGESTED_MAX = 3;

/** An apostrophe inside a word (common in Ukrainian) does not start a new one */
const WORD_BEFORE = /[\p{L}\p{N}]'?$/u;

const asRecord = (value: unknown): Record<string, unknown> =>
    typeof value === 'object' && value !== null
        ? (value as Record<string, unknown>)
        : {};

const asText = (value: unknown) => (typeof value === 'string' ? value : '');

const blockText = (value: unknown) =>
    typeof value === 'string'
        ? value
        : Object.values(asRecord(value)).map(asText).join(' ');

export function buildHelpDocs(
    texts: Record<string, unknown>,
    articles: HelpArticleDef[]
): HelpDoc[] {
    return articles.flatMap((article) => {
        const entry = asRecord(texts[article.slug]);

        const title = asText(entry.title);

        if (!title) return [];

        const sections = asRecord(entry.sections);

        const own = article.sections.map((def, i) => ({
            def,
            text: asRecord(sections[`s${i}`]),
        }));

        return [
            {
                slug: article.slug,
                title,
                keywords: asText(entry.keywords),
                summary: asText(entry.summary),
                headings: own
                    .map(({ text }) => asText(text.heading))
                    .filter(Boolean),
                body: own
                    .flatMap(({ def, text }) =>
                        def.blocks.map((_, j) => blockText(text[`b${j}`]))
                    )
                    .filter(Boolean)
                    .join(' '),
                audience: article.audience,
                area: article.area,
                pages: article.pages ?? [],
            },
        ];
    });
}

/** `text` must already be normalised */
function findWord(text: string, word: string) {
    const first = text.indexOf(word);

    for (let at = first; at >= 0; at = text.indexOf(word, at + 1)) {
        if (!WORD_BEFORE.test(text.slice(Math.max(0, at - 3), at))) {
            return { at, atStart: true };
        }
    }

    return first >= 0 && word.length >= SUBSTRING_MIN
        ? { at: first, atStart: false }
        : null;
}

/** Normalised text plus, for each of its units, the range it came from */
function normalizeWithOffsets(text: string) {
    let normalized = '';

    let at = 0;

    const starts: number[] = [];

    const ends: number[] = [];

    for (const char of text) {
        const space = /\s/.test(char);

        const next = space
            ? normalized && !normalized.endsWith(' ')
                ? ' '
                : ''
            : normalizeSearchText(char);

        for (let k = 0; k < next.length; k++) {
            starts.push(at);
            ends.push(at + char.length);
        }

        normalized += next;
        at += char.length;
    }

    return { normalized, starts, ends };
}

const collapse = (text: string) => text.replace(/\s+/g, ' ');

function cutBefore(text: string) {
    if (text.length <= SNIPPET_BEFORE) return collapse(text).trimStart();

    const tail = text.slice(-SNIPPET_BEFORE);

    return `…${collapse(tail.slice(tail.search(/\s/) + 1))}`;
}

function cutAfter(text: string) {
    if (text.length <= SNIPPET_AFTER) return collapse(text).trimEnd();

    const head = text.slice(0, SNIPPET_AFTER);

    const space = head.lastIndexOf(' ');

    return `${collapse(space > 0 ? head.slice(0, space) : head)}…`;
}

function snippetOf(doc: HelpDoc, words: string[]): HelpHit['snippet'] {
    for (const text of [doc.summary, ...doc.headings, doc.body]) {
        const { normalized, starts, ends } = normalizeWithOffsets(text);

        const [best] = words
            .flatMap((word) => {
                const found = findWord(normalized, word);

                return found ? [{ ...found, length: word.length }] : [];
            })
            .sort(
                (a, b) => Number(b.atStart) - Number(a.atStart) || a.at - b.at
            );

        if (!best) continue;

        const from = starts[best.at];

        const to = ends[best.at + best.length - 1];

        return {
            before: cutBefore(text.slice(0, from)),
            match: text.slice(from, to),
            after: cutAfter(text.slice(to)),
        };
    }

    return null;
}

function rank(
    docs: HelpDoc[],
    words: string[],
    phrase: string,
    role?: OnboardingRole
): HelpHit[] {
    const found = docs.flatMap((doc) => {
        const fields: Record<Field, string> = {
            title: normalizeSearchText(doc.title),
            keywords: normalizeSearchText(doc.keywords),
            summary: normalizeSearchText(doc.summary),
            headings: normalizeSearchText(doc.headings.join(' ')),
            body: normalizeSearchText(doc.body),
        };

        let score = 0;

        for (const word of words) {
            const best = Math.max(
                ...FIELDS.map((field) => {
                    const match = findWord(fields[field], word);

                    if (!match) return 0;

                    return (
                        WEIGHTS[field] *
                        (match.atStart ? WORD_START_BOOST : 1)
                    );
                })
            );

            if (!best) return [];

            score += best;
        }

        if (role && isForRole(doc, role)) score *= ROLE_BOOST;

        return [{ doc, score, exact: fields.title === phrase }];
    });

    return found
        .sort(
            (a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score
        )
        .map(({ doc, score }) => ({
            slug: doc.slug,
            score,
            // costly over whole bodies on every keystroke, and only a few hits are shown
            get snippet() {
                return snippetOf(doc, words);
            },
        }));
}

export function searchHelp(
    docs: HelpDoc[],
    query: string,
    role?: OnboardingRole
): HelpHit[] {
    const phrase = normalizeSearchText(query);

    if (!phrase) return [];

    const words = phrase.split(' ');

    const hits = rank(docs, words, phrase, role);

    if (hits.length) return hits;

    // Crude stemming so that other grammatical cases still match
    const stems = words.map((w) =>
        w.length >= STEM_MIN ? w.slice(0, -STEM_CUT) : w
    );

    return stems.some((stem, i) => stem !== words[i])
        ? rank(docs, stems, phrase, role)
        : [];
}

const segmentsOf = (path: string) => path.split('/').filter(Boolean);

const isDynamic = (segment: string) =>
    segment.startsWith('[') && segment.endsWith(']');

/** Static segments outweigh dynamic ones; `-1` when the pattern does not match */
function specificity(pattern: string, path: string[]) {
    const parts = segmentsOf(pattern);

    const matches =
        parts.length === path.length &&
        parts.every((part, i) => isDynamic(part) || part === path[i]);

    return matches ? parts.filter((p) => !isDynamic(p)).length : -1;
}

export function docsForPath(
    docs: HelpDoc[],
    pathname: string,
    role?: OnboardingRole
): HelpDoc[] {
    const path = segmentsOf(pathname);

    const matched = docs
        .filter((doc) => !role || isForRole(doc, role))
        .map((doc) => ({
            doc,
            rank: Math.max(-1, ...doc.pages.map((p) => specificity(p, path))),
        }))
        .filter((m) => m.rank >= 0)
        .sort((a, b) => b.rank - a.rank)
        .slice(0, SUGGESTED_MAX)
        .map((m) => m.doc);

    if (matched.length) return matched;

    const quickstarts = role
        ? [`${role}-quickstart`]
        : ['dm-quickstart', 'player-quickstart'];

    return docs.filter((doc) => quickstarts.includes(doc.slug));
}
