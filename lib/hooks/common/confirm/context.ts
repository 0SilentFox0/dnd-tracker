import { createContext, type ReactNode } from 'react';

export interface ConfirmOptions {
    title: ReactNode;
    description?: ReactNode;
    confirmLabel?: string;
    /** `null` hides the cancel button (notice-style dialog). */
    cancelLabel?: string | null;
    /** Only the cancel button: closing the dialog any other way does not call it. */
    onCancel?: () => void;
    destructive?: boolean;
    onConfirm?: () => Promise<unknown>;
    /** a second way to say yes, without `onConfirm` */
    alternativeLabel?: string;
    /** Aborting closes the dialog as cancelled (e.g. the owner unmounted). */
    signal?: AbortSignal;
}

export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

export const ConfirmContext = createContext<ConfirmFn | null>(null);
