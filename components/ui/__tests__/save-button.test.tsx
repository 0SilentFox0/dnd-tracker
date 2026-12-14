// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SaveButton } from '../save-button';

afterEach(cleanup);

const button = () => screen.getByRole('button');

describe('SaveButton', () => {
    it('is disabled while nothing changed', () => {
        render(<SaveButton status="idle" dirty={false} />);

        expect((button() as HTMLButtonElement).disabled).toBe(true);
    });

    it('is enabled and labelled when dirty', () => {
        render(<SaveButton status="idle" label="Go" />);

        expect((button() as HTMLButtonElement).disabled).toBe(false);
        expect(button().textContent).toBe('Go');
    });

    it('shows busy state while saving', () => {
        render(<SaveButton status="saving" />);

        expect((button() as HTMLButtonElement).disabled).toBe(true);
        expect(button().getAttribute('aria-busy')).toBe('true');
        expect(button().textContent).toContain('actions.saving');
    });

    it('shows the saved label with a check even though no longer dirty', () => {
        render(<SaveButton status="saved" dirty={false} />);

        expect(button().textContent).toContain('actions.saved');
        expect(button().querySelector('.motion-pop')).not.toBeNull();
    });
});
