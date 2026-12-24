'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { AmbientControls } from './AmbientControls';
import { ArtActions } from './ArtActions';
import { ArtSection } from './ArtSection';
import { ArtToolBar } from './ArtToolBar';
import { ArtToolSettings } from './ArtToolSettings';
import { WaterPanel } from './WaterPanel';

import { GeneratorPanel } from '@/components/battle/map/panels/generator/GeneratorPanel';
import { HudSegmented } from '@/components/hud';
import { BattleTerrainLauncher } from '@/components/terrain/battle/BattleTerrainLauncher';
import { Button } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import {
    type EditorGenerator,
    type TerrainEntry,
    useDetachMapArt,
    type useMapArtEditor,
    type useMapArtSave,
} from '@/lib/hooks/battle-maps';

export function ArtPanel({
    art,
    artSave,
    generator,
    terrain,
    ids,
}: {
    art: ReturnType<typeof useMapArtEditor>;
    artSave: ReturnType<typeof useMapArtSave>;
    generator: EditorGenerator;
    terrain: TerrainEntry;
    ids: { campaignId: string; mapId: string };
}) {
    const t = useTranslations('maps.editor.art');

    const tg = useTranslations('maps.generator');

    const detaching = useDetachMapArt(art, ids);

    const tTerrain = useTranslations('terrainEntry');

    const [tab, setTab] = useState<'tools' | 'water'>('tools');

    const painter = (
        <ArtSection title={tTerrain('title')}>
            <BattleTerrainLauncher entry={terrain} />
        </ArtSection>
    );

    // the server refuses art for a map with painted terrain
    if (terrain.owned) return painter;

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
        <ArtSection>
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => generator.setOpen(true)}
            >
                {tg('open')}
            </Button>
        </ArtSection>
    );

    if (!art.active)
        return (
            <div className="space-y-4">
                {painter}
                <ArtSection as="div">
                    <p className="text-xs leading-relaxed text-hud-muted">
                        {t('intro')}
                    </p>
                    <Button type="button" size="sm" onClick={art.start}>
                        {t('start')}
                    </Button>
                </ArtSection>
                {launcher}
            </div>
        );

    return (
        <div className="space-y-4">
            {painter}
            {launcher}
            <ArtSection>
                <Disclosure
                    summary={<span className="hud-label">{t('ambient')}</span>}
                    className="border-b-0"
                    triggerClassName="py-1"
                    contentClassName="pt-3"
                >
                    <AmbientControls art={art} />
                </Disclosure>
            </ArtSection>
            <HudSegmented
                id="art-panel-tab"
                label={t('tabs.label')}
                value={tab}
                options={[
                    { value: 'tools', label: t('tabs.tools') },
                    { value: 'water', label: t('tabs.water') },
                ]}
                onValueChange={setTab}
            />
            {tab === 'water' ? (
                <WaterPanel art={art} />
            ) : (
                <>
                    <ArtSection title={t('tools')}>
                        <ArtToolBar art={art} />
                    </ArtSection>
                    <ArtToolSettings art={art} />
                </>
            )}
            <ArtActions save={artSave} detaching={detaching} />
        </div>
    );
}
