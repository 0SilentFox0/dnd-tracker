// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorHeader } from '../EditorHeader';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));

afterEach(cleanup);

function setup(over: { tileDirty?: boolean; tilePending?: boolean } = {}) {
    const tileSave = vi.fn();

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
            workspace={
                {
                    tileEditor: {
                        canUndo: true,
                        canRedo: true,
                        undo: vi.fn(),
                        redo: vi.fn(),
                        isDirty: over.tileDirty ?? true,
                    },
                    paintingTiles: true,
                    paintingArt: false,
                } as never
            }
            tileSave={
                {
                    save: tileSave,
                    isPending: over.tilePending ?? false,
                    isError: false,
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

    return tileSave;
}

describe('EditorHeader', () => {
    it('labels undo and redo distinctly from cancel', () => {
        setup();

        expect(
            screen.getByRole('button', { name: 'maps.editor.tiles.undo' })
        ).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'maps.editor.tiles.redo' })
        ).toBeTruthy();
    });

    it('disables the objects save button while clean', () => {
        setup({ tileDirty: false });

        const btn = screen.getByRole('button', {
            name: 'maps.editor.tiles.save',
        });

        expect((btn as HTMLButtonElement).disabled).toBe(true);
    });

    it('marks the objects save button busy while saving', () => {
        setup({ tilePending: true });

        expect(
            document.querySelector('button[data-status="saving"]')
        ).toBeTruthy();
    });
});
