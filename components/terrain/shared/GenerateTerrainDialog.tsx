'use client';

import { type ComponentType, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, RefreshCw } from 'lucide-react';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { BusyNote } from '@/components/terrain/editor/BusyNote';
import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { useGeneratedPreview } from '@/lib/hooks/terrain';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainGenerator, TerrainScene, TerrainStyle } from '@/types/maps/terrain';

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
        /** Gives up the generation started by `onAccept`; the dialog stays. */
        onStop(): void;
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
        warm?(style: TerrainStyle, cancelled: () => boolean): void;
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

    const tg = useTranslations('terrain.generating');

    const tc = useTranslations('common.actions');

    const ts = useTranslations('common.states');

    const [seed, setSeed] = useState(() => dialog.initialSeed());

    const [style, setStyle] = useState<TerrainStyle>('color');

    const [param, setParam] = useState<P>(params?.initial as P);

    const { open, generate } = dialog;

    const extra = params?.extra(param);

    const { canvasRef, rendering } = useGeneratedPreview({
        open,
        paused: busy,
        generate,
        request: { seed, style, params, param },
        size,
        preview,
    });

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
            <div className="relative">
                <canvas
                    ref={canvasRef}
                    aria-label={t('preview')}
                    className="w-full rounded-lg border border-hud-line"
                    style={{ aspectRatio: `${size.w} / ${size.h}` }}
                />
                {(busy || rendering) && (
                    <div className="absolute inset-0 flex items-center justify-center p-3">
                        {busy ? (
                            <BusyNote
                                action={
                                    <Button type="button" variant="outline" size="sm" onClick={dialog.onStop}>
                                        {tg('stop')}
                                    </Button>
                                }
                            >
                                {tg('title')}
                            </BusyNote>
                        ) : (
                            <BusyNote>{ts('loading')}</BusyNote>
                        )}
                    </div>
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
