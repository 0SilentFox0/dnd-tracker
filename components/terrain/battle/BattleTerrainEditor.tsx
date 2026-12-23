'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { battleTools } from './battle-tools';
import { BattleOverlay, MechanicsLegend } from './BattleOverlay';
import { CellOverridePanel } from './CellOverridePanel';

import { HudToggleChip } from '@/components/hud';
import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { AMBIENT_TINTS } from '@/lib/constants/map-art/lights';
import { type BattleTerrainInitial, type TerrainEditorApi, useBattleTerrainInitial } from '@/lib/hooks/terrain';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import type { CellOverride } from '@/lib/utils/terrain/battle-edit';
import { buildBattleTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { GridKind } from '@/types/battle-grid';
import type { TerrainOwnerRef, TerrainScene } from '@/types/terrain';

interface SurfaceProps {
    owner?: TerrainOwnerRef;
    ensureOwner?: () => Promise<TerrainOwnerRef>;
    initial: BattleTerrainInitial & { startDirty?: boolean };
    grid: GridKind;
    /** Reads the server copy of the map (freshest `expectedVersion`) at save time. */
    getSaveBase(): Promise<BattleMapSaveInput | undefined>;
    onClose(saved: boolean): void;
}

interface BattleTerrainEditorProps {
    campaignId: string;
    mapId: string;
    dims: { cols: number; rows: number; grid: GridKind };
    getSaveBase(): Promise<BattleMapSaveInput | undefined>;
    /** Opens this generated scene instead of the stored one, savable at once. */
    generated?: { scene: TerrainScene; masks: MaskSet };
    onClose(saved: boolean): void;
}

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
    grid,
    getSaveBase,
    onClose,
}: SurfaceProps) {
    const [override, setOverride] = useState<CellOverride | null>(null);

    const [view, setView] = useState<OverlayView>({ grid: true, mechanics: false });

    const [overrideHolder] = useState<{ value: CellOverride | null }>(() => ({ value: null }));

    const saved = useRef(false);

    const extraTools = useMemo(
        () => battleTools({ grid, override: overrideHolder, newId: () => crypto.randomUUID() }),
        [grid, overrideHolder]
    );

    const mount: TerrainEditorMount = {
        extraTools,
        ensureOwner,
        startDirty: initial.startDirty,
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
        battleSave: async ({ scene: current, masks: currentMasks }) => {
            const base = await getSaveBase();

            return base ? buildBattleTerrainSave({ save: base, scene: current, masks: currentMasks }) : undefined;
        },
        onSaved: () => {
            saved.current = true;
        },
    };

    return (
        <TerrainEditor
            owner={owner}
            mode="battle"
            initialScene={initial.scene}
            initialMasks={initial.masks}
            mount={mount}
            onClose={() => onClose(saved.current)}
        />
    );
}

function EditorSession({ campaignId, mapId, dims, generated, getSaveBase, onClose }: BattleTerrainEditorProps) {
    const t = useTranslations('terrain.battle');

    const { initial, error } = useBattleTerrainInitial({ campaignId, mapId, dims, generated });

    if (initial)
        return (
            <BattleTerrainSurface
                owner={{ kind: 'battle', campaignId, mapId }}
                initial={{ ...initial, startDirty: !!generated }}
                grid={dims.grid}
                getSaveBase={getSaveBase}
                onClose={onClose}
            />
        );

    if (error)
        return (
            <p role="alert" className="p-3 text-sm text-hud-crimson-fg">
                {t('loadFailed')}
            </p>
        );

    return <p className="p-3 text-sm text-hud-muted">{t('loading')}</p>;
}

/** One session per map and source: the editor keeps its opening scene in state, so switching either remounts it. */
export function BattleTerrainEditor(props: BattleTerrainEditorProps) {
    return <EditorSession key={`${props.mapId}:${props.generated ? 'generated' : 'stored'}`} {...props} />;
}
