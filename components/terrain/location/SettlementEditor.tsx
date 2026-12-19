'use client';

import { useMemo } from 'react';

import { GenerateLocationDialog } from './GenerateLocationDialog';
import { SettlementGhostOverlay } from './SettlementGhostOverlay';
import { createSettlementTools, PLACE_TOOL_ID } from './settlementTools';

import { TerrainEditor } from '@/components/terrain/editor/TerrainEditor';
import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';
import { useSettlementTextures, useSettlementTools } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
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
                        coreTools: [],
                        extraTools,
                        initialTool: PLACE_TOOL_ID,
                        onKey: toolset.onKey,
                        overlay: (api, view) =>
                            api.scene.settlement && (
                                <SettlementGhostOverlay
                                    ghost={api.tool === PLACE_TOOL_ID ? tools.ghost : null}
                                    tex={tex}
                                    style={api.scene.style}
                                    k={settlementScale(api.scene)}
                                    scale={view.scale}
                                    reasonLabel={tools.ghost?.reason ? t(`location.reason.${tools.ghost.reason}`) : null}
                                />
                            ),
                    }}
                    onClose={editorProps.onClose}
                />
            )}
        </>
    );
}
