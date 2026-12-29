// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HudShellHeader } from '@/components/hud/shell/HudShellHeader';

afterEach(cleanup);

describe('HudShellHeader', () => {
    it('shows the home link on a phone and the breadcrumb from sm up', () => {
        render(
            <HudShellHeader
                home={<span>home</span>}
                breadcrumb={<nav>crumbs</nav>}
                actions={<span>acts</span>}
            />
        );

        expect(screen.getByText('home').parentElement?.className).toContain(
            'sm:hidden'
        );
        expect(screen.getByText('crumbs').parentElement?.className).toMatch(
            /(^| )hidden .*sm:flex/
        );
        expect(screen.getByText('acts')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
