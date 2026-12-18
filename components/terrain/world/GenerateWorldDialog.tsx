'use client';

import { useTranslations } from 'next-intl';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
    type GenerateTerrainParams,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { SelectField } from '@/components/ui/select-field';
import { DEFAULT_NEW_WORLD_SCALE, WORLD_SCALES, type WorldScale } from '@/lib/constants/terrain/world-channels';
import { renderWorldPreview } from '@/lib/utils/terrain/generate/world/preview';

const PREVIEW = { edge: 768, fallback: renderWorldPreview };

export type GenerateWorldDialogProps = GenerateTerrainDialogProps;

function ScaleField({ value, onChange }: { value: WorldScale; onChange(next: WorldScale): void }) {
    const t = useTranslations('terrain.world.scale');

    const label = (s: WorldScale) => t(`${s}`);

    return (
        <SelectField
            aria-label={t('label')}
            value={String(value)}
            onValueChange={(v) => onChange(Number(v) as WorldScale)}
            options={WORLD_SCALES.map((s) => ({ value: String(s), label: label(s) }))}
        />
    );
}

const PARAMS: GenerateTerrainParams<WorldScale> = {
    initial: DEFAULT_NEW_WORLD_SCALE,
    extra: (worldScale) => ({ worldScale }),
    Field: ScaleField,
};

export function GenerateWorldDialog(props: GenerateWorldDialogProps) {
    return (
        <GenerateTerrainDialog
            {...props}
            ns="terrain.world.generate"
            formId="generate-world-form"
            preview={PREVIEW}
            params={PARAMS}
        />
    );
}
