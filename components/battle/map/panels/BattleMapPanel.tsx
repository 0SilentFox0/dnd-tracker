'use client';

import { memo, useEffect, useMemo } from 'react';

import { BattleMap } from '../BattleMap';
import { MapFogControls } from '../fog/MapFogControls';
import { MapDmTools } from './LazyMapDmTools';
import { usePublishMapTools } from './MapToolsContext';

import { InNoticeStack } from '@/components/battle/scene/layout/MapStrip';
import { useSystemFx } from '@/components/battle/use-system-battle-ui';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { useBattleMapScene } from '@/lib/hooks/battle';
import { useBattleMapFog } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

export const BattleMapPanel = memo(function BattleMapPanel({
    phone = false,
    onBusyChange,
}: {
    phone?: boolean;
    onBusyChange?: (busy: boolean) => void;
}) {
    const scene = useBattleMapScene(useSystemFx());

    if (!scene) return null;

    return (
        <BattleMapPanelContent
            phone={phone}
            scene={scene}
            onBusyChange={onBusyChange}
        />
    );
});

function usePublishBattleMapTools(
    { followTurn, fogTool }: NonNullable<ReturnType<typeof useBattleMapScene>>,
    { showRemember, mode, memory, share }: ReturnType<typeof useBattleMapFog>
) {
    const fogView = useMemo(
        () => ({
            remember: showRemember
                ? { on: memory.remember, set: memory.set }
                : null,
            share: mode === 'vision' ? { on: share.on, set: share.set } : null,
        }),
        [showRemember, memory.remember, memory.set, mode, share.on, share.set]
    );

    const mapTools = useMemo(
        () => ({ followTurn, fogTool, fogView }),
        [followTurn, fogTool, fogView]
    );

    usePublishMapTools(mapTools);
}

function BattleMapPanelContent({
    phone,
    scene,
    onBusyChange,
}: {
    phone: boolean;
    scene: NonNullable<ReturnType<typeof useBattleMapScene>>;
    onBusyChange?: (busy: boolean) => void;
}) {
    const { fogTool, placement, terrainTool, lookTool } = scene;

    const modeTools = phone ? null : scene.modeTools;

    const busy = !!(
        placement?.active ||
        terrainTool?.active ||
        fogTool?.active ||
        scene.modeTools?.toolActive ||
        lookTool?.active
    );

    useEffect(() => {
        onBusyChange?.(busy);

        return () => onBusyChange?.(false);
    }, [busy, onBusyChange]);

    const hasDoors = Object.keys(scene.map.doors ?? {}).length > 0;

    const fog = useBattleMapFog(scene);

    usePublishBattleMapTools(scene, fog);

    const fogControls = (
        <MapFogControls
            fog={fog}
            participants={scene.participants}
            isDM={scene.viewer.isDM}
            dmUserIds={scene.viewer.dmUserIds}
            phone={phone}
        />
    );

    const look = useMemo(
        () => ({
            className: phone ? 'min-h-0 flex-1' : 'h-full',
            tiles:
                scene.tileChunks && scene.battle.mapRef
                    ? {
                          mapId: scene.battle.mapRef.mapId,
                          version:
                              scene.tileVersion ?? scene.battle.mapRef.version,
                          seed: scene.battle.mapRef.mapId,
                          chunks: scene.tileChunks,
                          assets: {},
                      }
                    : undefined,
        }),
        [phone, scene.tileChunks, scene.battle.mapRef, scene.tileVersion]
    );

    const { actions } = scene;

    const mapActions = useMemo(
        () =>
            fogTool?.active
                ? {
                      ...actions,
                      onCellClick:
                          fogTool.brush === 'rectangle' ||
                          fogTool.brush === 'room'
                              ? fogTool.onCell
                              : undefined,
                  }
                : actions,
        [actions, fogTool]
    );

    const strokeTool = terrainTool?.active && !terrainTool.edges;

    const terrainEdges = terrainTool?.edges;

    const dmView =
        scene.viewer.isDM && !scene.viewer.readOnly && !fog.preview.isPlayer;

    const editing = useMemo(
        () => ({
            strokeTool,
            edges: terrainEdges,
            doors: scene.doors,
            mode: modeTools,
            look: lookTool?.editing ?? null,
            fog: fog.editing,
            dmView,
        }),
        [
            strokeTool,
            terrainEdges,
            scene.doors,
            modeTools,
            lookTool?.editing,
            fog.editing,
            dmView,
        ]
    );

    return (
        <div
            data-tour="battle.map"
            className={cn('relative h-full', phone && 'flex flex-col')}
        >
            {hasDoors &&
                (phone ? (
                    <OnboardingHint id="battle.map-doors" className="mx-1 mb-1 max-w-sm" />
                ) : (
                    <InNoticeStack>
                        <OnboardingHint id="battle.map-doors" className="max-w-sm" />
                    </InNoticeStack>
                ))}
            <BattleMap
                map={scene.map}
                participants={fog.visibleParticipants}
                view={scene.view}
                actions={mapActions}
                editing={editing}
                look={look}
                phone={phone}
            />
            {placement && (
                <MapDmTools
                    scene={scene}
                    phone={phone}
                    busy={busy}
                    fogControls={fogControls}
                />
            )}
            {!(phone && scene.viewer.isDM) && fogControls}
        </div>
    );
}
