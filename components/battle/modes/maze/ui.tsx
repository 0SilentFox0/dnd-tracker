'use client';

import { useTranslations } from 'next-intl';
import { Grid2x2 } from 'lucide-react';

import type { MapModeUi } from '../types';
import { MazeDarkScreen } from './layers/MazeDarkScreen';
import { MazeFeaturesLayer } from './layers/MazeFeaturesLayer';
import { MazeFogOfWar } from './layers/MazeFogOfWar';
import { MazeWallsLayer } from './layers/MazeWallsLayer';
import { MazeSetupPanel } from './setup/MazeSetupPanel';
import { MazeCellPainter } from './tools/MazeCellPainter';
import { MazeEdgeEditor } from './tools/MazeEdgeEditor';
import { MazeMarkPicker } from './tools/MazeMarkPicker';
import { MazeEditPalette, MazeToolbar } from './tools/MazeToolbar';
import { MazeParticipantMark } from './view/MazeParticipantMark';
import { MazePartyVision } from './view/MazePartyVision';
import { MazeViewerSwitch } from './view/MazeViewerSwitch';
import {
    MazeToolStateProvider,
    MazeViewProvider,
} from './view/MazeViewProvider';

import { LampMarkers } from '@/components/battle/map/look/LampMarkers';
import { QuickStartTile } from '@/components/battle/setup/form/QuickStartTile';
import { ToggleRow } from '@/components/battle/setup/form/ToggleRow';
import { MAZE_PLAYER_WINDOW } from '@/lib/constants/battle';
import type { MazeTools } from '@/lib/hooks/battle/modes/maze';
import { mapToArtScene } from '@/lib/utils/battle/look/art-scene';
import { mapLookOf } from '@/lib/utils/battle/look/map-look';
import { type MazeView } from '@/lib/utils/battle/modes/maze';
import { shapeCells } from '@/lib/utils/battle/modes/maze/generation/shape';

function MazeSetupToggle({
    checked,
    onChange,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    const t = useTranslations('battleDm.maze');

    return (
        <ToggleRow
            id="map-maze"
            label={t('title')}
            checked={checked}
            onChange={onChange}
        />
    );
}

function MazeQuickStart({ onPick }: { onPick: () => void }) {
    const t = useTranslations('battleDm.maze');

    return <QuickStartTile icon={Grid2x2} label={t('title')} onClick={onPick} />;
}

export const MAZE_UI: MapModeUi = {
    MapLayers: ({ map, view, rotated, editing }) => {
        const maze = view as MazeView | null;

        const tools = editing as MazeTools | null;

        return (
            <>
                <MazeFeaturesLayer map={map} view={maze} rotated={rotated} />
                <MazeFogOfWar map={map} view={maze} />
                <MazePartyVision view={maze} />
                <MazeWallsLayer map={map} view={maze} />
                {tools?.editing && (
                    <LampMarkers
                        lights={tools.look.lights}
                        rotated={rotated}
                        onPick={
                            tools.state.tool === 'light'
                                ? tools.look.clickLight
                                : undefined
                        }
                    />
                )}
                {tools?.editing && (
                    <MazeEdgeEditor map={map} editing={tools.editing} />
                )}
                {tools?.editing?.tool === 'paint' &&
                    tools.editing.brush === 'cell' && (
                        <MazeCellPainter
                            map={map}
                            stroke={tools.editing.cells}
                        />
                    )}
            </>
        );
    },
    MapOverlay: ({ view, participants }) => (
        <>
            {view?.dark && (
                <MazeDarkScreen
                    own={participants.filter((p) =>
                        view.ownIds.has(p.basicInfo.id)
                    )}
                />
            )}
            <MazeViewerSwitch />
        </>
    ),
    Toolbar: ({ tools, tall }) => (
        <MazeToolbar tools={tools as MazeTools} tall={tall} />
    ),
    EditPalette: ({ tools }) => <MazeEditPalette tools={tools as MazeTools} />,
    ParticipantMark: MazeParticipantMark,
    TurnControls: MazeMarkPicker,
    SetupToggle: MazeSetupToggle,
    SetupPanel: MazeSetupPanel,
    quickStart: MazeQuickStart,
    SceneProvider: ({ children }) => (
        <MazeViewProvider>
            <MazeToolStateProvider>{children}</MazeToolStateProvider>
        </MazeViewProvider>
    ),
    artScene: (map) =>
        mapLookOf(map)
            ? mapToArtScene(map, {
                  frame: true,
                  inside:
                      shapeCells(map.maze?.shape, map.cols, map.rows) ??
                      undefined,
              })
            : null,
    playerWindow: MAZE_PLAYER_WINDOW,
    hidesTerrain: true,
};
