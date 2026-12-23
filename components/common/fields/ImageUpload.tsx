'use client';

import { useTranslations } from 'next-intl';

import { IconUrlField } from '@/components/common/fields/IconUrlField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useImageFile } from '@/lib/hooks/common';

export interface ImageUploadProps {
    value: string;
    onChange: (value: string) => void;
    label?: string;
    fallbackText?: string;
    allowFile?: boolean;
    maxSide?: number;
    field?: { placeholder?: string; previewFallback?: string };
}

export function ImageUpload({
    value,
    onChange,
    label,
    fallbackText = '?',
    allowFile = true,
    maxSide,
    field,
}: ImageUploadProps) {
    const t = useTranslations('common');

    const file = useImageFile({ onChange, maxSide });

    return (
        <div className="space-y-2">
            <IconUrlField
                label={label ?? t('ui.imageLabel')}
                value={value}
                onChange={onChange}
                fallbackText={fallbackText}
                placeholder={field?.placeholder}
                previewFallback={field?.previewFallback}
            />
            {allowFile && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                        {t('ui.or')}
                    </span>
                    <Input {...file.input} />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={file.open}
                    >
                        {t('ui.uploadFromComputer')}
                    </Button>
                    {value.startsWith('data:') && (
                        <span className="text-xs text-muted-foreground">
                            {t('ui.fromFile')}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}
