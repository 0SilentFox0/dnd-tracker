// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CallMenu } from '../room/CallMenu';

// what a browser lists for a device whose permission was refused
vi.mock('@livekit/components-react', () => ({
    useMediaDeviceSelect: ({ kind }: { kind: string }) => ({
        devices: [{ deviceId: '', label: '', kind }],
        activeDeviceId: 'default',
        setActiveMediaDevice: vi.fn(),
    }),
}));

vi.mock('../CallModePicker', () => ({ CallModePicker: () => null }));

afterEach(cleanup);

describe('CallMenu', () => {
    it('opens when the browser hides the device ids', () => {
        render(<CallMenu variant="page" />);

        fireEvent.click(screen.getByRole('button'));

        expect(screen.getAllByRole('combobox')).toHaveLength(3);
    });
});
