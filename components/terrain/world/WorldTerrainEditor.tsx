'use client';

import { type ComponentType, useState } from 'react';

import { GenerateWorldDialog, type GenerateWorldDialogProps } from './GenerateWorldDialog';
import { PathDraftOverlay } from './PathDraftOverlay';

import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { WorldPathPanel } from '@/components/terrain/world/panels/WorldPathPanel';
import { WorldStylePanel } from '@/components/terrain/world/panels/WorldStylePanel';
import { WorldToolPanels } from '@/components/terrain/world/panels/WorldToolPanels';
import { createLabelTool } from '@/components/terrain/world/tools/LabelTool';
import { createPathTool } from '@/components/terrain/world/tools/PathTool';
import { createWorldEraseTool, createWorldLandStampsTool, createWorldSeaStampsTool } from '@/components/terrain/world/tools/WorldStampTools';
import { createWorldFxTool, createWorldGroundTool, createWorldShapeTool, createWorldWaterTool } from '@/components/terrain/world/tools/WorldTools';
import { type TerrainEditorApi, useWorldPaths, type useWorldTerrainFlow, useWorldTools } from '@/lib/hooks/terrain';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

interface Props {
    flow: Flow;
    GenerateDialog?: ComponentType<GenerateWorldDialogProps>;
    mapName?: string;
    /** Extra tools and tool panel contributed by a mode (e.g. locations). */
    mountExtras?: Pick<TerrainEditorMount, 'extraTools' | 'toolPanel'>;
}

type EditorProps = NonNullable<Flow['editorProps']>;

interface BodyProps {
    editorProps: EditorProps;
    world: ReturnType<typeof useWorldTools>;
    paths: ReturnType<typeof useWorldPaths>;
    mountExtras: Props['mountExtras'];
    mapName?: string;
}

// Tools hold stroke state, so they are built once per mounted editor (the parent keys it by scene).
function WorldEditorBody({ editorProps, world, paths, mountExtras, mapName }: BodyProps) {
    const isWorld = editorProps.mode === 'world';

    const { draft, widthOf, getRoadStyle } = paths;

    const [tools] = useState(() => [
        ...(isWorld
            ? [
                  createWorldShapeTool(world.ref),
                  createWorldGroundTool(world.ref),
                  createWorldWaterTool(world.ref),
                  createWorldLandStampsTool(world.ref),
                  createWorldSeaStampsTool(world.ref),
                  createWorldEraseTool(world.ref),
                  createWorldFxTool(world.ref),
                  createLabelTool(world.ref),
              ]
            : []),
        createPathTool({ kind: 'river', width: (size) => widthOf('river', size), draft }),
        createPathTool({
            kind: 'road',
            width: (size) => widthOf('road', size),
            draft,
            style: getRoadStyle,
        }),
        ...(mountExtras?.extraTools ?? []),
    ]);

    const extraPanels = (api: TerrainEditorApi) => (
        <>
            <WorldPathPanel api={api} widthOf={widthOf} onChange={paths.setWidth}
                roadStyle={paths.roadStyle}
                onRoadStyle={paths.setRoadStyle}
            />
            {typeof mountExtras?.toolPanel === 'function' ? mountExtras.toolPanel(api) : mountExtras?.toolPanel}
        </>
    );

    const worldMount: Partial<TerrainEditorMount> = isWorld
        ? {
              coreTools: [],
              initialTool: 'world-shape',
              stylePanel: (api) => <WorldStylePanel api={api} />,
              toolPanel: (api) => (
                  <>
                      <WorldToolPanels state={world.state} onChange={world.set} api={api} />
                      {extraPanels(api)}
                  </>
              ),
          }
        : { toolPanel: extraPanels };

    const overlay: TerrainEditorMount['overlay'] = (api, view) => (
        <>
            <PathDraftOverlay draft={draft} size={view.size} style={api.scene.style} />
        </>
    );

    return (
        <TerrainEditor
            owner={editorProps.owner}
            mode={editorProps.mode}
            initialScene={editorProps.initialScene}
            initialMasks={editorProps.initialMasks}
            mount={{ ...editorProps.mount, mapName: mapName ?? editorProps.mount.mapName, extraTools: tools, overlay, ...worldMount }}
            onClose={editorProps.onClose}
        />
    );
}

export function WorldTerrainEditor({ flow, GenerateDialog = GenerateWorldDialog, mountExtras, mapName }: Props) {
    const { editorProps } = flow;

    const world = useWorldTools(flow.size);

    const paths = useWorldPaths();

    return (
        <>
            <GenerateDialog dialog={flow.dialog} size={flow.size} busy={flow.busy} />
            {editorProps && <WorldEditorBody key={editorProps.key} editorProps={editorProps} world={world} paths={paths} mountExtras={mountExtras} mapName={mapName} />}
        </>
    );
}
