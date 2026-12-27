import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';

export const renderWithConfirm = (ui: ReactElement) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, enabled: false } },
    });

    const withClient = (node: ReactElement) => (
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
    );

    const view = render(withClient(<ConfirmProvider>{ui}</ConfirmProvider>));

    return {
        ...view,
        // a plain rerender would drop the client and remount the tree
        rerender: (next: ReactElement) => view.rerender(withClient(next)),
    };
};
