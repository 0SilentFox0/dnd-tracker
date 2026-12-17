'use client';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
    type GenerateTerrainParams,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { SelectField } from '@/components/ui/select-field';
import type { LocationKind } from '@/lib/utils/terrain/generate/location/params';
import { renderLocationPreview } from '@/lib/utils/terrain/generate/location/preview';

const KINDS: LocationKind[] = ['hamlet', 'village', 'town', 'city', 'capital'];

const PREVIEW_LONG_EDGE = 1024;

const PARAMS: GenerateTerrainParams<LocationKind> = {
    initial: 'village',
    extra: (kind) => ({ kind }),
    field: (kind, set, t) => (
        <SelectField
            aria-label={t('kind')}
            value={kind}
            onValueChange={(v) => set(v as LocationKind)}
            options={KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))}
        />
    ),
};

export function GenerateLocationDialog(props: GenerateTerrainDialogProps) {
    return (
        <GenerateTerrainDialog
            {...props}
            ns="terrain.location.generate"
            formId="generate-location-form"
            previewEdge={PREVIEW_LONG_EDGE}
            renderPreview={renderLocationPreview}
            params={PARAMS}
        />
    );
}
