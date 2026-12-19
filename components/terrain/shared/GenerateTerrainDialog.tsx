'use client';

import { type ComponentType, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, RefreshCw } from 'lucide-react';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { renderTerrainPreview } from '@/lib/utils/canvas/terrain/preview';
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
    Field: ComponentType<{ value: P; onChange(next: P): void }>;
}

interface SharedProps<P> extends GenerateTerrainDialogProps {
    ns: 'terrain.world.generate' | 'terrain.location.generate';
    formId: string;
    preview: {
        edge: number;
        fallback(scene: TerrainScene, masks: MaskSet): ImageData;
    };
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
    preview,
    params,
}: SharedProps<P>) {
    const t = useTranslations(ns);

    const tc = useTranslations('common.actions');

    const ts = useTranslations('common.states');

    const north = useTranslations('terrain.location')('compassNorth');

    const [seed, setSeed] = useState(() => dialog.initialSeed());

    const [style, setStyle] = useState<TerrainStyle>('color');

    const [param, setParam] = useState<P>(params?.initial as P);

    const [rendering, setRendering] = useState(true);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const { open, generate } = dialog;

    const extra = params?.extra(param);

    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        const cancelIdle = whenIdle(async () => {
            setRendering(true);

            const k = Math.min(1, preview.edge / Math.max(size.w, size.h));

            const result = await generate({
                seed,
                style,
                size: { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) },
                ...(params && { extra: params.extra(param) }),
            });

            if (cancelled) return;

            const image = await renderTerrainPreview(
                result.scene,
                result.masks,
                preview.fallback,
                () => cancelled,
                { north }
            );

            if (cancelled) return;

            setRendering(false);

            const canvas = canvasRef.current;

            const ctx = canvas?.getContext('2d');

            if (!canvas || !ctx) return;

            canvas.width = image.width;
            canvas.height = image.height;
            ctx.putImageData(image, 0, 0);
        });

        return () => {
            cancelled = true;
            cancelIdle();
        };
    }, [open, generate, seed, style, params, param, preview, size.w, size.h, north]);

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
            <div>
                <canvas
                    ref={canvasRef}
                    aria-label={t('preview')}
                    className="w-full rounded-lg border border-hud-line"
                    style={{ aspectRatio: `${size.w} / ${size.h}` }}
                />
                {rendering && (
                    <p role="status" className="mt-1 text-xs text-hud-muted">
                        {ts('loading')}
                    </p>
                )}
            </div>
            {params && <params.Field value={param} onChange={setParam} />}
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
