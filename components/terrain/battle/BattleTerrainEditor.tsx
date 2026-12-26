'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { battleTools } from './battle-tools';
import { BattleOverlay, MechanicsLegend } from './BattleOverlay';
import { CellOverridePanel } from './CellOverridePanel';

import { ErrorState } from '@/components/common/states';
import { HudToggleChip } from '@/components/hud';
import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { Button } from '@/components/ui/button';
import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { AMBIENT_TINTS } from '@/lib/constants/map-art/lights';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { useNotify } from '@/lib/hooks/common';
import { type BattleTerrainInitial, type TerrainEditorApi, useBattleTerrainInitial } from '@/lib/hooks/terrain';
import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import type { CellOverride } from '@/lib/utils/terrain/battle-edit';
import { buildBattleTerrainSave, terrainSaveBase } from '@/lib/utils/terrain/compose-battle-save';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainOwnerRef, TerrainScene } from '@/types/maps/terrain';

interface SurfaceProps {
    owner?: TerrainOwnerRef;
    ensureOwner?: () => Promise<TerrainOwnerRef>;
    initial: BattleTerrainInitial;
    mapName?: string;
    /** Reads the server copy of the map (freshest `expectedVersion`) at save time. */
    getSaveBase(): Promise<BattleMapSaveInput | undefined>;
    onClose(saved: boolean): void;
}

export interface BattleTerrainEditorProps {
    campaignId: string;
    mapId: string;
    mapName?: string;
    getSaveBase(): Promise<BattleMapSaveInput | undefined>;
    /** Opens this generated scene instead of the stored one, savable at once. */
    generated?: { scene: TerrainScene; masks: MaskSet };
    onClose(saved: boolean): void;
}

const LIMITS = { lights: MAP_ART_LIMITS.lights, doors: MAP_LIMITS.doorsMax };

interface OverlayView {
    grid: boolean;
    mechanics: boolean;
}

function BattlePanels({
    api,
    view,
    onView,
    override,
    onOverride,
}: {
    api: TerrainEditorApi;
    view: OverlayView;
    onView(next: Partial<OverlayView>): void;
    override: CellOverride | null;
    onOverride(value: CellOverride | null): void;
}) {
    const t = useTranslations('terrain.battle');

    const { battle } = api.scene;

    if (!battle) return null;

    return (
        <div className="space-y-4">
            <CellOverridePanel value={override} onChange={onOverride} />
            <section className="space-y-2">
                <h3 className="hud-label">{t('ambient.title')}</h3>
                <div className="flex flex-wrap gap-1.5">
                    {AMBIENT_TINTS.map(({ id, color }) => (
                        <HudToggleChip
                            key={id}
                            active={battle.ambient.tint === color}
                            onClick={() => api.updateScene({ battle: { ...battle, ambient: { ...battle.ambient, tint: color } } })}
                        >
                            {t(`ambient.tints.${id}`)}
                        </HudToggleChip>
                    ))}
                </div>
                <Label htmlFor="terrain-darkness" className="text-xs">
                    {t('ambient.darkness')}
                </Label>
                <Slider
                    id="terrain-darkness"
                    min={0}
                    max={1}
                    step={0.05}
                    value={battle.ambient.darkness}
                    onValueChange={(darkness) =>
                        api.updateScene({ battle: { ...battle, ambient: { ...battle.ambient, darkness } } })
                    }
                />
            </section>
            <section className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                    <HudToggleChip active={view.grid} onClick={() => onView({ grid: !view.grid })}>
                        {t('overlay.grid')}
                    </HudToggleChip>
                    <HudToggleChip active={view.mechanics} onClick={() => onView({ mechanics: !view.mechanics })}>
                        {t('mechanics.show')}
                    </HudToggleChip>
                </div>
                {view.mechanics && <MechanicsLegend />}
            </section>
        </div>
    );
}

