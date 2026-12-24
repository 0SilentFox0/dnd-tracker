// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { IdentityGoals } from '../IdentityGoals';

const setup = () => {
    const set = vi.fn();

    render(
        <IdentityGoals
            form={{ identity: { values: { goals: [] }, set } } as never}
        />
    );

    const field = screen.getByRole('textbox');

    fireEvent.change(field, { target: { value: ' A horse ' } });

    return { set, field };
};

describe('IdentityGoals', () => {
    afterEach(cleanup);

    it('keeps a typed goal when the player goes on without adding it', () => {
        const { set, field } = setup();

        fireEvent.blur(field);

        expect(set).toHaveBeenCalledWith({
            goals: [{ text: 'A horse', kind: 'personal' }],
        });
    });

    it('Enter adds the goal and does not submit the form', () => {
        const { set, field } = setup();

        expect(fireEvent.keyDown(field, { key: 'Enter' })).toBe(false);
        expect(set).toHaveBeenCalledOnce();
    });
});
