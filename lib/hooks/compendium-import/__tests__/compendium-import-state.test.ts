import { describe, expect, it } from 'vitest';

import {
    compendiumImportReducer as reduce,
    type CompendiumImportState,
    initialCompendiumImportState as init,
} from '../compendium-import-state';

import type {
    CompendiumPreview,
    CompendiumReport,
    ImportInput,
} from '@/types/content/compendium-import';

const preview = { token: 't' } as CompendiumPreview;

const input = {} as ImportInput;

const report = { id: 'r' } as unknown as CompendiumReport;

const loaded: CompendiumImportState = {
    ...init,
    root: {},
    file: { name: 'a.json', size: 1 },
    options: { excludedKeys: ['x'] },
    preview,
    input,
    result: report,
    rights: true,
    failure: { key: 'k' },
    idempotencyKey: 'k1',
};

describe('compendiumImportReducer', () => {
    it('invalidate drops preview, input, result and rights only', () => {
        const next = reduce(loaded, { type: 'invalidate' });

        expect(next).toMatchObject({
            preview: null,
            input: null,
            result: null,
            rights: false,
        });
        expect(next.root).toBe(loaded.root);
        expect(next.options).toBe(loaded.options);
    });

    it('options invalidates only when asked', () => {
        expect(reduce(loaded, { type: 'options', options: {} }).preview).toBe(
            preview
        );
        expect(
            reduce(loaded, { type: 'options', options: {}, invalidate: true })
                .preview
        ).toBeNull();
    });

    it('fileStarted resets the source and starts reading', () => {
        const next = reduce(loaded, {
            type: 'fileStarted',
            file: { name: 'b', size: 2 },
        });

        expect(next).toMatchObject({
            reading: true,
            failure: null,
            root: null,
            options: {},
            preview: null,
            rights: false,
        });
        expect(next.file).toEqual({ name: 'b', size: 2 });
    });

    it('readFailed clears the file and keeps the failure', () => {
        const next = reduce(loaded, {
            type: 'readFailed',
            failure: { key: 'errors.readFailed' },
        });

        expect(next.file).toBeNull();
        expect(next.failure?.key).toBe('errors.readFailed');
    });

    it('previewStarted clears failure and invalidates', () => {
        expect(reduce(loaded, { type: 'previewStarted' })).toMatchObject({
            failure: null,
            preview: null,
            rights: false,
        });
    });

    it('confirmed stores the result and clears the source', () => {
        const next = reduce(loaded, { type: 'confirmed', result: report });

        expect(next).toMatchObject({
            result: report,
            preview: null,
            input: null,
            root: null,
            file: null,
            options: {},
        });
    });

    it('closed returns to idle but keeps nothing of the run', () => {
        expect(
            reduce({ ...loaded, reading: true }, { type: 'closed' })
        ).toEqual({ ...init });
    });

    it('sourceCleared and readEnded are narrow', () => {
        expect(reduce(loaded, { type: 'sourceCleared' })).toMatchObject({
            root: null,
            file: null,
            preview,
        });
        expect(
            reduce({ ...loaded, reading: true }, { type: 'readEnded' }).reading
        ).toBe(false);
    });
});
