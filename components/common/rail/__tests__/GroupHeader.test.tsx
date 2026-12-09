// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GroupHeader } from '../GroupHeader';

afterEach(cleanup);

const base = { icon: <i />, title: 'Goblins', subtitle: '3', open: true };

describe('GroupHeader', () => {
    it('renders a toggle button with aria-expanded', () => {
        const onToggle = vi.fn();

        render(<GroupHeader {...base} onToggle={onToggle} />);
        fireEvent.click(screen.getByRole('button', { expanded: true }));
        expect(onToggle).toHaveBeenCalledOnce();
    });

    it('has no button without onToggle', () => {
        render(<GroupHeader {...base} />);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('renders trailing outside the toggle button', () => {
        render(
            <GroupHeader {...base} onToggle={vi.fn()} trailing={<span data-testid="t" />} />
        );
        expect(screen.getByRole('button').contains(screen.getByTestId('t'))).toBe(false);
    });

    it('attaches surface handlers to the row', () => {
        const onDrop = vi.fn();

        const { container } = render(<GroupHeader {...base} surface={{ onDrop }} />);

        fireEvent.drop(container.firstElementChild as Element);
        expect(onDrop).toHaveBeenCalled();
    });
});
