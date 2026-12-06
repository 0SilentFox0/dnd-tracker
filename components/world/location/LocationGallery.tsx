'use client';

import { type DragEvent, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Upload, X } from 'lucide-react';

import { ImageZoomDialog } from '@/components/common/entity/ImageZoomDialog';
import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { HudButton, HudIconButton } from '@/components/hud';
import { HiddenFileInput } from '@/components/ui/file-button';
import { LOCATION_GALLERY_MAX } from '@/lib/constants/world';
import { useOptionalNotify } from '@/lib/hooks/common';
import { useLocationImageUpload } from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

function AddTile({
    label,
    disabled,
    busy,
    onFile,
}: {
    label: string;
    disabled: boolean;
    busy: boolean;
    onFile: (f: File) => void;
}) {
    const input = useRef<HTMLInputElement>(null);

    const [over, setOver] = useState(false);

    const locked = disabled || busy;

    const hover = (e: DragEvent) => {
        e.preventDefault();

        if (!locked) setOver(true);
    };

    return (
        <div
            data-over={over || undefined}
            className={cn(
                'ds-inset flex h-full border-2 border-dashed border-hud-accent/40 transition-colors hover:border-hud-accent data-[over]:border-hud-accent',
                locked && 'opacity-60'
            )}
            onDragEnter={hover}
            onDragOver={hover}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
                e.preventDefault();
                setOver(false);

                const dropped = e.dataTransfer.files[0];

                if (!locked && dropped) onFile(dropped);
            }}
        >
            <HiddenFileInput
                ref={input}
                accept="image/jpeg,image/png,image/webp"
                inputLabel={label}
                disabled={locked}
                onFile={onFile}
            />
            <HudButton
                disabled={locked}
                className="flex w-full flex-1 flex-col items-center justify-center gap-2 rounded-xl p-2 text-center disabled:cursor-not-allowed"
                onClick={() => input.current?.click()}
            >
                {busy ? (
                    <Loader2
                        className="size-8 animate-spin text-hud-accent-fg"
                        aria-hidden
                    />
                ) : (
                    <Upload className="size-8 text-hud-accent-fg" aria-hidden />
                )}
                <span className="text-sm text-hud-ink">{label}</span>
            </HudButton>
        </div>
    );
}

export function LocationGallery({
    campaignId,
    urls,
    onChange,
}: {
    campaignId: string;
    urls: string[];
    onChange?: (urls: string[]) => void;
}) {
    const t = useTranslations('worldLocation.gallery');

    const notify = useOptionalNotify();

    const { upload, uploading } = useLocationImageUpload(campaignId);

    const urlsRef = useRef(urls);

    useEffect(() => {
        urlsRef.current = urls;
    }, [urls]);

    const [zoomed, setZoomed] = useState<number | null>(null);

    if (!onChange && !urls.length) return null;

    const full = urls.length >= LOCATION_GALLERY_MAX;

    const add = async (file: File) => {
        try {
            const uploaded = await upload(file, 'inline');

            onChange?.([...urlsRef.current, uploaded]);
        } catch (e) {
            notify(e instanceof Error ? e.message : t('uploadFailed'));
        }
    };

    return (
        <section className="space-y-2">
            <h3 className="hud-label">{t('title')}</h3>
            {urls.length || onChange ? (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {urls.map((url, i) => (
                        <li key={url} className="relative">
                            <HudButton
                                className="block w-full overflow-hidden rounded-lg"
                                aria-label={t('zoom')}
                                onClick={() => setZoomed(i)}
                            >
                                <OptimizedImage
                                    src={url}
                                    alt={t('alt', { index: i + 1 })}
                                    width={400}
                                    height={300}
                                    className="h-28 w-full object-cover"
                                />
                            </HudButton>
                            {onChange ? (
                                <HudIconButton
                                    aria-label={t('remove')}
                                    className="absolute top-1 right-1"
                                    onClick={() =>
                                        onChange(urls.filter((_, j) => j !== i))
                                    }
                                >
                                    <X aria-hidden />
                                </HudIconButton>
                            ) : null}
                        </li>
                    ))}
                    {onChange ? (
                        <li className="h-28" title={full ? t('limit', { max: LOCATION_GALLERY_MAX }) : t('hint')}>
                            <AddTile
                                label={t('drop')}
                                disabled={full}
                                busy={uploading}
                                onFile={(f) => void add(f)}
                            />
                        </li>
                    ) : null}
                </ul>
            ) : null}
            {zoomed !== null && urls[zoomed] ? (
                <ImageZoomDialog
                    open
                    shape="square"
                    src={urls[zoomed]}
                    name={t('alt', { index: zoomed + 1 })}
                    onOpenChange={() => setZoomed(null)}
                />
            ) : null}
        </section>
    );
}
