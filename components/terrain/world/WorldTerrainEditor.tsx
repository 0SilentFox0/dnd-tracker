'use client';

import { type ComponentType, useState } from 'react';

import { GenerateWorldDialog, type GenerateWorldDialogProps } from './GenerateWorldDialog';
import { createPathTool } from './PathTool';

import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

interface Props {
    flow: Flow;
    GenerateDialog?: ComponentType<GenerateWorldDialogProps>;
    /** Extra tools and panels contributed by a mode (e.g. locations). */
    mountExtras?: Pick<TerrainEditorMount, 'extraTools' | 'panels'>;
}

export function WorldTerrainEditor({ flow, GenerateDialog = GenerateWorldDialog, mountExtras }: Props) {
    const { editorProps } = flow;

    const [tools] = useState(() => {
        const width = (flow.size.w || 4096) / 180;

        return [
            createPathTool({ kind: 'river', width }),
            createPathTool({ kind: 'road', width: width * 0.6 }),
            ...(mountExtras?.extraTools ?? []),
        ];
    });

    return (
        <>
            <GenerateDialog dialog={flow.dialog} size={flow.size} busy={flow.busy} />
            {editorProps && (
                <TerrainEditor
                    key={editorProps.key}
                    owner={editorProps.owner}
                    mode={editorProps.mode}
                    initialScene={editorProps.initialScene}
                    initialMasks={editorProps.initialMasks}
                    mount={{ ...editorProps.mount, extraTools: tools, panels: mountExtras?.panels }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
