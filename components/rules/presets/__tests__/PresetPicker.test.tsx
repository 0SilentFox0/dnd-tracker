// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PresetPicker } from '../PresetPicker';

import '@/components/systems/registry';

afterEach(cleanup);

describe('PresetPicker', () => {
    it('offers the presets of the system with the standard one picked', async () => {
        render(
            <PresetPicker system="wfrp" value={undefined} onChange={vi.fn()} />
        );

        await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(2));

        expect(screen.getAllByRole('radio')[0]).toBeChecked();
    });

    it('drops a preset the next system does not offer', async () => {
        const onChange = vi.fn();

        render(
            <PresetPicker
                system="wfrp"
                value="threeActions"
                onChange={onChange}
            />
        );

        await waitFor(() => expect(onChange).toHaveBeenCalledWith(undefined));
    });
});
