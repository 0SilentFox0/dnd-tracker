'use client';

import { useTranslations } from 'next-intl';

import { AmbientControls } from './AmbientControls';
import { ArtToolBar } from './ArtToolBar';
import { FloorMaterialPicker } from './FloorMaterialPicker';
import { LightControls } from './LightControls';
import { OpeningOptions } from './OpeningOptions';
import { StampControls } from './StampControls';
import { StampPalette } from './StampPalette';
import { WallMaterialPicker } from './WallMaterialPicker';

import { GeneratorPanel } from '@/components/battle/map/panels/generator/GeneratorPanel';
import { HudSegmented, HudToggleChip } from '@/components/hud';
import {
    type BattleTerrainHost,
    BattleTerrainLauncher,
} from '@/components/terrain/battle/BattleTerrainLauncher';
import { Button } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import { FLOOR_TOOLS } from '@/lib/constants/map-art/lights';
import { BLOCKED_MATERIALS } from '@/lib/constants/map-art/materials';
import {
    type EditorGenerator,
    isStampTool,
    useDeleteMapArt,
    type useMapArtEditor,
    type useMapArtSave,
} from '@/lib/hooks/battle-maps';
import { useConfirm, useScrollIntoViewOnChange } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/use-translator';

type Art = ReturnType<typeof useMapArtEditor>;

type ArtSave = ReturnType<typeof useMapArtSave>;

const SECTION = 'space-y-3 rounded-lg border border-hud-rule bg-black/20 p-3';

const HEADING = 'hud-label';

const NO_ART = {
    scene: null,
    sceneVersion: 0,
    bakedSceneVersion: null,
    bakedUrl: null,
    bakedAt: null,
};

function BlockedMaterialPicker({ materials }: { materials: Art['materials'] }) {
    const t = useTranslations('maps.editor.art');

    const tm = useTranslator('maps');

    const options = [
        { id: null, label: t('blockedMaterials.none') },
        ...BLOCKED_MATERIALS.map(({ id }) => ({
            id,
            label: tm(`editor.art.blockedMaterials.${id}`),
        })),
    ];

    return (
        <div className="flex flex-wrap gap-1.5">
            {options.map(({ id, label }) => (
                <HudToggleChip
                    key={label}
                    active={materials.blocked === id}
                    onClick={() => materials.set({ blocked: id })}
                >
                    {label}
                </HudToggleChip>
            ))}
        </div>
    );
}

function BakeStatus({ save }: { save: ArtSave }) {
    const t = useTranslations('maps.editor.art');

    const { needsBake, lastBake } = save;

    return (
        <div className="space-y-1 text-xs" aria-live="polite">
            {needsBake && <p className="text-hud-muted">{t('bakeStale')}</p>}
            {lastBake && (
                <p className="text-hud-muted">
                    {t('bakeDone', {
                        seconds: (lastBake.ms / 1000).toFixed(1),
                        px: lastBake.cellPx,
                    })}
                </p>
            )}
        </div>
    );
}

function GeneratorLauncher({ onOpen }: { onOpen: () => void }) {
    const t = useTranslations('maps.generator');

    return (
        <section className={SECTION}>
            <Button type="button" size="sm" variant="outline" onClick={onOpen}>
                {t('open')}
            </Button>
        </section>
    );
}

