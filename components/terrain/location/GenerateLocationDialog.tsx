'use client';

import { useTranslations } from 'next-intl';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
    type GenerateTerrainParams,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { SelectField } from '@/components/ui/select-field';
import type { LocationKind } from '@/lib/utils/terrain/generate/location/params';
import { renderLocationPreview } from '@/lib/utils/terrain/generate/location/preview';

const KINDS: LocationKind[] = ['hamlet', 'village', 'town', 'city', 'capital'];

function KindField({ value, onChange }: { value: LocationKind; onChange(next: LocationKind): void }) {
    const t = useTranslations('terrain.location.generate');

    return (
        <SelectField
            aria-label={t('kind')}
            value={value}
            onValueChange={(v) => onChange(v as LocationKind)}
            options={KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
        />
    );
}

const PARAMS: GenerateTerrainParams<LocationKind> = {
    initial: 'village',
    extra: (kind) => ({ kind }),
    Field: KindField,
};

const PREVIEW = { edge: 1024, fallback: renderLocationPreview };

export function GenerateLocationDialog(props: GenerateTerrainDialogProps) {
    return (
        <GenerateTerrainDialog
            {...props}
            ns="terrain.location.generate"
            formId="generate-location-form"
            preview={PREVIEW}
            params={PARAMS}
        />
    );
}
