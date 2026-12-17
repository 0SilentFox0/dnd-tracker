'use client';

import { type ComponentProps, useEffect, useState } from 'react';

import { BuildingSettingsPanel } from './BuildingSettingsPanel';
import { BUILDING_TOOL_ID, createBuildingTool } from './BuildingTool';
import { GenerateLocationDialog } from './GenerateLocationDialog';

import { WorldTerrainEditor } from '@/components/terrain/world/WorldTerrainEditor';
import type { TerrainEditorApi, useWorldTerrainFlow } from '@/lib/hooks/terrain';
import { useBuildingSettings } from '@/lib/hooks/terrain-location';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

const BLOCKED_NOTICE_MS = 2500;

function BuildingPanelSlot({
    api,
    onActive,
    ...panel
}: { api: TerrainEditorApi; onActive(active: boolean): void } & ComponentProps<
    typeof BuildingSettingsPanel
>) {
    const active = api.tool === BUILDING_TOOL_ID;

    useEffect(() => onActive(active), [active, onActive]);

    return <BuildingSettingsPanel {...panel} />;
}

export function LocationTerrainEditor({ flow }: { flow: Flow }) {
    const [active, setActive] = useState(false);

    const [blocked, setBlocked] = useState(false);

    useEffect(() => {
        if (!blocked) return;

        const timer = setTimeout(() => setBlocked(false), BLOCKED_NOTICE_MS);

        return () => clearTimeout(timer);
    }, [blocked]);

    const { settings, getSettings, patchDraft, setSnap } = useBuildingSettings(active);

    const [mountExtras] = useState(() => ({
        extraTools: [
            createBuildingTool({
                getSettings,
                onRejected: () => setBlocked(true),
            }),
        ],
    }));

    return (
        <WorldTerrainEditor
            flow={flow}
            GenerateDialog={GenerateLocationDialog}
            mountExtras={{
                ...mountExtras,
                panels: (api) => (
                    <BuildingPanelSlot
                        api={api}
                        onActive={setActive}
                        settings={settings}
                        blocked={blocked}
                        onDraft={patchDraft}
                        onSnap={setSnap}
                    />
                ),
            }}
        />
    );
}
