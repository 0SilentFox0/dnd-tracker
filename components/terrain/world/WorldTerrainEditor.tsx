'use client';

import { type ComponentType, useMemo } from 'react';

import { GenerateWorldDialog, type GenerateWorldDialogProps } from './GenerateWorldDialog';
import { createPathTool } from './PathTool';
import { WorldBrushPanel } from './WorldBrushPanel';
import { createWorldBrushTool } from './WorldBrushTool';

import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';
import { useWorldBrush, type useWorldTerrainFlow } from '@/lib/hooks/terrain';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

interface Props {
    flow: Flow;
    GenerateDialog?: ComponentType<GenerateWorldDialogProps>;
    /** Extra tools and panels contributed by a mode (e.g. locations). */
    mountExtras?: Pick<TerrainEditorMount, 'extraTools' | 'panels'>;
}

export function WorldTerrainEditor({ flow, GenerateDialog = GenerateWorldDialog, mountExtras }: Props) {
    const { editorProps } = flow;

    const isWorld = editorProps?.mode === 'world';

    const brush = useWorldBrush(flow.size);

    const tools = useMemo(() => {
        const width = (flow.size.w || 4096) / 180;

        return [
            ...(isWorld ? [createWorldBrushTool(brush.ref)] : []),
            createPathTool({ kind: 'river', width }),
            createPathTool({ kind: 'road', width: width * 0.6 }),
            ...(mountExtras?.extraTools ?? []),
        ];
        // eslint-disable-next-line react-hooks/exhaustive-deps -- tools hold stroke state: build once per mode
    }, [isWorld]);

    const worldMount: Partial<TerrainEditorMount> = isWorld
        ? {
              coreTools: ['stamp'],
              initialTool: 'world-brush',
              stampTypes: WORLD_SYMBOLS,
              panels: (api) => (
                  <>
                      <WorldBrushPanel state={brush.state} onChange={brush.set} api={api} />
                      {typeof mountExtras?.panels === 'function' ? mountExtras.panels(api) : mountExtras?.panels}
                  </>
              ),
          }
        : { panels: mountExtras?.panels };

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
                    mount={{ ...editorProps.mount, extraTools: tools, ...worldMount }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
