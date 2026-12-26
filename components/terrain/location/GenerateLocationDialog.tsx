'use client';

import { SettlementGenerateFields } from './SettlementGenerateFields';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
    type GenerateTerrainParams,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { renderSettlementPreviewCpu } from '@/lib/utils/canvas/terrain/settlement/preview/preview-cpu';
import { DEFAULT_LOCATION_PARAMS, type LocationGenParams } from '@/lib/utils/terrain/generate/settlement/params';

const PARAMS: GenerateTerrainParams<LocationGenParams> = {
    initial: DEFAULT_LOCATION_PARAMS,
    extra: (value) => ({ ...value }),
    Field: SettlementGenerateFields,
};

const PREVIEW = { edge: 1024, fallback: renderSettlementPreviewCpu };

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
