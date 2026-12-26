'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Crosshair, Dices, ImageUp, LayoutGrid, Map as MapIcon, Paintbrush } from 'lucide-react';

import {
    QuietDeleteButton,
    WorldPanelHeader,
} from '../panels/WorldPanelHeader';
import { useEditorMapFields } from '../use-editor-fields';
import { useWorldEditorContext } from '../WorldEditorContext';
import { ChildMapList, ImageFileInput, RadiusRange } from './MapFieldParts';
import { NestedMapModeToggle } from './NestedMapModeToggle';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Switch } from '@/components/ui/switch';
import { WORLD_NAME_MAX } from '@/lib/constants/campaign/world';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import { useNestedEntryMode, useTerrainEntryHost } from '@/lib/hooks/terrain-location';
import { useWorldMap } from '@/lib/hooks/world';
import type { WorldMapDetail } from '@/types/campaign/world';

export function WorldMapSettings() {
    const { detail } = useWorldEditorContext();

    return detail ? <MapForm detail={detail} /> : null;
}

function MapImageSection({
    detail,
    replaceImage,
}: {
    detail: WorldMapDetail;
    replaceImage(file: File): Promise<void>;
}) {
    const t = useTranslations('world');

    const tNew = useTranslations('worldEditor.newMap');

    const tWorld = useTranslations('terrain.world.entry');

    const tLocation = useTranslations('terrain.location.entry');

    const fileInput = useRef<HTMLInputElement>(null);

    const { campaignId } = useWorldEditorContext();

    const { map } = detail;

    const nested = !!map.parentMapId;

    const host = useTerrainEntryHost();

    const parent = useWorldMap(campaignId, map.parentMapId, { refetchOnMount: false });

    const parentIcon = parent.data?.markers.find((mk) => mk.id === map.parentMarkerId)?.icon;

    const entry = useNestedEntryMode({ campaignId, nested, mapId: map.id, parentIcon });

    const tt = entry.mode === 'location' ? tLocation : tWorld;

    const startEntry = (kind: 'paint' | 'generate') =>
        host.start(
            {
                nested,
                mode: entry.mode,
                campaignId,
                mapId: map.id,
                name: map.name,
                mapSize: { width: map.width, height: map.height },
                defaultName: tNew('title'),
            },
            kind
        );

    return (
        <HudSection
            title={t('editor.image')}
            action={
                <p className="text-sm text-hud-muted">
                    {map.width}×{map.height} px
                </p>
            }
        >
            <div className="space-y-3">
                {entry.showToggle && (
                    <NestedMapModeToggle
                        id="world-map-mode"
                        value={entry.mode}
                        onChange={entry.setMode}
                    />
                )}
                <div className="flex flex-wrap gap-2.5" data-tour="world.paint">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInput.current?.click()}
                        className="basis-full"
                    >
                        <ImageUp aria-hidden className="size-5" />
                        {t('editor.replaceImage')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={host.active}
                        onClick={() => startEntry('paint')}
                        className="flex-auto"
                    >
                        <Paintbrush aria-hidden className="size-5" />
                        {tt('paint')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={host.active}
                        onClick={() => startEntry('generate')}
                        className="flex-auto"
                    >
                        <Dices aria-hidden className="size-5" />
                        {tt('generate')}
                    </Button>
                </div>
            </div>
            <ImageFileInput
                inputRef={fileInput}
                onFile={(file) => void replaceImage(file)}
            />
        </HudSection>
    );
}

function MapForm({ detail }: { detail: WorldMapDetail }) {
    const t = useTranslations('world');

    const tLayout = useTranslations('worldInterface');

    const { campaignId } = useWorldEditorContext();

    const m = useEditorMapFields(detail);

    const sheet = !useMediaQuery(DESKTOP_QUERY);

    const placing = m.tool === 'entry';

    return (
        <div className="world-settings">
            <WorldPanelHeader
                badge={
                    <MapIcon
                        className="size-6 text-[var(--palette-primary-foreground,#2a1d05)]"
                        aria-hidden
                    />
                }
                title={m.map.name}
                hideTitle={sheet}
                subtitle={
                    m.map.parentMapId ? t('mapKind.nested') : t('mapKind.root')
                }
            />
            <HudSection title={t('editor.basic')}>
                <LabeledInput
                    label={t('name')}
                    maxLength={WORLD_NAME_MAX}
                    value={m.name}
                    onChange={(e) => m.setName(e.target.value)}
                    onBlur={m.commitName}
                />
            </HudSection>
            <HudSection title={t('editor.fog')}>
                <div className="space-y-2">
                    <Label
                        variant="plain"
                        className="flex min-h-11 items-center justify-between gap-3 text-base"
                    >
                        {t('editor.fogHide')}
                        <Switch
                            size="lg"
                            checked={m.map.fogEnabled}
                            onCheckedChange={(v) =>
                                void m.save({ fogEnabled: v })
                            }
                        />
                    </Label>
                    <Label
                        variant="plain"
                        className="flex flex-wrap items-center gap-x-3 text-base"
                    >
                        <span className="flex-1">{t('editor.radiusView')}</span>
                        <span className="text-lg text-hud-accent-fg tabular-nums">
                            {Math.round(m.radius * 100)}%
                        </span>
                        <RadiusRange
                            className="basis-full"
                            radius={m.radius}
                            fill={m.fill}
                            setRadius={m.setRadius}
                            commit={m.commitRadius}
                        />
                    </Label>
                </div>
            </HudSection>
            <HudSection title={t('editor.entry')}>
                <Button
                    type="button"
                    variant={placing ? 'default' : 'outline'}
                    onClick={() => m.setTool(placing ? 'select' : 'entry')}
                    className="w-full"
                >
                    <Crosshair aria-hidden className="size-5" />
                    {placing ? t('editor.entryPlacing') : t('editor.entrySet')}
                </Button>
            </HudSection>
            <HudSection
                title={t('editor.children', { count: m.children.length })}
            >
                <ChildMapList maps={m.children} onOpen={m.openMap} limit={3} />
            </HudSection>
            <MapImageSection detail={detail} replaceImage={m.replaceImage} />
            <Button asChild variant="outline" className="w-full">
                <Link href={`/campaigns/${campaignId}/dm/world/interface`}>
                    <LayoutGrid aria-hidden className="size-5" />
                    {tLayout('link')}
                </Link>
            </Button>
            <QuietDeleteButton
                label={t('editor.deleteMapAll')}
                onClick={() => void m.remove()}
            />
        </div>
    );
}
