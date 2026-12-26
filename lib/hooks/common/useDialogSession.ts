'use client';

import { useCallback, useEffect, useRef } from 'react';

/** Call before a request; the check it returns is false once that opening of the dialog is over. */
export function useDialogSession(open = true) {
    const session = useRef(0);

    useEffect(() => {
        if (!open) return;

        return () => {
            session.current += 1;
        };
    }, [open]);

    return useCallback(() => {
        const sent = session.current;

        return () => session.current === sent;
    }, []);
}
