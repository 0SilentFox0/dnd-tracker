import { useContext } from 'react';

import { ConfirmContext, type ConfirmFn } from './context';

export function useConfirm(): ConfirmFn {
    const confirm = useContext(ConfirmContext);

    if (!confirm)
        throw new Error(
            'useConfirm requires ConfirmProvider (mounted in components/layout/root-document.tsx)'
        );

    return confirm;
}
