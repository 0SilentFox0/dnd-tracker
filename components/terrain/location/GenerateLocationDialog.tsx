'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, RefreshCw } from 'lucide-react';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import type { GenerateWorldDialogProps } from '@/components/terrain/world/GenerateWorldDialog';
import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import type { LocationKind } from '@/lib/utils/terrain/generate/location/params';
import { renderLocationPreview } from '@/lib/utils/terrain/generate/location/preview';
import type { TerrainStyle } from '@/types/terrain';

const KINDS: LocationKind[] = ['hamlet', 'village', 'town', 'city', 'capital'];

const STYLES: TerrainStyle[] = ['color', 'ink'];

const idle = (fn: () => void | Promise<void>) => {
    if (typeof requestIdleCallback === 'function') {
        const id = requestIdleCallback(fn);

        return () => cancelIdleCallback(id);
    }

    const id = setTimeout(fn, 0);

    return () => clearTimeout(id);
};

export function GenerateLocationDialog(props: GenerateWorldDialogProps) {
    return <GenerateLocationForm key={String(props.dialog.open)} {...props} />;
}

function GenerateLocationForm({ dialog, size, busy = false }: GenerateWorldDialogProps) {
    const t = useTranslations('terrain.location.generate');

    const tc = useTranslations('common.actions');

    const [seed, setSeed] = useState(() => dialog.initialSeed());

    const [style, setStyle] = useState<TerrainStyle>('color');

    const [kind, setKind] = useState<LocationKind>('village');

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const { open, generate } = dialog;

    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        const cancelIdle = idle(async () => {
            const preview = await generate({ seed, style, size, extra: { kind } });

            if (cancelled) return;

            const canvas = canvasRef.current;

            const ctx = canvas?.getContext('2d');

            if (!canvas || !ctx) return;

            const image = renderLocationPreview(preview.scene, preview.masks);

            canvas.width = image.width;
            canvas.height = image.height;
            ctx.putImageData(image, 0, 0);
        });

        return () => {
            cancelled = true;
            cancelIdle();
        };
    }, [open, generate, seed, style, kind, size]);

    const another = () => setSeed(dialog.initialSeed());

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange: dialog.onOpenChange,
                title: t('title'),
                description: t('description'),
            }}
            submit={{ label: t('open'), pending: busy }}
            cancel={{ label: tc('cancel') }}
            form={{ id: 'generate-location-form' }}
            onSubmit={() => dialog.onAccept({ seed, style, extra: { kind } })}
        >
            <canvas
                ref={canvasRef}
                aria-label={t('preview')}
                className="w-full rounded-lg border border-hud-line"
                style={{ aspectRatio: `${size.w} / ${size.h}` }}
            />
            <SelectField
                aria-label={t('kind')}
                value={kind}
                onValueChange={(v) => setKind(v as LocationKind)}
                options={KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))}
            />
            <div className="flex items-end gap-2">
                <LabeledInput
                    label={t('seed')}
                    type="number"
                    value={String(seed)}
                    onChange={(e) => setSeed(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                />
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t('randomSeed')}
                    title={t('randomSeed')}
                    onClick={another}
                >
                    <Dices className="size-4" aria-hidden />
                </Button>
            </div>
            <SelectField
                aria-label={t('style')}
                value={style}
                onValueChange={(v) => setStyle(v as TerrainStyle)}
                options={STYLES.map((value) => ({ value, label: t(`styles.${value}`) }))}
            />
            <Button type="button" variant="outline" onClick={another} className="gap-2">
                <RefreshCw className="size-4" aria-hidden />
                {t('another')}
            </Button>
        </FormDialog>
    );
}
