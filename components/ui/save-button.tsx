'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SaveStatus } from '@/lib/hooks/common';

export function SaveButton({
    status,
    dirty = true,
    label,
    children,
    disabled,
    ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {
    status: SaveStatus;
    dirty?: boolean;
    label?: string;
    children?: ReactNode;
}) {
    const t = useTranslations('common.actions');

    const saving = status === 'saving';

    const saved = status === 'saved';

    return (
        <Button
            data-status={status}
            aria-busy={saving || undefined}
            disabled={disabled || saving || (!dirty && !saved)}
            {...props}
        >
            {saving && <Loader2 className="animate-spin" aria-hidden />}
            {saved && <Check className="motion-pop" aria-hidden />}
            <span aria-live="polite">
                {saving
                    ? t('saving')
                    : saved
                      ? t('saved')
                      : (children ?? label ?? t('save'))}
            </span>
        </Button>
    );
}
