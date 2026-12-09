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
        hint?: ReactNode;
    };
    cancel?: { label: ReactNode; disabled?: boolean };
    form?: { id?: string; className?: string; noValidate?: boolean };
    slots?: { beforeForm?: ReactNode; footer?: ReactNode };
    onSubmit: () => void | Promise<void>;
    children: ReactNode;
}

/** HUD dialog + form body + cancel/submit footer; Enter submits through the native form. */
export function FormDialog({
    dialog,
    submit,
    cancel,
    form,
    slots,
    onSubmit,
    children,
}: FormDialogProps) {
    const generatedId = useId();

    const hintId = `${generatedId}-hint`;

    const formId = form?.id ?? generatedId;

    const { canSubmit = true, pending = false } = submit;

    const showHint = !canSubmit && !pending && submit.hint != null;

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        // React bubbles portal events through the component tree into an enclosing form
        e.stopPropagation();

        void onSubmit();
    };

    return (
        <ResponsiveDialog
            hud
            {...dialog}
            footer={
                <>
                    {slots?.footer}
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
                    {showHint && (
                        <p
                            id={hintId}
                            className="mr-auto text-sm text-hud-muted"
                        >
                            {submit.hint}
                        </p>
                    )}
                    <Button
                        type="submit"
                        form={formId}
                        aria-describedby={showHint ? hintId : undefined}
                        disabled={!canSubmit || pending}
                    >
                        {submit.label}
                    </Button>
                </>
            }
        >
            {slots?.beforeForm}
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
