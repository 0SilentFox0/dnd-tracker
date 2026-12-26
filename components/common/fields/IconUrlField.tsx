'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isHttpUrl } from '@/lib/utils/common/image-url';

export interface IconUrlFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    fallbackText: string;
    id?: string;
    placeholder?: string;
    previewFallback?: string;
}

export function IconUrlField({
    label,
    value,
    onChange,
    fallbackText,
    id,
    placeholder = 'https://example.com/icon.png',
    previewFallback,
}: IconUrlFieldProps) {
    const t = useTranslations('common.iconUrl');

    const autoId = useId();

    const inputId = id ?? autoId;

    const url = value.trim();

    const fromFile = url.startsWith('data:');

    const invalid = url !== '' && !fromFile && !isHttpUrl(url);

    return (
        <div className="space-y-2">
            <Label htmlFor={inputId}>{label}</Label>
            <div className="flex items-center gap-3">
                <EntityIcon
                    src={invalid ? null : url || previewFallback || null}
                    name={fallbackText}
                    size={64}
                    className="ds-inset hud-sc size-16 border border-hud-line text-xl text-hud-muted"
                />
                <Input
                    id={inputId}
                    type="url"
                    value={fromFile ? '' : value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    aria-invalid={invalid || undefined}
                    className="flex-1"
                />
            </div>
            {invalid && (
                <p className="text-sm text-hud-crimson-fg">{t('invalid')}</p>
            )}
        </div>
    );
}
