// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeLookPanel } from '../MazeLookPanel';

import '@/lib/test/install-systems';
import { mazeMap } from '@/components/battle/modes/maze/__tests__/maze-fixtures';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useMazeTools } from '@/lib/hooks/battle/modes/maze';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

function Panel() {
    const tools = useMazeTools();

    return (
        tools && (
            <>
                <button
                    type="button"
                    onClick={() => tools.actions.setTool('light')}
                >
                    go-light
                </button>
                <MazeLookPanel tools={tools} />
            </>
        )
    );
}

function setup() {
    const scene = fakeScene({ isDM: true, map: mazeMap({}) });

    const mutate = vi.fn();

    Object.assign(scene.value.actions, {
        maze: { mutate, mutateAsync: vi.fn(), isPending: false },
    });

    const Wrapper = scene.wrapper;

    const view = render(
        <Wrapper>
            <Panel />
        </Wrapper>
    );

    return { ...view, mutate };
}

describe('MazeLookPanel', () => {
    it('свотчі без текстового підпису, але з title', () => {
        const { container } = setup();

        const swatches = [
            ...container.querySelectorAll('button[aria-pressed][title]'),
        ];

        expect(swatches.length).toBeGreaterThan(5);
        expect(swatches.every((b) => !b.textContent?.trim())).toBe(true);
    });

    it('у режимі «Усе» свотч підлоги одразу шле look', () => {
        const { getByRole, container, mutate } = setup();

        fireEvent.click(getByRole('radio', { name: 'Весь лабіринт' }));

        const swatch = container.querySelector<HTMLElement>(
            'button[aria-pressed="false"][title]'
        )!;

        fireEvent.click(swatch);

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate.mock.calls[0][0].op).toBe('look');
    });

    it('перемикач на «Стіни» і клік по свотчу шле look з wall', () => {
        const { getByRole, container, mutate } = setup();

        fireEvent.click(getByRole('radio', { name: 'Стіни' }));
        fireEvent.click(
            container.querySelector<HTMLElement>(
                'button[aria-pressed="false"][title]'
            )!
        );

        expect(mutate.mock.calls[0][0].look.wall).not.toBe('stone');
    });

    it('пресети світла лише в режимі «Світло», а текстур там немає', () => {
        const { getByRole, queryByRole, container } = setup();

        expect(queryByRole('button', { name: 'Ліхтар' })).toBeNull();

        fireEvent.click(getByRole('button', { name: 'go-light' }));

        expect(getByRole('button', { name: 'Ліхтар' })).toBeTruthy();
        expect(
            container.querySelector('button[aria-pressed][title]')
        ).toBeNull();
    });

    it('пресет світла вмикає інструмент: кнопка стає натиснутою', () => {
        const { getByRole } = setup();

        fireEvent.click(getByRole('button', { name: 'go-light' }));

        fireEvent.click(getByRole('button', { name: 'Ліхтар' }));

        expect(
            getByRole('button', { name: 'Ліхтар' }).getAttribute('aria-pressed')
        ).toBe('true');
    });
});
