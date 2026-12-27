import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';

export const renderWithConfirm = (ui: ReactElement) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, enabled: false } },
    });

    return render(
        <QueryClientProvider client={client}>
            <ConfirmProvider>{ui}</ConfirmProvider>
        </QueryClientProvider>
    );
};
