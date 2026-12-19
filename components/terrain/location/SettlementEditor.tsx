'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { GenerateLocationDialog } from './GenerateLocationDialog';
import { SettlementGhostOverlay } from './SettlementGhostOverlay';
import { SettlementLookSwitch } from './SettlementLookSwitch';
import { SettlementPalettePanel } from './SettlementPalettePanel';
import { SettlementParamsPanel } from './SettlementParamsPanel';
import { createSettlementTools, PLACE_TOOL_ID } from './settlementTools';

import { TerrainEditor } from '@/components/terrain/editor/TerrainEditor';
import { Button } from '@/components/ui/button';
import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';
import { useSettlementTextures, useSettlementTools } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
import { stripSettlement } from '@/lib/utils/terrain/settlement/edit/strip';
import { renderLookOf } from '@/lib/utils/terrain/settlement/oblique';
import { settlementScale } from '@/lib/utils/terrain/settlement/scene';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

/** Settlement editor shell: generator, save and bake, plus the place/erase tools with their ghost overlay. */
export function SettlementEditor({ flow }: { flow: Flow }) {
    const { editorProps } = flow;

    const t = useTranslator('terrain');

    const tClear = useTranslations('terrain.location.clear');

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
                        coreTools: ['material', 'eraser'],
                        coreHotkeys: { material: 'T', eraser: 'X' },
                        extraTools,
                        initialTool: PLACE_TOOL_ID,
                        onKey: toolset.onKey,
                        panels: (api) => (
                            <div className="flex flex-col gap-4">
                                <SettlementLookSwitch api={api} />
                                <SettlementPalettePanel api={api} tools={tools} />
                                <SettlementParamsPanel api={api} tools={tools} />
                            </div>
                        ),
                        toolbarExtras: (api) => {
                            const settlement = api.scene.settlement;

                            return (
                                settlement && (
                                    <Button variant="outline" size="sm" className="ml-2" onClick={() => api.updateScene({ settlement: stripSettlement(settlement) })}>
                                        {tClear('label')}
                                    </Button>
                                )
                            );
                        },
                        overlay: (api, view) =>
                            api.scene.settlement && (
                                <SettlementGhostOverlay
                                    ghost={api.tool === PLACE_TOOL_ID ? tools.ghost : null}
                                    tex={tex}
                                    style={api.scene.style}
                                    look={renderLookOf(api.scene)}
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
