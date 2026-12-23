'use client';

import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function ColorSwatch({
    color,
    onChange,
    label,
    preview,
    className,
}: {
    color: string;
    onChange: (color: string) => void;
    label: string;
    /** Painted instead of `color`, e.g. a theme variable. */
    preview?: string;
    className?: string;
}) {
    const t = useTranslations('common.color');

    return (
        <Label
            variant="plain"
            title={t('pick')}
            className={cn(
                'relative size-9 shrink-0 cursor-pointer rounded-lg border border-input focus-within:ring-2 focus-within:ring-ring',
                className
            )}
            style={{ background: preview ?? color }}
        >
            <Input
                type="color"
                aria-label={label}
                value={color}
                onChange={(e) => onChange(e.target.value)}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
        </Label>
    );
}
