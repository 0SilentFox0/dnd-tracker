'use client';

import { useMemo } from 'react';
import { MousePointer2 } from 'lucide-react';

import { GenerateLocationDialog } from './GenerateLocationDialog';

import { TerrainEditor } from '@/components/terrain/editor/TerrainEditor';
import type { TerrainToolDef, useWorldTerrainFlow } from '@/lib/hooks/terrain';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

const IDLE_TOOL: TerrainToolDef = {
    id: 'settlement-idle',
    icon: MousePointer2,
    hotkey: 'H',
    labelKey: 'location.tools.idle',
    onPointer: () => {},
};

/** Settlement editor shell: generator, save and bake; the object tools join in the editing tasks. */
export function SettlementEditor({ flow }: { flow: Flow }) {
    const { editorProps } = flow;

    const tools = useMemo(() => [IDLE_TOOL], []);

    return (
        <>
            <GenerateLocationDialog dialog={flow.dialog} size={flow.size} busy={flow.busy} />
            {editorProps && (
                <TerrainEditor
                    key={editorProps.key}
                    owner={editorProps.owner}
                    mode="location"
                    initialScene={editorProps.initialScene}
                    initialMasks={editorProps.initialMasks}
                    mount={{ ...editorProps.mount, coreTools: [], extraTools: tools, initialTool: IDLE_TOOL.id }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
