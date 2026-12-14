// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Trash2 } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActionsMenu } from '../ActionsMenu';

afterEach(cleanup);

describe('ActionsMenu', () => {
    it('renders a single action as a visible button, not a ⋯ menu', () => {
        const onSelect = vi.fn();

        render(
            <ActionsMenu
                label="More"
                actions={[
                    {
                        label: 'Delete',
                        icon: Trash2,
                        onSelect,
                        destructive: true,
                    },
                ]}
            />
        );

        expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
        expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('keeps the ⋯ trigger for two or more actions', () => {
        render(
            <ActionsMenu
                label="More"
                actions={[
                    { label: 'Edit', icon: Trash2 },
                    { label: 'Delete', icon: Trash2 },
                ]}
            />
        );

        expect(screen.getByRole('button', { name: 'More' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    });
});
