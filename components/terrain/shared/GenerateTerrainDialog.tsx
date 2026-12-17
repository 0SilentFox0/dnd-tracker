'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, RefreshCw } from 'lucide-react';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { whenIdle } from '@/lib/utils/common/idle';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainGenerator, TerrainScene, TerrainStyle } from '@/types/terrain';

const STYLES: TerrainStyle[] = ['color', 'ink'];

export interface GenerateTerrainDialogProps {
    dialog: {
        open: boolean;
        onOpenChange(open: boolean): void;
        onAccept(req: {
            seed: number;
            style: TerrainStyle;
            extra?: Record<string, unknown>;
        }): Promise<void> | void;
        generate: TerrainGenerator;
        initialSeed(): number;
    };
    size: { w: number; h: number };
    busy?: boolean;
}

export interface GenerateTerrainParams<P> {
    initial: P;
    extra(value: P): Record<string, unknown>;
    field(value: P, set: (next: P) => void, t: (key: string) => string): ReactNode;
}

interface SharedProps<P> extends GenerateTerrainDialogProps {
    ns: 'terrain.world.generate' | 'terrain.location.generate';
    formId: string;
    previewEdge: number;
    renderPreview(scene: TerrainScene, masks: MaskSet): ImageData;
    params?: GenerateTerrainParams<P>;
}

export function GenerateTerrainDialog<P = undefined>(props: SharedProps<P>) {
    return <GenerateTerrainForm key={String(props.dialog.open)} {...props} />;
}

function GenerateTerrainForm<P>({
    dialog,
    size,
    busy = false,
    ns,
    formId,
    previewEdge,
    renderPreview,
    params,
}: SharedProps<P>) {
    const t = useTranslations(ns);

    const tc = useTranslations('common.actions');

    const [seed, setSeed] = useState(() => dialog.initialSeed());

    const [style, setStyle] = useState<TerrainStyle>('color');

    const [param, setParam] = useState<P>(params?.initial as P);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const { open, generate } = dialog;

    const extra = params?.extra(param);

    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        const cancelIdle = whenIdle(async () => {
            const k = Math.min(1, previewEdge / Math.max(size.w, size.h));

            const preview = await generate({
                seed,
                style,
                size: { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) },
                ...(params && { extra: params.extra(param) }),
            });

            if (cancelled) return;

            const canvas = canvasRef.current;

            const ctx = canvas?.getContext('2d');

            if (!canvas || !ctx) return;

            const image = renderPreview(preview.scene, preview.masks);

            canvas.width = image.width;
            canvas.height = image.height;
            ctx.putImageData(image, 0, 0);
        });

        return () => {
            cancelled = true;
            cancelIdle();
        };
    }, [open, generate, seed, style, params, param, renderPreview, size.w, size.h, previewEdge]);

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
            form={{ id: formId }}
            onSubmit={() => dialog.onAccept({ seed, style, ...(extra && { extra }) })}
        >
            <canvas
                ref={canvasRef}
                aria-label={t('preview')}
                className="w-full rounded-lg border border-hud-line"
                style={{ aspectRatio: `${size.w} / ${size.h}` }}
            />
            {params?.field(param, setParam, (key) => t(key as never))}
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
