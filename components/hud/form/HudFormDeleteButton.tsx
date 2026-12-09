'use client';

import { Trash2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud/HudButton';
import { type ConfirmOptions, useConfirm } from '@/lib/hooks/common';

export function HudFormDeleteButton({
    label,
    confirm: confirmOptions,
    onDelete,
    disabled,
}: {
    label: string;
    confirm?: ConfirmOptions;
    onDelete: () => void;
    disabled?: boolean;
}) {
    const confirm = useConfirm();

    return (
        <HudIconButton
            size="md"
            tone="danger"
            aria-label={label}
            disabled={disabled}
            onClick={async () => {
                if (
                    confirmOptions &&
                    !(await confirm({ ...confirmOptions, destructive: true }))
                )
                    return;

                onDelete();
            }}
        >
            <Trash2 className="size-5" aria-hidden />
        </HudIconButton>
    );
}
