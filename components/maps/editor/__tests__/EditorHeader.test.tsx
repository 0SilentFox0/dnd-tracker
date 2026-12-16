// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorHeader } from '../EditorHeader';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));

afterEach(cleanup);

function setup() {
    render(
        <EditorHeader
            campaignId="c1"
            draft={
                {
                    name: { value: 'Cave', set: vi.fn() },
                    canSave: false,
                    save: vi.fn(),
                    editor: {
                        state: { map: { cols: 10, rows: 8 } },
                        actions: { setSize: vi.fn() },
                    },
                } as never
            }
            art={
                {
                    editor: { active: false, isDirty: false },
                    save: { isSaving: false, phase: 'idle', save: vi.fn() },
                } as never
            }
        />
    );
}

describe('EditorHeader', () => {
    it('labels the main save button as saving the map', () => {
        setup();

        expect(
            screen.getByRole('button', { name: 'maps.editor.saveMap' })
        ).toBeTruthy();
    });

    it('has no tile save, undo or redo buttons', () => {
        setup();

        for (const key of ['tiles.save', 'tiles.undo', 'tiles.redo'])
            expect(
                screen.queryByRole('button', { name: `maps.editor.${key}` })
            ).toBeNull();
    });
});
