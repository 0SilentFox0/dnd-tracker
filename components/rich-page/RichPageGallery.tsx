'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import type { ImageUploadPort } from './types';

import { ImageZoomDialog } from '@/components/common/entity/images/ImageZoomDialog';
import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { FileDropZone } from '@/components/common/fields/FileDropZone';
import { HudButton, HudIconButton } from '@/components/hud';
import { Presence } from '@/components/ui/presence';
import { useLastDefined, useOptionalNotify } from '@/lib/hooks/common';

export function RichPageGallery({
    urls,
    max,
    image,
    bare = false,
    onChange,
}: {
    urls: string[];
    max: number;
    image?: ImageUploadPort;
    bare?: boolean;
    onChange?: (urls: string[]) => void;
}) {
    const t = useTranslations('richPage.gallery');

    const notify = useOptionalNotify();

    const urlsRef = useRef(urls);

    useEffect(() => {
        urlsRef.current = urls;
    }, [urls]);

    const [zoomed, setZoomed] = useState<number | null>(null);

    const shownZoomed = useLastDefined(zoomed);

    const editable = Boolean(onChange && image);

    if (!editable && !urls.length) return null;

    const full = urls.length >= max;

    const add = async (file: File) => {
        if (!image) return;

        try {
            const uploaded = await image.upload(file);

            onChange?.([...urlsRef.current, uploaded]);
        } catch (e) {
            notify(e instanceof Error ? e.message : t('uploadFailed'));
        }
    };

    return (
        <section className="space-y-2">
            {bare ? null : <h3 className="hud-label">{t('title')}</h3>}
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
                    {onChange && image ? (
                        <li
                            className="h-28"
                            title={full ? t('limit', { max }) : t('hint')}
                        >
                            <FileDropZone
                                compact
                                accept="image/jpeg,image/png,image/webp"
                                label={t('drop')}
                                state={{
                                    disabled: full,
                                    busy: image.uploading,
                                }}
                                onFile={(f) => void add(f)}
                            />
                        </li>
                    ) : null}
                </ul>
            ) : null}
            <Presence show={zoomed !== null && !!urls[zoomed]}>
                {(open) =>
                    shownZoomed != null &&
                    urls[shownZoomed] && (
                        <ImageZoomDialog
                            open={open}
                            shape="square"
                            src={urls[shownZoomed]}
                            name={t('alt', { index: shownZoomed + 1 })}
                            onOpenChange={() => setZoomed(null)}
                        />
                    )
                }
            </Presence>
        </section>
    );
}
