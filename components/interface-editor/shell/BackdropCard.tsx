'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Image as ImageIcon, Upload } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { useStageBackdrop } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';

function Choice({
    name,
    url,
    active,
    onPick,
}: {
    name: string;
    url: string;
    active: boolean;
    onPick(): void;
}) {
    return (
        <HudButton
            aria-pressed={active}
            onClick={onPick}
            className={cn(
                'ds-inset min-w-0 space-y-1 border border-transparent p-1 text-left',
                active && 'border-hud-accent text-hud-accent-fg'
            )}
        >
            <span className="relative block aspect-video overflow-hidden rounded-lg">
                <Image
                    src={url}
                    alt=""
                    fill
                    sizes="240px"
                    className="object-cover"
                />
            </span>
            <span className="block truncate px-1 text-sm">{name}</span>
        </HudButton>
    );
}

export function BackdropCard({
    backdrop,
}: {
    backdrop: ReturnType<typeof useStageBackdrop>;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const [open, setOpen] = useState(false);

    const { url, standardUrl, choice, maps, pick, pickFile } = backdrop;

    const close = () => setOpen(false);

    return (
        <section
            aria-label={t('background')}
            className="ie-backdrop shrink-0 overflow-hidden rounded-xl border border-hud-accent/50 bg-hud-inset"
        >
            <span className="ie-backdrop-picture relative block h-28 overflow-hidden border-b border-hud-accent/50">
                <Image
                    src={url}
                    alt=""
                    fill
                    sizes="280px"
                    className="object-cover"
                />
            </span>
            <h2 className="px-3 pt-2 text-base text-hud-ink">{t('background')}</h2>
            <Button
                variant="outline"
                size="sm"
                className="ie-backdrop-change mx-auto my-2 flex w-fit"
                title={t('changeImage')}
                onClick={() => setOpen(true)}
            >
                <ImageIcon aria-hidden />
                <span>{t('changeImage')}</span>
            </Button>
            <ResponsiveDialog
                hud
                size="lg"
                open={open}
                onOpenChange={setOpen}
                title={t('background')}
                description={t('backdropNote')}
                footer={
                    <FileButton
                        variant="outline"
                        accept="image/*"
                        inputLabel={t('backdropFile')}
                        onFile={(file) => {
                            pickFile(file);
                            close();
                        }}
                    >
                        <Upload aria-hidden />
                        {t('backdropFile')}
                    </FileButton>
                }
            >
                <div className="grid max-h-[60dvh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                    <Choice
                        name={t('backdropStandard')}
                        url={standardUrl}
                        active={choice.kind === 'standard'}
                        onPick={() => {
                            pick({ kind: 'standard' });
                            close();
                        }}
                    />
                    {maps.map((map) => (
                        <Choice
                            key={map.id}
                            name={map.name}
                            url={map.url}
                            active={
                                choice.kind === 'map' && choice.id === map.id
                            }
                            onPick={() => {
                                pick({ kind: 'map', id: map.id });
                                close();
                            }}
                        />
                    ))}
                </div>
            </ResponsiveDialog>
        </section>
    );
}
