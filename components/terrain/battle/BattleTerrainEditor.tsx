'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { battleTools } from './battle-tools';
import { CellOverridePanel } from './CellOverridePanel';
import { MechanicsPreview } from './MechanicsPreview';

import { HudToggleChip } from '@/components/hud';
import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { AMBIENT_TINTS } from '@/lib/constants/map-art/lights';
import { type TerrainEditorApi, useBattleTerrainInitial } from '@/lib/hooks/terrain';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import type { CellOverride } from '@/lib/utils/terrain/battle-edit';
import { buildBattleTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import type { GridKind } from '@/types/battle-grid';

interface BattleTerrainEditorProps {
    campaignId: string;
    mapId: string;
    dims: { cols: number; rows: number; grid: GridKind };
    /** Reads the map draft with the freshest `expectedVersion` at save time. */
    getSaveBase(): BattleMapSaveInput | undefined;
    onClose(saved: boolean): void;
}

function BattlePanels({
    api,
    grid,
    override,
    onOverride,
}: {
    api: TerrainEditorApi;
    grid: GridKind;
    override: CellOverride | null;
    onOverride(value: CellOverride | null): void;
}) {
    const t = useTranslations('terrain.battle');

    const [showMechanics, setShowMechanics] = useState(false);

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
                <HudToggleChip active={showMechanics} onClick={() => setShowMechanics((v) => !v)}>
                    {t('mechanics.show')}
                </HudToggleChip>
                {showMechanics && <MechanicsPreview scene={api.scene} masks={api.maskSet} grid={grid} />}
            </section>
        </div>
    );
}

export function BattleTerrainEditor({ campaignId, mapId, dims, getSaveBase, onClose }: BattleTerrainEditorProps) {
    const t = useTranslations('terrain.battle');

    const initial = useBattleTerrainInitial(campaignId, mapId, dims);

    const [override, setOverride] = useState<CellOverride | null>(null);

    const [overrideHolder] = useState<{ value: CellOverride | null }>(() => ({ value: null }));

    const saved = useRef(false);

    const { grid } = dims;

    const extraTools = useMemo(
        () => battleTools({ grid, override: overrideHolder, newId: () => crypto.randomUUID() }),
        [grid, overrideHolder]
    );

    const mount: TerrainEditorMount = {
        extraTools,
        panels: (api) => (
            <BattlePanels
                api={api}
                grid={grid}
                override={override}
                onOverride={(value) => {
                    overrideHolder.value = value;
                    setOverride(value);
                }}
            />
        ),
        battleSave: ({ scene, masks }) => {
            const base = getSaveBase();

            return base ? buildBattleTerrainSave({ save: base, scene, masks }) : undefined;
        },
        onSaved: () => {
            saved.current = true;
        },
    };

    if (initial.error)
        return (
            <p role="alert" className="p-3 text-sm text-hud-crimson-fg">
                {t('loadFailed')}
            </p>
        );

    if (!initial.ready || !initial.scene) return <p className="p-3 text-sm text-hud-muted">{t('loading')}</p>;

    return (
        <TerrainEditor
            owner={{ kind: 'battle', campaignId, mapId }}
            mode="battle"
            initialScene={initial.scene}
            initialMasks={initial.masks}
            mount={mount}
            onClose={() => onClose(saved.current)}
        />
    );
}
