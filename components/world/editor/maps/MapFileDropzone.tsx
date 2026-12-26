'use client';

import { type DragEvent, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ImagePlus } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WORLD_MAP_MAX_EDGE_PX } from '@/lib/constants/campaign/world';
import { cn } from '@/lib/utils';

const ACCEPT = 'image/jpeg,image/png,image/webp';

const isImage = (f: File) => ACCEPT.split(',').includes(f.type);

export function MapFileDropzone({
    file,
    onFile,
}: {
    file: File | null;
    onFile(f: File | null): void;
}) {
    const t = useTranslations('world.dropzone');

    const [over, setOver] = useState(false);

    const [rejected, setRejected] = useState(false);

    const [preview, setPreview] = useState<string | null>(null);

    const urlRef = useRef<string | null>(null);

    useEffect(
        () => () =>
            void (urlRef.current && URL.revokeObjectURL(urlRef.current)),
        []
    );

    const accept = (f: File | undefined) => {
        if (!f) return;

        setRejected(!isImage(f));

        if (!isImage(f)) return;

        if (urlRef.current) URL.revokeObjectURL(urlRef.current);

        urlRef.current =
            typeof URL.createObjectURL === 'function'
                ? URL.createObjectURL(f)
                : null;
        setPreview(urlRef.current);
        onFile(f);
    };

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        accept(e.dataTransfer.files[0]);
    };

    return (
        <div className="space-y-1">
            <Label
                variant="plain"
                onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}
                className={cn(
                    'flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed p-3 text-center text-base text-hud-muted transition-colors hover:border-hud-muted',
                    over
                        ? 'border-hud-accent bg-hud-panel-2'
                        : 'border-hud-line bg-hud-field'
                )}
            >
                <Input
                    type="file"
                    accept={ACCEPT}
                    aria-label={t('ariaLabel')}
                    className="sr-only"
                    onChange={(e) => accept(e.target.files?.[0])}
                />
                {file && preview ? (
                    <Image
                        src={preview}
                        alt=""
                        width={0}
                        height={0}
                        sizes="100vw"
                        unoptimized
                        className="h-auto max-h-40 w-auto rounded-sm object-contain"
                    />
                ) : (
                    <ImagePlus className="size-7 text-hud-muted" aria-hidden />
                )}
                <span className="text-hud-ink">
                    {file ? file.name : t('prompt')}
                </span>
                <span className="text-sm">
                    {t('formats', { px: WORLD_MAP_MAX_EDGE_PX })}
                </span>
            </Label>
            {rejected ? (
                <p className="text-sm text-destructive">{t('rejected')}</p>
            ) : null}
        </div>
    );
}