export function ArtPanel({
    art,
    artSave,
    generator,
    ids,
    terrain,
}: {
    art: Art;
    artSave: ArtSave;
    generator: EditorGenerator;
    ids: { campaignId: string; mapId: string };
    terrain?: BattleTerrainHost;
}) {
    const t = useTranslations('maps.editor.art');

    const tg = useTranslations('maps.generator');

    const confirm = useConfirm();

    const detach = useDeleteMapArt(ids.campaignId, ids.mapId);

    const ts = useTranslations('maps.editor.stamps');

    const { tool, materials } = art;

    const settingsRef = useScrollIntoViewOnChange(tool);

    if (generator.open)
        return (
            <GeneratorPanel
                generator={generator.generator}
                accept={{
                    label: tg('apply'),
                    pending: false,
                    onAccept: () => void generator.apply(),
                }}
                onCancel={() => generator.setOpen(false)}
            />
        );

    const launcher = (
        <GeneratorLauncher onOpen={() => generator.setOpen(true)} />
    );

    const terrainLauncher = (convert: boolean) =>
        terrain && (
            <section className={SECTION}>
                <BattleTerrainLauncher
                    campaignId={ids.campaignId}
                    mapId={ids.mapId}
                    host={terrain}
                    convert={convert}
                />
            </section>
        );

    if (terrain?.owned) return <div className="space-y-4">{terrainLauncher(false)}</div>;

    if (!art.active)
        return (
            <div className="space-y-4">
                {terrainLauncher(false)}
                <div className={SECTION}>
                    <p className="text-xs leading-relaxed text-hud-muted">
                        {t('intro')}
                    </p>
                    <Button type="button" size="sm" onClick={art.start}>
                        {t('start')}
                    </Button>
                </div>
                {launcher}
            </div>
        );

    const onDetach = async () => {
        const ok = await confirm({
            title: t('confirmDetach.title'),
            description: t('confirmDetach.body'),
            destructive: true,
        });

        if (!ok) return;

        await detach.mutateAsync();
        art.reset(NO_ART);
    };

    return (
        <div className="space-y-4">
            {terrainLauncher(true)}
            {launcher}
            <section className={SECTION}>
                <Disclosure
                    summary={<span className={HEADING}>{t('ambient')}</span>}
                    className="border-b-0"
                    triggerClassName="py-1"
                    contentClassName="pt-3"
                >
                    <AmbientControls art={art} />
                </Disclosure>
            </section>
            <section className={SECTION}>
                <h3 className={HEADING}>{t('tools')}</h3>
                <ArtToolBar art={art} />
            </section>
            <div
                ref={settingsRef}
                className="scroll-mt-14 scroll-mb-24 space-y-4 empty:hidden"
            >
                {tool &&
                    FLOOR_TOOLS.includes(tool) &&
                    tool !== 'floor-erase' && (
                        <section className={SECTION}>
                            <h3 className={HEADING}>{t('floorMaterial')}</h3>
                            <FloorMaterialPicker
                                selected={materials.floor}
                                onSelect={(floor) => materials.set({ floor })}
                            />
                        </section>
                    )}
                {(tool === 'wall' || tool === 'room') && (
                    <section className={SECTION}>
                        <h3 className={HEADING}>{t('wallMaterialTitle')}</h3>
                        <WallMaterialPicker
                            selected={materials.wall}
                            onSelect={(wall) => materials.set({ wall })}
                        />
                    </section>
                )}
                {tool === 'opening' && (
                    <section className={SECTION}>
                        <OpeningOptions materials={materials} />
                    </section>
                )}
                {tool === 'blocked' && (
                    <section className={SECTION}>
                        <Label className="text-xs">
                            {t('blockedMaterial')}
                        </Label>
                        <BlockedMaterialPicker materials={materials} />
                    </section>
                )}
                {tool === 'light' && (
                    <section className={SECTION}>
                        <h3 className={HEADING}>{t('lights')}</h3>
                        <LightControls art={art} />
                    </section>
                )}
                {isStampTool(tool) && (
                    <section className={SECTION}>
                        <h3 className={HEADING}>{ts('tool')}</h3>
                        <HudSegmented
                            id="art-stamp-mode"
                            label={ts('tool')}
                            value={tool}
                            options={[
                                { value: 'stamp', label: t('stampPlace') },
                                { value: 'stamp-select', label: ts('select') },
                            ]}
                            onValueChange={(next) => {
                                art.clearNotice();
                                art.setTool(next);
                            }}
                        />
                        {tool === 'stamp' && (
                            <StampPalette
                                selected={art.stamps.asset}
                                onSelect={art.stamps.setAsset}
                            />
                        )}
                        <StampControls
                            api={art.stamps}
                            selected={art.scene?.stamps.find(
                                (s) => s.id === art.stamps.selectedId
                            )}
                        />
                    </section>
                )}
            </div>
            <div
                className="sticky bottom-0 z-10 bg-hud-panel pt-1"
                data-testid="art-actions"
            >
                <section className={SECTION}>
                    <BakeStatus save={artSave} />
                    <div className="flex flex-wrap gap-2">
                        <span title={t('bakeHint')}>
                            <Button
                                type="button"
                                size="sm"
                                disabled={
                                    !artSave.needsBake || artSave.isSaving
                                }
                                onClick={() => artSave.save({ bake: true })}
                            >
                                {t('bake')}
                            </Button>
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={detach.isPending}
                            onClick={onDetach}
                        >
                            {t('detach')}
                        </Button>
                    </div>
                </section>
            </div>
        </div>
    );
}
