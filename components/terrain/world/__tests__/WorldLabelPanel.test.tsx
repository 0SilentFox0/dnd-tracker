// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorldLabelPanel } from '../WorldLabelPanel';

const state = { size: 30, density: 0.7, labelKind: 'region', labelSize: 'M' } as never;

describe('WorldLabelPanel', () => {
    afterEach(cleanup);

    it('kind and size are pressed tiles reporting the choice', () => {
        const onChange = vi.fn();

        render(<WorldLabelPanel state={state} onChange={onChange} sceneSize={{ w: 100, h: 100 }} />);

        expect(screen.getByRole('button', { name: 'terrain.world.label.kind.region', pressed: true })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.label.kind.city' }));
        fireEvent.click(screen.getByRole('button', { name: 'L' }));

        expect(onChange).toHaveBeenCalledWith({ labelKind: 'city' });
        expect(onChange).toHaveBeenCalledWith({ labelSize: 'L' });
    });

    it('sample text uses the label font', () => {
        render(<WorldLabelPanel state={state} onChange={vi.fn()} sceneSize={{ w: 100, h: 100 }} />);

        const sample = screen.getByText('terrain.world.label.kind.city');

        expect(sample.style.fontFamily).toContain('Alegreya');
    });
});
