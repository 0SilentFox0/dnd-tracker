'use client';

import { useMemo } from 'react';

import { GenerateLocationDialog } from './GenerateLocationDialog';
import { SettlementGhostOverlay } from './SettlementGhostOverlay';
import { SettlementPalettePanel } from './SettlementPalettePanel';
import { SettlementParamsPanel } from './SettlementParamsPanel';
import { SettlementStylePanel } from './SettlementStylePanel';
import { createSettlementTools, ERASE_TOOL_ID, PLACE_TOOL_ID } from './settlementTools';

import { TerrainEditor } from '@/components/terrain/editor/TerrainEditor';
import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';
import { useSettlementTextures, useSettlementTools } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { renderLookOf } from '@/lib/utils/terrain/settlement/oblique';
import { settlementScale } from '@/lib/utils/terrain/settlement/scene';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

/** Settlement editor shell: generator, save and bake, plus the place/erase tools with their ghost overlay. */
export function SettlementEditor({ flow }: { flow: Flow }) {
    const { editorProps } = flow;

    const t = useTranslator('terrain');

    const tools = useSettlementTools();

    const tex = useSettlementTextures();

    const { setGhost, set, setStatus, ref } = tools;

    const toolset = useMemo(() => createSettlementTools({ ref, set, setGhost, setStatus }), [ref, set, setGhost, setStatus]);

    const extraTools = useMemo(() => [toolset.place, toolset.erase], [toolset]);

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
                    mount={{
                        ...editorProps.mount,
                        mapName: editorProps.initialScene.settlement?.name || undefined,
                        coreTools: ['material'],
                        coreHotkeys: { material: 'G' },
                        extraTools,
                        initialTool: PLACE_TOOL_ID,
                        onKey: toolset.onKey,
                        toolPanel: (api) =>
                            api.tool === PLACE_TOOL_ID ? (
                                <div className="flex flex-col gap-4">
                                    <SettlementPalettePanel api={api} tools={tools} />
                                    <SettlementParamsPanel api={api} tools={tools} />
                                </div>
                            ) : api.tool === ERASE_TOOL_ID ? (
                                <SettlementParamsPanel api={api} tools={tools} />
                            ) : null,
                        stylePanel: (api) => <SettlementStylePanel api={api} />,
                        overlay: (api, view) =>
                            api.scene.settlement && (
                                <SettlementGhostOverlay
                                    store={tools.ghostStore}
                                    active={api.tool === PLACE_TOOL_ID}
                                    tex={tex}
                                    paint={{ style: api.scene.style, look: renderLookOf(api.scene) }}
                                    view={{ k: settlementScale(api.scene), scale: view.scale }}
                                    reasonLabel={(reason) => t(`location.reason.${reason}`)}
                                />
                            ),
                    }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
