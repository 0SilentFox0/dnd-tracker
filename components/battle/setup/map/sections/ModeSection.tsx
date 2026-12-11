'use client';

import { MAP_MODE_UI, type MapModeUi } from '@/components/battle/modes';
import type { BattleMapEditor } from '@/lib/hooks/battles';
import type { MapModeKey } from '@/lib/utils/battle/modes';

const modeEntries = () =>
    Object.entries(MAP_MODE_UI) as [MapModeKey, MapModeUi][];

export function useMapModeFlags(editor: BattleMapEditor) {
    const { mode, modeSupported } = editor.state;

    return {
        hasModes: modeEntries().some(
            ([key, { SetupToggle }]) => SetupToggle && modeSupported(key)
        ),
        hidesTerrain: !!mode && !!MAP_MODE_UI[mode].hidesTerrain,
    };
}

export function ModeSection({ editor }: { editor: BattleMapEditor }) {
    const { mode, modeSupported } = editor.state;

    return (
        <div className="space-y-3">
            {modeEntries().map(
                ([key, { SetupToggle, SetupPanel }]) =>
                    SetupToggle &&
                    modeSupported(key) && (
                        <div key={key} className="space-y-3">
                            <SetupToggle
                                checked={mode === key}
                                onChange={(on) =>
                                    editor.actions.setMode(key, on)
                                }
                            />
                            {mode === key && SetupPanel && (
                                <SetupPanel
                                    map={editor.state.map}
                                    onChange={editor.actions.replaceMap}
                                />
                            )}
                        </div>
                    )
            )}
        </div>
    );
}
