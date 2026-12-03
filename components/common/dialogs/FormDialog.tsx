'use client';

import { type FormEvent, type ReactNode, useId } from 'react';

import { Button } from '@/components/ui/button';
import {
    ResponsiveDialog,
    type ResponsiveDialogProps,
} from '@/components/ui/responsive-dialog';

interface FormDialogProps {
    dialog: Pick<
        ResponsiveDialogProps,
        'open' | 'onOpenChange' | 'title' | 'description' | 'size' | 'className'
    >;
    submit: {
        label: ReactNode;
        canSubmit?: boolean;
        pending?: boolean;
    };
    cancel?: { label: ReactNode; disabled?: boolean };
    form?: { id?: string; className?: string; noValidate?: boolean };
    footerExtra?: ReactNode;
    beforeForm?: ReactNode;
    onSubmit: () => void | Promise<void>;
    children: ReactNode;
}

/** HUD dialog + form body + cancel/submit footer; Enter submits through the native form. */
export function FormDialog({
    dialog,
    submit,
    cancel,
    form,
    footerExtra,
    beforeForm,
    onSubmit,
    children,
}: FormDialogProps) {
    const generatedId = useId();

    const formId = form?.id ?? generatedId;

    const { canSubmit = true, pending = false } = submit;

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        void onSubmit();
    };

    return (
        <ResponsiveDialog
            hud
            {...dialog}
            footer={
                <>
                    {footerExtra}
                    {cancel != null && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={cancel.disabled}
                            onClick={() => dialog.onOpenChange(false)}
                        >
                            {cancel.label}
                        </Button>
                    )}
                    <Button
                        type="submit"
                        form={formId}
                        disabled={!canSubmit || pending}
                    >
                        {submit.label}
                    </Button>
                </>
            }
        >
            {beforeForm}
            <form
                id={formId}
                noValidate={form?.noValidate}
                onSubmit={handleSubmit}
                className={form?.className ?? 'space-y-3'}
            >
                {children}
            </form>
        </ResponsiveDialog>
    );
}
