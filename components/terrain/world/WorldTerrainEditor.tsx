'use client';

import { type ComponentType, useState } from 'react';

import { GenerateWorldDialog, type GenerateWorldDialogProps } from './GenerateWorldDialog';
import { createPathTool } from './PathTool';

import { TerrainEditor } from '@/components/terrain/editor/TerrainEditor';
import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

interface Props {
    flow: Flow;
    GenerateDialog?: ComponentType<GenerateWorldDialogProps>;
}

export function WorldTerrainEditor({ flow, GenerateDialog = GenerateWorldDialog }: Props) {
    const { editorProps } = flow;

    const [tools] = useState(() => {
        const width = (flow.size.w || 4096) / 180;

        return [
            createPathTool({ kind: 'river', width }),
            createPathTool({ kind: 'road', width: width * 0.6 }),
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
                    mount={{ ...editorProps.mount, extraTools: tools }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
