'use client';

import { type FormEvent, type ReactNode, useId } from 'react';

import { Button } from '@/components/ui/button';
import {
    ResponsiveDialog,
    type ResponsiveDialogProps,
} from '@/components/ui/responsive-dialog';

interface FormDialogProps
    extends Pick<
        ResponsiveDialogProps,
        'open' | 'onOpenChange' | 'title' | 'description' | 'size' | 'className'
    > {
    submitLabel: ReactNode;
    cancelLabel?: ReactNode;
    canSubmit?: boolean;
    pending?: boolean;
    cancelDisabled?: boolean;
    noValidate?: boolean;
    formClassName?: string;
    onSubmit: () => void | Promise<void>;
    children: ReactNode;
}

/** HUD dialog + form body + cancel/submit footer; Enter submits through the native form. */
export function FormDialog({
    submitLabel,
    cancelLabel,
    canSubmit = true,
    pending = false,
    cancelDisabled = false,
    noValidate,
    formClassName = 'space-y-3',
    onSubmit,
    children,
    onOpenChange,
    ...dialog
}: FormDialogProps) {
    const formId = useId();

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        void onSubmit();
    };

    return (
        <ResponsiveDialog
            hud
            onOpenChange={onOpenChange}
            {...dialog}
            footer={
                <>
                    {cancelLabel != null && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={cancelDisabled}
                            onClick={() => onOpenChange(false)}
                        >
                            {cancelLabel}
                        </Button>
                    )}
                    <Button
                        type="submit"
                        form={formId}
                        disabled={!canSubmit || pending}
                    >
                        {submitLabel}
                    </Button>
                </>
            }
        >
            <form
                id={formId}
                noValidate={noValidate}
                onSubmit={handleSubmit}
                className={formClassName}
            >
                {children}
            </form>
        </ResponsiveDialog>
    );
}
