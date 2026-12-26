'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
    type GenerateTerrainParams,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { DEFAULT_NEW_WORLD_SCALE, WORLD_SCALES, type WorldScale } from '@/lib/constants/terrain/world-channels';
import { warmTerrainPreview } from '@/lib/utils/canvas/terrain/preview/preview';
import { renderWorldPreview } from '@/lib/utils/terrain/generate/world/preview';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainStyle } from '@/types/maps/terrain';

const EDGE = 768;

const PREVIEW = {
    edge: EDGE,
    fallback: renderWorldPreview,
    warm: (style: TerrainStyle, cancelled: () => boolean) => void warmTerrainPreview(emptyWorldScene({ w: EDGE, h: EDGE }, style, 1), cancelled),
};

export type GenerateWorldDialogProps = Omit<GenerateTerrainDialogProps, 'dialog'> & {
    dialog: GenerateTerrainDialogProps['dialog'] & { worldScale?: WorldScale };
};

interface WorldGenParams {
    worldScale: WorldScale;
    clouds: boolean;
    settlements: boolean;
}

function WorldParamFields({ value, onChange }: { value: WorldGenParams; onChange(next: WorldGenParams): void }) {
    const t = useTranslations('terrain.world.scale');

    const tg = useTranslations('terrain.world.generate');

    return (
        <div className="flex flex-col gap-3">
            <SelectField
                aria-label={t('label')}
                value={String(value.worldScale)}
                onValueChange={(v) => onChange({ ...value, worldScale: Number(v) as WorldScale })}
                options={WORLD_SCALES.map((s) => ({ value: String(s), label: t(`${s}`) }))}
            />
            <SwitchField
                id="generate-world-clouds"
                label={tg('clouds')}
                checked={value.clouds}
                onCheckedChange={(clouds) => onChange({ ...value, clouds })}
            />
            <SwitchField
                id="generate-world-settlements"
                label={tg('settlements')}
                checked={value.settlements}
                onCheckedChange={(settlements) => onChange({ ...value, settlements })}
            />
        </div>
    );
}

const paramsFor = (worldScale: WorldScale): GenerateTerrainParams<WorldGenParams> => ({
    initial: { worldScale, clouds: true, settlements: true },
    extra: ({ worldScale: scale, clouds, settlements }) => ({ worldScale: scale, clouds, settlements }),
    Field: WorldParamFields,
});

export function GenerateWorldDialog(props: GenerateWorldDialogProps) {
    const scale = props.dialog.worldScale ?? DEFAULT_NEW_WORLD_SCALE;

    const params = useMemo(() => paramsFor(scale), [scale]);

    return (
        <GenerateTerrainDialog
            {...props}
            ns="terrain.world.generate"
            formId="generate-world-form"
            preview={PREVIEW}
            params={params}
        />
    );
}
