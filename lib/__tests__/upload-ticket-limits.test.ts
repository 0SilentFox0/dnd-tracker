import { describe, expect, it } from 'vitest';

import { readSource, sources } from './helpers/source-files';
import { ticketEntries } from './helpers/upload-tickets';

const storage = {
    file: 'storage.ts',
    text: `export function bucket() {
        async function createTicket() { return api.createSignedUploadUrl('p'); }
        return { createTicket, remove };
    }`,
};

const wrapper = {
    file: 'wrapper.ts',
    text: `const slides = bucket();
    export const createSlide = (id) => slides.createTicket(id);
    export const removeSlide = slides.remove;`,
};

const entries = (text: string) =>
    ticketEntries([storage, wrapper, { file: 'route.ts', text }]).map(
        ({ file, name, limited }) => ({ file, name, limited })
    );

describe('upload ticket guard: fixtures', () => {
    it('finds an entry without the limit through a table of issuers', () => {
        expect(
            entries(`import { createSlide } from './wrapper';
            export async function POST() {
                const issue = { slide: createSlide }['slide'];
                return issue(1);
            }`)
        ).toEqual([{ file: 'route.ts', name: 'POST', limited: false }]);
    });

    it('accepts an entry that limits, wherever the call sits in it', () => {
        expect(
            entries(`export const POST = (req) => withDM(req, async (a) => {
                const blocked = await limitUploadTicket(a.userId, 'slide-upload');
                if (blocked) return blocked;
                return createSlide(1);
            });`)
        ).toEqual([{ file: 'route.ts', name: 'POST', limited: true }]);
    });

    it.each([
        ['drops the result', `await limitUploadTicket('u', 'x');`],
        [
            'only looks at the result',
            `const blocked = await limitUploadTicket('u', 'x');
            if (blocked) console.warn(blocked);`,
        ],
        [
            'returns something else',
            `const blocked = await limitUploadTicket('u', 'x');
            if (blocked) return null;`,
        ],
        [
            'limits on one branch only',
            `if (req.big) {
                const blocked = await limitUploadTicket('u', 'x');
                if (blocked) return blocked;
            }`,
        ],
        [
            'returns the result from a callback only',
            `await run(async () => {
                const blocked = await limitUploadTicket('u', 'x');
                if (blocked) return blocked;
            });`,
        ],
        [
            'issues another ticket before the limit',
            `await createSlide(2);
            const blocked = await limitUploadTicket('u', 'x');
            if (blocked) return blocked;`,
        ],
    ])('rejects an entry that %s', (_, before) => {
        expect(
            entries(`export async function POST(req) {
                ${before}
                return createSlide(1);
            }`)
        ).toEqual([{ file: 'route.ts', name: 'POST', limited: false }]);
    });

    it('ignores functions that only remove files', () => {
        expect(
            entries(`export const POST = (req) => {
                return createSlide(1);
            };
            export const DELETE = () => removeSlide(1);`)
        ).toHaveLength(1);
    });
});

describe('upload ticket guard: repo', () => {
    const files = ['app', 'lib', 'systems']
        .flatMap(sources)
        .map((file) => ({ file, text: readSource(file) }));

    const found = ticketEntries(files);

    it('every function that hands out a signed upload URL first returns the refusal of limitUploadTicket', () => {
        expect(
            found.filter((e) => !e.limited).map((e) => `${e.file}: ${e.name}`)
        ).toEqual([]);
    });

    it('still sees the known issuers', () => {
        expect(found.length).toBeGreaterThanOrEqual(8);
    });

    it('would notice any of them ignoring the refusal', () => {
        const ignoring = ticketEntries(
            files.map(({ file, text }) => ({
                file,
                text: text.replaceAll('if (blocked) return blocked;', ''),
            }))
        );

        expect(ignoring.filter((e) => e.limited)).toEqual([]);
        expect(ignoring.length).toBeGreaterThanOrEqual(found.length);
    });
});
