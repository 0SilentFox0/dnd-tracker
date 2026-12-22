'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Crosshair, Dices, ImageUp, Map as MapIcon, Paintbrush } from 'lucide-react';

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
import { WORLD_NAME_MAX } from '@/lib/constants/world';
import { useNestedEntryMode, useTerrainEntryHost } from '@/lib/hooks/terrain-location';
import { useWorldMap } from '@/lib/hooks/world';
import type { WorldMapDetail } from '@/types/world';

export function WorldMapSettings() {
    const { detail } = useWorldEditorContext();

    return detail ? <MapForm detail={detail} /> : null;
}

function MapForm({ detail }: { detail: WorldMapDetail }) {
    const t = useTranslations('world');

    const fileInput = useRef<HTMLInputElement>(null);

    const m = useEditorMapFields(detail);

    const { campaignId } = useWorldEditorContext();

    const nested = !!detail.map.parentMapId;

    const tWorld = useTranslations('terrain.world.entry');

    const tLocation = useTranslations('terrain.location.entry');

    const host = useTerrainEntryHost();

    const parent = useWorldMap(campaignId, detail.map.parentMapId, { refetchOnMount: false });

    const parentIcon = parent.data?.markers.find((mk) => mk.id === detail.map.parentMarkerId)?.icon;

    const entry = useNestedEntryMode({ campaignId, nested, mapId: detail.map.id, parentIcon });

    const tt = entry.mode === 'location' ? tLocation : tWorld;

    const startEntry = (kind: 'paint' | 'generate') =>
        host.start(
            {
                nested,
                mode: entry.mode,
                campaignId,
                mapId: detail.map.id,
                name: detail.map.name,
                mapSize: { width: detail.map.width, height: detail.map.height },
                defaultName: t('newMap.title'),
            },
            kind
        );

    return (
        <div>
            <WorldPanelHeader
                badge={
                    <MapIcon
                        className="size-5 text-[var(--palette-primary-foreground,#2a1d05)]"
                        aria-hidden
                    />
                }
                title={m.map.name}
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
                <div className="space-y-1">
                    <Label
                        variant="plain"
                        className="flex items-center justify-between gap-3 text-sm"
                    >
                        {t('editor.fogHide')}
                        <Switch
                            checked={m.map.fogEnabled}
                            onCheckedChange={(v) =>
                                void m.save({ fogEnabled: v })
                            }
                        />
                    </Label>
                    <Label
                        variant="plain"
                        className="grid grid-cols-[auto_1fr_auto] items-center gap-3 text-sm"
                    >
                        {t('editor.radiusView')}
                        <RadiusRange
                            radius={m.radius}
                            fill={m.fill}
                            setRadius={m.setRadius}
                            commit={m.commitRadius}
                        />
                        <span className="font-mono text-hud-ink">
                            {Math.round(m.radius * 100)}%
                        </span>
                    </Label>
                </div>
            </HudSection>
            <HudSection
                title={t('editor.entry')}
                action={
                    <Button
                        type="button"
                        size="sm"
                        variant={m.tool === 'entry' ? 'default' : 'outline'}
                        onClick={() =>
                            m.setTool(m.tool === 'entry' ? 'select' : 'entry')
                        }
                        className="gap-1.5"
                    >
                        <Crosshair className="size-4" />
                        {m.tool === 'entry'
                            ? t('editor.entryPlacing')
                            : t('editor.entrySet')}
                    </Button>
                }
            >
                {null}
            </HudSection>
            <HudSection
                title={t('editor.children', { count: m.children.length })}
            >
                <ChildMapList
                    maps={m.children}
                    onOpen={m.openMap}
                    itemClassName="min-h-7"
                    limit={3}
                />
            </HudSection>
            <HudSection
                title={t('editor.image')}
                action={
                    <p className="text-xs text-hud-muted">
                        {m.map.width}×{m.map.height} px
                    </p>
                }
            >
                <div className="grid grid-cols-3 gap-1.5" data-tour="world.paint">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInput.current?.click()}
                        className="gap-1.5 px-2"
                    >
                        <ImageUp className="size-4" />
                        {t('editor.replaceImage')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={host.active}
                        onClick={() => startEntry('paint')}
                        className="gap-1.5 px-2"
                    >
                        <Paintbrush aria-hidden className="size-4" />
                        {tt('paint')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={host.active}
                        onClick={() => startEntry('generate')}
                        className="gap-1.5 px-2"
                    >
                        <Dices aria-hidden className="size-4" />
                        {tt('generate')}
                    </Button>
                </div>
                <ImageFileInput
                    inputRef={fileInput}
                    onFile={(file) => void m.replaceImage(file)}
                />
                {entry.showToggle && (
                    <NestedMapModeToggle
                        id="world-map-mode"
                        value={entry.mode}
                        onChange={entry.setMode}
                    />
                )}
            </HudSection>
            <QuietDeleteButton
                label={t('editor.deleteMapAll')}
                onClick={() => void m.remove()}
            />
        </div>
    );
}
