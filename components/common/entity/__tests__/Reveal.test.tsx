// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Reveal } from '../Reveal';

afterEach(cleanup);

describe('Reveal', () => {
    it('renders nothing while closed', () => {
        render(<Reveal open={false}>body</Reveal>);
        expect(screen.queryByText('body')).toBeNull();
    });

    it('renders children when open', () => {
        render(<Reveal open>body</Reveal>);
        expect(screen.getByText('body')).toBeTruthy();
    });

    it('mounts on open and unmounts after closing', async () => {
        const { rerender } = render(<Reveal open={false}>body</Reveal>);

        rerender(<Reveal open>body</Reveal>);
        expect(screen.getByText('body')).toBeTruthy();
        rerender(<Reveal open={false}>body</Reveal>);
        await waitFor(() => expect(screen.queryByText('body')).toBeNull());
    });
});
