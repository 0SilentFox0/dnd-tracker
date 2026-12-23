// @vitest-environment happy-dom
import { useState } from 'react';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { stubStripLayout } from '@/components/hud/__tests__/strip-layout';
import { type HudTab, HudTabs } from '@/components/hud/form';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';

function Harness({ keepMounted }: { keepMounted?: boolean }) {
    const [v, setV] = useState<'a' | 'b'>('a');

    return (
        <HudTabs
            value={v}
            onValueChange={setV}
            keepMounted={keepMounted}
            tabs={[
                {
                    id: 'a',
                    label: 'Перший',
                    content: <input aria-label="поле А" />,
                },
                {
                    id: 'b',
                    label: 'Другий',
                    content: <input aria-label="поле Б" />,
                    invalid: true,
                },
            ]}
        />
    );
}

afterEach(cleanup);

describe('HudTabs', () => {
    it('marks invalid tabs', () => {
        render(<Harness />);

        expect(
            screen
                .getByRole('tab', { name: /Другий/ })
                .querySelector('[data-invalid-dot]')
        ).not.toBeNull();
        expect(
            screen
                .getByRole('tab', { name: /Перший/ })
                .querySelector('[data-invalid-dot]')
        ).toBeNull();
    });

    it('keeps inactive panels mounted but hidden when keepMounted', () => {
        render(<Harness keepMounted />);

        const hidden = screen.getByLabelText('поле Б', {
            selector: 'input',
        }) as HTMLInputElement;

        expect(
            hidden.closest('[data-tab-id]')?.getAttribute('data-tab-id')
        ).toBe('b');
        expect(hidden.closest('[data-tab-id]')?.className).toContain(
            'data-[state=inactive]:hidden'
        );
    });

    it('sheet variant: outlined strip, raised active cell and a sliding indicator', () => {
        render(
            <HudTabs
                value="a"
                onValueChange={() => undefined}
                styles={{ variant: 'sheet' }}
                tabs={[
                    {
                        id: 'a',
                        label: 'Перший',
                        icon: <i data-testid="icon-a" />,
                        content: null,
                    },
                    { id: 'b', label: 'Другий', content: null },
                ]}
            />
        );

        const inactive = screen.getByRole('tab', { name: 'Другий' });

        const active = screen.getByRole('tab', { name: 'Перший' });

        expect(inactive.className).toContain('text-hud-text');
        expect(inactive.className).not.toMatch(/(^|\s)text-hud-muted/);
        expect(active.className).toContain('data-[state=active]:font-bold');
        expect(active.className).toContain(
            'data-[state=active]:bg-hud-panel-2!'
        );
        expect(screen.getByRole('tablist').className).toContain(
            'border-hud-line'
        );
        expect(active.getAttribute('data-tab')).toBe('a');
        expect(active.querySelector('[data-testid="icon-a"]')).not.toBeNull();
        expect(screen.getByTestId('tab-indicator').parentElement).toBe(active);
    });

    it('sheet variant: tablist semantics with a roving tabindex', () => {
        render(
            <HudTabs
                value="b"
                onValueChange={() => undefined}
                styles={{ variant: 'sheet' }}
                tabs={[
                    { id: 'a', label: 'Перший', content: null },
                    { id: 'b', label: 'Другий', content: 'панель Б' },
                ]}
            />
        );

        expect(screen.getByRole('tablist')).toBeTruthy();
        expect(screen.getByRole('tab', { name: 'Другий' })).toHaveAttribute(
            'aria-selected',
            'true'
        );
        expect(screen.getByRole('tab', { name: 'Перший' })).toHaveAttribute(
            'aria-selected',
            'false'
        );
        expect(screen.getByRole('tab', { name: 'Перший' }).tabIndex).toBe(-1);
        expect(screen.getByRole('tabpanel')).toHaveTextContent('панель Б');
    });

    it('sheet variant: the entering panel carries the direction of the move', () => {
        const Sheet = () => {
            const [v, setV] = useState<'a' | 'b'>('a');

            return (
                <HudTabs
                    value={v}
                    onValueChange={setV}
                    styles={{ variant: 'sheet' }}
                    tabs={[
                        { id: 'a', label: 'Перший', content: 'А' },
                        { id: 'b', label: 'Другий', content: 'Б' },
                    ]}
                />
            );
        };

        render(<Sheet />);
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Другий' }));

        expect(screen.getByRole('tabpanel')).toHaveAttribute('data-dir', '1');
        expect(screen.getByRole('tabpanel').className).toContain(
            'motion-panel'
        );
    });

    it('keyboard: arrows, Home and End move focus and selection; aria wiring', async () => {
        const Three = () => {
            const [v, setV] = useState<'a' | 'b' | 'c'>('a');

            return (
                <HudTabs
                    value={v}
                    onValueChange={setV}
                    tabs={[
                        { id: 'a', label: 'Перший', content: 'А' },
                        { id: 'b', label: 'Другий', content: 'Б' },
                        { id: 'c', label: 'Третій', content: 'В' },
                    ]}
                />
            );
        };

        render(<Three />);

        const tab = (n: string) => screen.getByRole('tab', { name: n });

        tab('Перший').focus();
        fireEvent.keyDown(document.activeElement as Element, {
            key: 'ArrowRight',
        });
        await waitFor(() => expect(tab('Другий')).toHaveFocus());
        expect(tab('Другий')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
        await waitFor(() => expect(tab('Третій')).toHaveFocus());
        expect(tab('Третій')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(document.activeElement as Element, { key: 'Home' });
        await waitFor(() => expect(tab('Перший')).toHaveFocus());
        expect(tab('Перший')).toHaveAttribute('aria-selected', 'true');

        const panel = screen.getByRole('tabpanel');

        expect(tab('Перший').getAttribute('aria-controls')).toBe(panel.id);
        expect(panel.getAttribute('aria-labelledby')).toBe(tab('Перший').id);
    });

    it('unmounts inactive panels by default and switches on click', () => {
        render(<Harness />);

        expect(screen.queryByLabelText('поле Б')).toBeNull();
        fireEvent.mouseDown(screen.getByRole('tab', { name: /Другий/ }));
        expect(screen.getByLabelText('поле Б')).toBeTruthy();
    });
});

describe('HudTabs sheet strip', () => {
    const Sheet = () => {
        const [v, setV] = useState<'a' | 'b'>('b');

        return (
            <HudTabs
                value={v}
                onValueChange={setV}
                styles={{ variant: 'sheet' }}
                tabs={[
                    { id: 'a', label: 'Перший', content: 'А' },
                    { id: 'b', label: 'Другий', content: 'Б' },
                ]}
            />
        );
    };

    afterEach(() => vi.restoreAllMocks());

    it('opening leaves the page where it is, a later switch shows the strip', () => {
        const page = vi
            .spyOn(Element.prototype, 'scrollIntoView')
            .mockReturnValue(undefined);

        render(<Sheet />);

        expect(page).not.toHaveBeenCalled();

        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Перший' }));

        expect(page).toHaveBeenCalledTimes(1);
    });

    it('opening on a far tab scrolls the strip to it', () => {
        stubStripLayout((el) => el.dataset.tab === 'b');

        const strip = vi
            .spyOn(Element.prototype, 'scrollTo')
            .mockReturnValue(undefined);

        render(<Sheet />);

        expect(strip).toHaveBeenCalledExactlyOnceWith({
            left: 324,
            behavior: 'smooth',
        });
        expect(strip.mock.contexts[0]).toBe(screen.getByRole('tablist'));
    });
});

function Rail({ tabs }: { tabs: HudTab<'a' | 'b' | 'c'>[] }) {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a');

    return (
        <HudTabs
            value={v}
            onValueChange={setV}
            styles={{ variant: 'rail' }}
            tabs={tabs}
        />
    );
}

const railTabs: HudTab<'a' | 'b' | 'c'>[] = [
    { id: 'a', label: 'One', content: 'A', group: 'First', badge: 3 },
    { id: 'b', label: 'Two', content: 'B', group: 'First' },
    { id: 'c', label: 'Three', content: 'C', group: 'Second' },
];

describe('HudTabs rail', () => {
    beforeEach(() => mockMatchMedia(false));

    it('is a vertical tablist with arrow navigation on wide viewports', async () => {
        render(<Rail tabs={railTabs} />);

        expect(screen.getByRole('tablist')).toHaveAttribute(
            'aria-orientation',
            'vertical'
        );

        screen.getByRole('tab', { name: /One/ }).focus();
        fireEvent.keyDown(document.activeElement as Element, {
            key: 'ArrowDown',
        });
        await waitFor(() =>
            expect(screen.getByRole('tab', { name: 'Two' })).toHaveFocus()
        );
    });

    it('renders the badge inside the trigger', () => {
        render(<Rail tabs={railTabs} />);

        expect(screen.getByRole('tab', { name: /One/ }).textContent).toContain(
            '3'
        );
    });

    it('renders a presentation heading when the group changes', () => {
        const { container } = render(<Rail tabs={railTabs} />);

        const headings = Array.from(
            container.querySelectorAll('[role="presentation"]')
        ).map((el) => el.textContent);

        expect(headings).toEqual(['First', 'Second']);
    });

    it('does not render a trigger for hidden tabs but keeps the panel mounted', () => {
        render(
            <HudTabs
                value="a"
                keepMounted
                onValueChange={() => undefined}
                tabs={[
                    { id: 'a', label: 'One', content: 'A' },
                    { id: 'b', label: 'Two', content: 'B', hidden: true },
                ]}
            />
        );

        expect(screen.queryByRole('tab', { name: 'Two' })).toBeNull();
        expect(document.querySelector('[data-tab-id="b"]')?.textContent).toBe(
            'B'
        );
    });

    it('panel variant: lit active tab', () => {
        const tabs = [
            { id: 'a', label: 'Перший', content: <p>тіло А</p> },
            { id: 'b', label: 'Другий', content: <p>тіло Б</p> },
        ];

        render(
            <HudTabs
                tabs={tabs}
                value="a"
                onValueChange={vi.fn()}
                styles={{ variant: 'panel' }}
            />
        );

        expect(
            screen.getByRole('tab', { name: 'Перший' }).className
        ).toContain('hud-frame-lit');
        expect(screen.getByText('тіло А')).toBeTruthy();
    });

    it('line tabs render an icon with a hint, and fill scrolls the panel', () => {
        const { container } = render(
            <HudTabs
                tabs={[
                    {
                        id: 'a',
                        label: <span className="sr-only">Content</span>,
                        icon: <svg data-testid="icon" />,
                        hint: 'Content',
                        content: <p>body</p>,
                    },
                ]}
                value="a"
                onValueChange={vi.fn()}
                styles={{ variant: 'line', fill: true }}
            />
        );

        const tab = screen.getByRole('tab', { name: 'Content' });

        expect(tab.title).toBe('Content');
        expect(tab.contains(screen.getByTestId('icon'))).toBe(true);
        expect(
            container.querySelector('[data-slot="hud-tabs-panels"]')?.className
        ).toContain('overflow-y-auto');
    });
});