export function BattleTerrainSurface({
    owner,
    ensureOwner,
    initial,
    mapName,
    getSaveBase,
    onClose,
}: SurfaceProps) {
    const { grid, map } = initial;

    const [override, setOverride] = useState<CellOverride | null>(null);

    const [view, setView] = useState<OverlayView>({ grid: true, mechanics: false });

    const [overrideHolder] = useState<{ value: CellOverride | null }>(() => ({ value: null }));

    // a bake alone changes the map too, and the page has to read it again
    const changed = useRef(initial.bakePending);

    const t = useTranslations('terrainEntry.limits');

    const notify = useNotify();

    const onLimit = useCallback((kind: keyof typeof LIMITS) => void notify(t(kind, { max: LIMITS[kind] })), [notify, t]);

    const extraTools = useMemo(
        () => battleTools({ grid, override: overrideHolder, newId: () => crypto.randomUUID(), onLimit }),
        [grid, overrideHolder, onLimit]
    );

    const mount: TerrainEditorMount = {
        mapName,
        extraTools,
        ensureOwner,
        startDirty: initial.startDirty,
        bakePending: initial.bakePending,
        sceneVersion: initial.sceneVersion,
        overlay: (api) => (
            <BattleOverlay
                scene={api.scene}
                masks={api.maskSet}
                grid={grid}
                showGrid={view.grid}
                showMechanics={view.mechanics}
            />
        ),
        toolPanel: (api) => (
            <BattlePanels
                api={api}
                view={view}
                onView={(next) => setView((v) => ({ ...v, ...next }))}
                override={override}
                onOverride={(value) => {
                    overrideHolder.value = value;
                    setOverride(value);
                }}
            />
        ),
        battleSave: async ({ scene: current, masks: currentMasks, overwrite }) => {
            const fresh = await getSaveBase();

            if (!fresh) return undefined;

            const save = terrainSaveBase({
                fresh,
                scene: current,
                opened: { version: map.version, own: map.own || changed.current },
                overwrite,
            });

            return buildBattleTerrainSave({ save, scene: current, masks: currentMasks });
        },
        onSaved: () => {
            changed.current = true;
        },
    };

    return (
        <TerrainEditor
            owner={owner}
            mode="battle"
            initialScene={initial.scene}
            initialMasks={initial.masks}
            mount={mount}
            onClose={() => onClose(changed.current)}
        />
    );
}

function OpeningScreen({ failed, onRetry, onClose }: { failed: boolean; onRetry(): void; onClose(): void }) {
    const t = useTranslations('terrain');

    return (
        <FullscreenOverlay
            label={t('editor.title')}
            modal
            className="z-50 flex flex-col items-center justify-center gap-4 bg-hud-page p-6"
        >
            {failed ? (
                <ErrorState error={new Error(t('battle.loadFailed'))} onRetry={onRetry} className="w-full max-w-md" />
            ) : (
                <p role="status" className="text-sm text-hud-muted">
                    {t('battle.loading')}
                </p>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
                {t('editor.close')}
            </Button>
        </FullscreenOverlay>
    );
}

function EditorSession({ campaignId, mapId, mapName, generated, getSaveBase, onClose }: BattleTerrainEditorProps) {
    const { initial, error, retry } = useBattleTerrainInitial({ campaignId, mapId, generated });

    if (!initial)
        return createPortal(
            <OpeningScreen failed={error} onRetry={retry} onClose={() => onClose(false)} />,
            document.body
        );

    return (
        <BattleTerrainSurface
            owner={{ kind: 'battle', campaignId, mapId }}
            initial={initial}
            mapName={mapName}
            getSaveBase={getSaveBase}
            onClose={onClose}
        />
    );
}

/** One session per map and source: the editor keeps its opening scene in state, so switching either remounts it. */
export function BattleTerrainEditor(props: BattleTerrainEditorProps) {
    return <EditorSession key={`${props.mapId}:${props.generated ? 'generated' : 'stored'}`} {...props} />;
}
