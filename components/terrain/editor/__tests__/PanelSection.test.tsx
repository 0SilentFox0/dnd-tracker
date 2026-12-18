// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PanelSection } from '../PanelSection';

describe('PanelSection', () => {
    it('toggles aria-expanded on click', () => {
        render(
            <PanelSection title="Materials" defaultOpen>
                <p>body</p>
            </PanelSection>
        );

        const head = screen.getByRole('button', { name: 'Materials' });

        expect(head).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(head);
        expect(head).toHaveAttribute('aria-expanded', 'false');
    });
});
