import { describe, expect, it } from 'vitest';

import { previewPresentation } from '../presentation';
import {
    confirmImport,
    type ImportInput,
    type ImportRepository,
    previewImport,
} from '../service';

import type { ExistingEntry } from '@/lib/server/compendium-import/plan/plan';
import { projectInput } from '@/lib/utils/compendium-import/flow';
import { D20_COMPENDIUM } from '@/systems/d20/server/compendium';

const actor = {
    campaignId: 'c',
    userId: 'dm',
    isDM: true,
    via: 'session' as const,
    scopes: null,
};

const secret = 'a-long-test-only-signing-key-for-import-preview';

const chapter = (name: string | undefined, text: string) => ({
    ...(name && { name }),
    entries: [text],
});

const BOOK = [
    chapter('Intro', 'first'),
    chapter('Towns', 'second'),
    chapter('Dragons', 'third'),
];

const APPENDICES = [
    BOOK[0],
    chapter('Appendix', 'monsters'),
    chapter('Appendix', 'maps'),
];

type Chapters = Array<ReturnType<typeof chapter> | null>;

const fileOf = (data: Chapters) => ({
    book: [{ id: 'b', name: 'Tome', source: 'T' }],
    bookData: [{ id: 'b', source: 'T', data }],
});

const asSent = (data: Chapters, excluded: number[] = []) =>
    projectInput(
        fileOf(data),
        ['book', 'bookData'],
        {},
        excluded.map((i) => `bookData[0].data[${i}]`)
    );

/** What a client sent before 2026-12-24: the left out chapters cut, the rest moved up */
const asSentBefore = (data: Chapters): ImportInput => ({
    categories: ['book', 'bookData'],
    json: JSON.stringify(fileOf(data)),
});

function campaign() {
    const pages = new Map<string, Record<string, unknown>>();

    const entries = new Map<string, ExistingEntry>();

    const repo: ImportRepository = {
        authorize: async () => undefined,
        compendium: async () => D20_COMPENDIUM,
        loadContext: async () => ({
            campaignId: 'c',
            existing: [...entries.values()].map((e) => ({
                ...e,
                body: pages.get(e.localId) ?? {},
                missing: !pages.has(e.localId),
            })),
        }),
        findRun: async () => undefined,
        transaction: async (_actor, callback) => callback(repo),
        write: async (_actor, row) => {
            pages.set(row.localId, row.body);

            return row.localId;
        },
        saveEntry: async (_actor, row) => {
            entries.set(row.key, {
                key: row.key,
                kind: row.kind,
                localId: row.localId,
                body: row.body,
                baseline: row.baseline ?? row.body,
            });
        },
        saveSources: async () => undefined,
        saveRun: async () => undefined,
    };

    let run = 0;

    const preview = (input: ImportInput) =>
        previewImport(actor, input, secret, repo);

    return {
        pages,
        entries,
        preview,
        async import(input: ImportInput) {
            const { token } = await preview(input);

            const report = await confirmImport(
                actor,
                input,
                token,
                `run-${++run}`,
                secret,
                repo
            );

            return report.rows.map((row) => row.status);
        },
        titles: () => [...pages.values()].map((page) => page.title),
    };
}

describe('chapters of a book imported in parts', () => {
    it('a chapter imported alone is the same page when the whole book follows', async () => {
        const c = campaign();

        expect(await c.import(asSent(BOOK, [0, 1]))).toEqual(['create']);
        expect(await c.import(asSent(BOOK))).toEqual([
            'create',
            'create',
            'unchanged',
        ]);
        expect(c.titles().sort()).toEqual([
            'Tome — Dragons',
            'Tome — Intro',
            'Tome — Towns',
        ]);
    });

    it('a chapter without a name is numbered by its place in the book', async () => {
        const c = campaign();

        const book = [chapter(undefined, 'a'), chapter(undefined, 'b')];

        await c.import(asSent(book, [0]));
        expect(c.titles()).toEqual(['Tome — 2']);

        expect(await c.import(asSent(book))).toEqual(['create', 'unchanged']);
    });

    it('chapters of one name are told apart by their places', async () => {
        const c = campaign();

        await c.import(asSent(APPENDICES, [0, 1]));

        expect(await c.import(asSent(APPENDICES))).toEqual([
            'create',
            'create',
            'unchanged',
        ]);
    });

    it('issues name the chapter by its place in the file', async () => {
        const { report } = await campaign().preview(asSent(BOOK, [0, 1]));

        expect(report.nextActions.map((issue) => issue.path)).toContain(
            'book[0].data[2]'
        );
    });
});

describe('chapters imported before the places were kept', () => {
    it('a stored key that is not an identity does not break the import', async () => {
        const c = campaign();

        c.pages.set('p', {});
        c.entries.set('from a bundle', {
            key: 'from a bundle',
            kind: 'scenarioPages',
            localId: 'p',
            body: {},
            baseline: {},
        });

        expect(await c.import(asSent(BOOK, [0, 1]))).toEqual(['create']);
    });

    it('stay the same pages, with the key and the ids they were stored under', async () => {
        const c = campaign();

        await c.import(asSentBefore([BOOK[1], BOOK[2]]));

        const stored = structuredClone([...c.pages]);

        const keys = [...c.entries.keys()];

        expect(await c.import(asSent(BOOK, [0]))).toEqual([
            'unchanged',
            'unchanged',
        ]);
        expect([...c.pages]).toEqual(stored);
        expect([...c.entries.keys()]).toEqual(keys);

        expect(await c.import(asSent(BOOK))).toEqual([
            'create',
            'unchanged',
            'unchanged',
        ]);
        expect(c.pages.size).toBe(3);
    });

    it('a chapter that shares its name with another is not guessed: the old page is left alone', async () => {
        const c = campaign();

        await c.import(asSentBefore([APPENDICES[2]]));

        const stored = structuredClone([...c.pages]);

        expect(await c.import(asSent(APPENDICES))).toEqual([
            'create',
            'create',
            'create',
        ]);
        expect([...c.pages].slice(0, 1)).toEqual(stored);
    });

    it('a changed chapter updates its old page', async () => {
        const c = campaign();

        await c.import(asSentBefore([BOOK[2]]));

        const [[pageId]] = [...c.pages];

        const revised = [BOOK[0], BOOK[1], chapter('Dragons', 'revised')];

        expect(await c.import(asSent(revised, [0, 1]))).toEqual(['update']);
        expect(c.pages.size).toBe(1);
        expect(JSON.stringify(c.pages.get(pageId))).toContain('revised');
        expect(JSON.stringify(c.pages.get(pageId))).not.toContain('third');
    });

    it('the preview cards carry the stored key, so exclude and overwrite reach the row', async () => {
        const c = campaign();

        await c.import(asSentBefore([BOOK[2]]));

        const input = asSent(BOOK, [0, 1]);

        const { report, storedKeys } = await c.preview(input);

        const { graph } = previewPresentation(D20_COMPENDIUM, input, {
            storedKeys,
        });

        expect(graph.map((row) => row.key)).toEqual(
            report.rows.map((row) => row.canonicalKey)
        );
        expect(graph.map((row) => row.key)).toEqual([...c.entries.keys()]);

        const excluded = await c.preview({
            ...input,
            excludedKeys: [graph[0].key],
        } as typeof input);

        expect(excluded.report.rows).toEqual([]);
    });
});
