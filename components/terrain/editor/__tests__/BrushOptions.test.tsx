// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BrushOptions } from '../BrushOptions';

describe('BrushOptions density', () => {
    it('explains the density slider for stamps only', () => {
        const brush = { size: 10, softness: 0.5, density: 0.5 };

        const { rerender } = render(
            <BrushOptions brush={brush} maxSize={100} onChange={() => {}} stamp={{ style: 'color', type: '', onType: () => {} }} />
        );

        expect(screen.getByText(/densityHint/)).toBeTruthy();

        rerender(<BrushOptions brush={brush} maxSize={100} onChange={() => {}} />);

        expect(screen.queryByText(/densityHint/)).toBeNull();
    });
});
