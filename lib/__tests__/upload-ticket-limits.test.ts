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
                return blocked ?? createSlide(1);
            });`)
        ).toEqual([{ file: 'route.ts', name: 'POST', limited: true }]);
    });

    it('ignores functions that only remove files', () => {
        expect(
            entries(`export const POST = (req) => {
                limitUploadTicket('u', 'x'); return createSlide(1);
            };
            export const DELETE = () => removeSlide(1);`)
        ).toHaveLength(1);
    });
});

describe('upload ticket guard: repo', () => {
    const found = ticketEntries(
        ['app', 'lib', 'systems']
            .flatMap(sources)
            .map((file) => ({ file, text: readSource(file) }))
    );

    it('every function that hands out a signed upload URL calls limitUploadTicket', () => {
        expect(
            found.filter((e) => !e.limited).map((e) => `${e.file}: ${e.name}`)
        ).toEqual([]);
    });

    it('still sees the known issuers', () => {
        expect(found.length).toBeGreaterThanOrEqual(8);
    });
});
