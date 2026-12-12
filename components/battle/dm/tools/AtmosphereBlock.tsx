'use client';

import { useTranslations } from 'next-intl';
import { Eye, Sparkles, Video } from 'lucide-react';

import type { DmBlockToolsProps } from './blockTypes';
import { ToolTile } from './ToolTile';

import { LookPanel } from '@/components/battle/map/look/LookPanel';
import { MapLightPicker } from '@/components/battle/map/panels/MapLightPicker';
import { useMapTools } from '@/components/battle/map/panels/MapToolsContext';
import { MapWeatherPicker } from '@/components/battle/map/panels/MapWeatherPicker';
import { useBattleSceneChrome, useFxEnabled } from '@/lib/hooks/battle';
import { visibleTools } from '@/lib/utils/battle/dm-tools';

interface AtmosphereBlockProps extends DmBlockToolsProps {
    previewHost?: (el: HTMLDivElement | null) => void;
}

export function AtmosphereBlock({
    mode,
    inUse,
    previewHost,
}: AtmosphereBlockProps) {
    const tTop = useTranslations('battle.topBar');

    const { playerView } = useBattleSceneChrome();

    const mapTools = useMapTools();

    const { enabled, motionAllowed, setEnabled } = useFxEnabled();

    const shown = new Set(
        visibleTools('atmosphere', mode, inUse).map((x) => x.id)
    );

    return (
        <>
            {shown.has('weather') && mapTools?.weatherTool && (
                <div className="w-full">
                    <MapWeatherPicker tool={mapTools.weatherTool} />
                </div>
            )}
            {shown.has('light') && mapTools?.lightTool && (
                <div className="w-full">
                    <MapLightPicker tool={mapTools.lightTool} />
                </div>
            )}
            {shown.has('light') && mapTools?.lookTool && (
                <div className="w-full">
                    <LookPanel
                        look={mapTools.lookTool.look}
                        tool={mapTools.lookTool.tool}
                        onToolChange={mapTools.lookTool.setTool}
                    />
                </div>
            )}
            {shown.has('playerView') && playerView.available && (
                <ToolTile
                    tool="playerView"
                    icon={Eye}
                    active={playerView.enabled}
                    onClick={playerView.toggle}
                />
            )}
            {shown.has('fx') && (
                <ToolTile
                    tool="fx"
                    icon={Sparkles}
                    active={enabled}
                    disabled={!motionAllowed}
                    disabledHint={tTop('fxDisabledHint')}
                    onClick={() => setEnabled(!enabled)}
                />
            )}
            {shown.has('followTurn') && mapTools?.followTurn && (
                <ToolTile
                    tool="followTurn"
                    icon={Video}
                    active={mapTools.followTurn.on}
                    onClick={mapTools.followTurn.toggle}
                />
            )}
            <div ref={previewHost} className="w-full empty:hidden" />
        </>
    );
}
