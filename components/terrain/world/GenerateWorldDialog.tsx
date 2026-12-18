'use client';

import {
    GenerateTerrainDialog,
    type GenerateTerrainDialogProps,
} from '@/components/terrain/shared/GenerateTerrainDialog';
import { renderWorldPreview } from '@/lib/utils/terrain/generate/world/preview';

const PREVIEW = { edge: 768, fallback: renderWorldPreview };

export type GenerateWorldDialogProps = GenerateTerrainDialogProps;

export function GenerateWorldDialog(props: GenerateWorldDialogProps) {
    return (
        <GenerateTerrainDialog
            {...props}
            ns="terrain.world.generate"
            formId="generate-world-form"
            preview={PREVIEW}
        />
    );
}
