'use client';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { renderWorldPreview } from '@/lib/utils/terrain/generate/world/preview';

const PREVIEW_LONG_EDGE = 256;

export type GenerateWorldDialogProps = GenerateTerrainDialogProps;

export function GenerateWorldDialog(props: GenerateWorldDialogProps) {
    return (
        <GenerateTerrainDialog
            {...props}
            ns="terrain.world.generate"
            formId="generate-world-form"
            previewEdge={PREVIEW_LONG_EDGE}
            renderPreview={renderWorldPreview}
        />
    );
}
