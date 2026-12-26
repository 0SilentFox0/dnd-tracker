import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { BrushOptions } from './BrushOptions';
import { MaterialPalette } from './MaterialPalette';
import { PaintEraseSwitch } from './PaintEraseSwitch';

import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { MAX_TERRAIN_MATERIALS, type TerrainWorkbench } from '@/lib/hooks/terrain';
import type { TerrainMode } from '@/types/maps/terrain';

interface CoreToolOptionsProps {
    editor: TerrainWorkbench['editor'];
    mode: TerrainMode;
    /** The active tool is a built-in one; a mode may give its own tool the same id. */
    core: boolean;
    stampTypes?: readonly string[];
    /** What the mode adds, between the palette and the brush. */
    children?: ReactNode;
}

export function CoreToolOptions({ editor, mode, core, stampTypes, children }: CoreToolOptionsProps) {
    const t = useTranslations('maps.editor.stamps');

    const { tool, sceneDraft } = editor;

    return (
        <>
            {core && tool === 'material' && (
                <>
                    <PaintEraseSwitch erasing={editor.materialErase} onChange={editor.setMaterialErase} />
                    <MaterialPalette
                        mode={mode}
                        style={sceneDraft.style}
                        value={editor.material}
                        used={sceneDraft.materials}
                        limit={MAX_TERRAIN_MATERIALS - sceneDraft.fx.length}
                        onChange={editor.setMaterial}
                    />
                </>
            )}
            {children}
            {sceneDraft.stamps.length >= MAX_TERRAIN_STAMPS && (
                <p role="status" className="text-xs text-hud-muted">
                    {t('limit')}
                </p>
            )}
            {core && (
                <BrushOptions
                    brush={editor.brush}
                    maxSize={sceneDraft.size.w}
                    onChange={editor.setBrush}
                    stamp={
                        tool === 'stamp'
                            ? {
                                  style: sceneDraft.style,
                                  type: editor.stampType,
                                  types: stampTypes,
                                  onType: editor.setStampType,
                              }
                            : undefined
                    }
                />
            )}
        </>
    );
}
