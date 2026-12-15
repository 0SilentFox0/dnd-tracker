'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';

import { IconUrlField } from '@/components/common/fields/IconUrlField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNotify } from '@/lib/hooks/common';
import { resizeImageToDataUrl } from '@/lib/utils/common/image-resize';

const MAX_SIZE_BYTES = 3 * 1024 * 1024;

const MAX_RESIZABLE_SIZE_BYTES = 15 * 1024 * 1024;

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

export interface ImageUploadProps {
    value: string;
    onChange: (value: string) => void;
    label?: string;
    fallbackText?: string;
    allowFile?: boolean;
    maxSide?: number;
    placeholder?: string;
    previewFallback?: string;
}

export function ImageUpload({
    value,
    onChange,
    label,
    fallbackText = '?',
    allowFile = true,
    maxSide,
    placeholder,
    previewFallback,
}: ImageUploadProps) {
    const t = useTranslations('common');

    const notify = useNotify();

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];

        if (!file) return;

        const limit = maxSide ? MAX_RESIZABLE_SIZE_BYTES : MAX_SIZE_BYTES;

        if (file.size > limit) {
            void notify(t('ui.imageTooLarge', { mb: limit / 1024 / 1024 }));
            e.target.value = '';

            return;
        }

        if (maxSide) {
            resizeImageToDataUrl(file, maxSide).then(
                onChange,
                () => void notify(t('ui.imageProcessFailed'))
            );
        } else {
            const reader = new FileReader();

            reader.onload = () => onChange(reader.result as string);
            reader.readAsDataURL(file);
        }

        e.target.value = '';
    };

    return (
        <div className="space-y-2">
            <IconUrlField
                label={label ?? t('ui.imageLabel')}
                value={value}
                onChange={onChange}
                fallbackText={fallbackText}
                placeholder={placeholder}
                previewFallback={previewFallback}
            />
            {allowFile && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                        {t('ui.or')}
                    </span>
                    <Input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPT}
                        className="hidden"
                        onChange={handleFileChange}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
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
