// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeckEditorHeader } from '../DeckEditorHeader';

vi.mock('../../DeckSceneSelect', () => ({
    DeckSceneSelect: () => <span>scene-select</span>,
}));

afterEach(cleanup);

const deck = { id: 'd1', title: 'Deck', slides: [] } as never;

const setup = ({ dirty = false, startShow = vi.fn() } = {}) => {
    const editor = {
        draft: { title: 'Deck', slides: [] },
        dispatch: vi.fn(),
        dirty,
        saving: false,
        deckTooLarge: false,
        save: vi.fn(async () => true),
    } as never;

    render(
        <DeckEditorHeader
            campaignId="c1"
            deck={deck}
            editor={editor}
            actions={{ startShow, startDisabled: false }}
        />
    );

    return { editor: editor as { save: ReturnType<typeof vi.fn> }, startShow };
};

const actionsGroup = () =>
    document.querySelector('[data-header-actions]') as HTMLElement;

describe('DeckEditorHeader', () => {
    it('Save is an outline button; Start show is the only primary', () => {
        setup();

        const save = actionsGroup().querySelectorAll('button')[0];

        expect(save.getAttribute('data-variant') ?? save.className).toMatch(
            /outline/
        );
        expect(save.className).not.toContain('text-hud-accent');
    });

    it('Save gets accent text only when dirty', () => {
        setup({ dirty: true });

        expect(
            actionsGroup().querySelectorAll('button')[0].className
        ).toContain('text-hud-accent');
    });

    it('on phones Save and Start live in the overflow menu', () => {
        const { editor, startShow } = setup({ dirty: true });

        expect(actionsGroup().className).toContain('max-sm:hidden');

        const open = () =>
            fireEvent.pointerDown(
                screen.getByRole('button', { name: 'common.actions.more' }),
                { button: 0, ctrlKey: false }
            );

        open();
        fireEvent.click(
            screen.getByRole('menuitem', { name: 'common.actions.save' })
        );

        expect(editor.save).toHaveBeenCalled();

        open();
        fireEvent.click(
            screen.getByRole('menuitem', { name: 'show.startShow' })
        );

        expect(startShow).toHaveBeenCalled();
        expect(
            screen.getByRole('button', { name: 'common.actions.more' })
                .className
        ).toContain('sm:hidden');
    });
});
