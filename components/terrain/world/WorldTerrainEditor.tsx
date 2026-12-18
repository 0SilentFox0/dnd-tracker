'use client';

import { type ComponentType, useMemo } from 'react';

import { GenerateWorldDialog, type GenerateWorldDialogProps } from './GenerateWorldDialog';
import { PathDraftOverlay } from './PathDraftOverlay';
import { createPathTool } from './PathTool';
import { WorldBrushPanel } from './WorldBrushPanel';
import { createWorldBrushTool } from './WorldBrushTool';
import { WorldPathPanel } from './WorldPathPanel';

import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';
import { type TerrainEditorApi, useWorldBrush, useWorldPaths, type useWorldTerrainFlow } from '@/lib/hooks/terrain';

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

    const paths = useWorldPaths();

    const { draft, widthOf, getRoadStyle } = paths;

    const tools = useMemo(() => {
        return [
            ...(isWorld ? [createWorldBrushTool(brush.ref)] : []),
            createPathTool({ kind: 'river', width: (size) => widthOf('river', size), draft }),
            createPathTool({
                kind: 'road',
                width: (size) => widthOf('road', size),
                draft,
                style: getRoadStyle,
            }),
            ...(mountExtras?.extraTools ?? []),
        ];
        // eslint-disable-next-line react-hooks/exhaustive-deps -- tools hold stroke state: build once per mode
    }, [isWorld]);

    const extraPanels = (api: TerrainEditorApi) => (
        <>
            <WorldPathPanel api={api} widthOf={widthOf} onChange={paths.setWidth}
                roadStyle={paths.roadStyle}
                onRoadStyle={paths.setRoadStyle}
            />
            {typeof mountExtras?.panels === 'function' ? mountExtras.panels(api) : mountExtras?.panels}
        </>
    );

    const worldMount: Partial<TerrainEditorMount> = isWorld
        ? {
              coreTools: ['stamp'],
              initialTool: 'world-brush',
              stampTypes: WORLD_SYMBOLS,
              panels: (api) => (
                  <>
                      <WorldBrushPanel state={brush.state} onChange={brush.set} api={api} />
                      {extraPanels(api)}
                  </>
              ),
          }
        : { panels: extraPanels };

    const overlay: TerrainEditorMount['overlay'] = (api, view) => (
        <>
            {editorProps?.mount?.overlay?.(api, view)}
            <PathDraftOverlay draft={draft} size={view.size} style={api.scene.style} />
        </>
    );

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
                    mount={{ ...editorProps.mount, extraTools: tools, overlay, ...worldMount }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
