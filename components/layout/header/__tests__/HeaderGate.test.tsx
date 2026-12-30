// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HeaderGate } from '../HeaderGate';

let pathname = '';

vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
vi.mock('next/dynamic', () => ({
    default: () => () => <header data-testid="global-header" />,
}));

afterEach(cleanup);

describe('HeaderGate', () => {
    // the pages of CampaignGameShell draw their own top bar
    it.each(['rules', 'journal', 'character', 'world', 'help'])(
        'adds no second top bar on /%s',
        (section) => {
            pathname = `/campaigns/c1/${section}`;

            expect(render(<HeaderGate />).container.innerHTML).toBe('');
        }
    );

    it('draws the header outside the shell', () => {
        pathname = '/campaigns/c1/dm/rules';

        expect(render(<HeaderGate />).queryByTestId('global-header')).toBeTruthy();
    });
});
