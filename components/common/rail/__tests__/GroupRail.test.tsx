// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GroupRail, type RailItem } from '../GroupRail';

afterEach(cleanup);

const ITEMS: RailItem[] = [
    { key: 'a', label: 'Goblins', count: 3 },
    {
        key: 'b',
        label: 'Undead',
        count: 5,
        children: [{ key: 'b1', label: 'Skeletons', count: 2 }],
    },
];

function setup(selected: string | null = null) {
    const onSelect = vi.fn();

    render(
        <GroupRail items={ITEMS} selected={selected} onSelect={onSelect} allLabel="All" />
    );

    return onSelect;
}

describe('GroupRail', () => {
    it('shows All with the sum of top-level counts', () => {
        setup();
        expect(screen.getByRole('treeitem', { name: /All/ }).textContent).toContain('8');
    });

    it('selects an item and All', () => {
        const onSelect = setup('a');

        fireEvent.click(screen.getByRole('treeitem', { name: /Undead/ }));
        expect(onSelect).toHaveBeenCalledWith('b');
        fireEvent.click(screen.getByRole('treeitem', { name: /All/ }));
        expect(onSelect).toHaveBeenCalledWith(null);
    });

    it('keeps children collapsed until the group is expanded', () => {
        const onSelect = setup();

        expect(screen.queryByRole('treeitem', { name: /Skeletons/ })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /Undead/ }));
        fireEvent.click(screen.getByRole('treeitem', { name: /Skeletons/ }));
        expect(onSelect).toHaveBeenCalledWith('b1');
    });

    it('collapses an expanded group again', () => {
        setup();

        const toggle = screen.getByRole('button', { name: /Undead/ });

        fireEvent.click(toggle);
        fireEvent.click(toggle);
        expect(screen.queryByRole('treeitem', { name: /Skeletons/ })).toBeNull();
    });

    it('expands the parent of a selected child', () => {
        setup('b1');
        expect(screen.getByRole('treeitem', { name: /Skeletons/ })).toBeTruthy();
    });

    it('marks the selected row', () => {
        setup('a');
        expect(
            screen.getByRole('treeitem', { name: /Goblins/ }).getAttribute('aria-selected')
        ).toBe('true');
    });

    it('does not throw for an unknown selected key', () => {
        setup('gone');
        expect(
            screen
                .getAllByRole('treeitem')
                .some(el => el.getAttribute('aria-selected') === 'true')
        ).toBe(false);
    });
});

describe('GroupRail drop', () => {
    it('forwards drops on an item with its key', () => {
        const onDrop = vi.fn();

        render(
            <GroupRail
                items={ITEMS}
                selected={null}
                onSelect={vi.fn()}
                allLabel="All"
                drop={{ accepts: () => true, onDrop }}
            />
        );
        fireEvent.drop(screen.getByRole('treeitem', { name: /Goblins/ }));
        expect(onDrop).toHaveBeenCalledWith('a', expect.anything());
    });

    it('ignores drops the predicate rejects', () => {
        const onDrop = vi.fn();

        render(
            <GroupRail
                items={ITEMS}
                selected={null}
                onSelect={vi.fn()}
                allLabel="All"
                drop={{ accepts: () => false, onDrop }}
            />
        );
        fireEvent.drop(screen.getByRole('treeitem', { name: /Goblins/ }));
        expect(onDrop).not.toHaveBeenCalled();
    });
});
