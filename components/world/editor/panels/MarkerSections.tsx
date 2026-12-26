'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPinned, PenLine, Trash2 } from 'lucide-react';

import { MarkerLayerField } from '../layers/MarkerLayerField';
import { MarkerIconGrid } from '../maps/MapFieldParts';
import { NewWorldMapDialog } from '../maps/NewWorldMapDialog';
import { MarkerStyleFields } from '../MarkerStyleFields';
import { MoveMapMenu } from '../MoveMapMenu';
import { useEditorMarkerFields } from '../use-editor-fields';
import { useWorldEditorContext } from '../WorldEditorContext';
import { QuietDeleteButton } from './WorldPanelHeader';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
    WORLD_MARKER_DESCRIPTION_MAX,
    WORLD_NAME_MAX,
} from '@/lib/constants/campaign/world';
import type { WorldMarker } from '@/types/campaign/world';

interface SectionProps {
    marker: WorldMarker;
}

export function MarkerBasicSection({ marker }: SectionProps) {
    const { detail } = useWorldEditorContext();

    const t = useTranslations('world');

    const m = useEditorMarkerFields(marker, ['name', 'description']);

    const layer = detail?.layers?.find((l) => l.id === marker.layerId);

    return (
        <HudSection title={t('editor.basic')}>
            <div className="space-y-4">
                <LabeledInput
                    label={t('name')}
                    maxLength={WORLD_NAME_MAX}
                    value={m.name}
                    onChange={(e) => m.setName(e.target.value)}
                    onBlur={m.commitName}
                />
                <Label variant="plain" className="block space-y-1.5 text-base">
                    {t('editor.description')}
                    <Textarea
                        value={m.description}
                        maxLength={WORLD_MARKER_DESCRIPTION_MAX}
                        onChange={(e) => m.setDescription(e.target.value)}
                        onBlur={m.commitDescription}
                    />
                </Label>
                {marker.kind === 'point' ? (
                    <MarkerIconGrid
                        aria-label={t('editor.icon')}
                        value={marker.icon}
                        cellClassName="h-11"
                        onPick={(icon) => void m.save({ icon })}
                    />
                ) : null}
                <MarkerStyleFields
                    marker={marker}
                    layer={layer}
                    form={m}
                />
                {marker.kind === 'zone' ? (
                    <Button
                        type="button"
                        variant={m.redrawing ? 'default' : 'outline'}
                        onClick={() =>
                            m.redraw(m.redrawing ? null : marker.id)
                        }
                        className="w-full gap-2"
                    >
                        <PenLine aria-hidden className="size-5" />
                        {m.redrawing
                            ? t('editor.drawNewZone')
                            : t('editor.redrawZone')}
                    </Button>
                ) : null}
                <MarkerLayerField
                    value={marker.layerId}
                    onChange={(id) => void m.setLayer(id)}
                />
                <Label
                    variant="plain"
                    className="flex min-h-11 items-center justify-between gap-3 text-base"
                >
                    <span>
                        {t('editor.knownLocation')}
                        <span className="block text-sm text-hud-muted">
                            {t('editor.knownLocationHint')}
                        </span>
                    </span>
                    <Switch
                        size="lg"
                        checked={marker.alwaysVisible}
                        onCheckedChange={(v) =>
                            void m.save({ alwaysVisible: v })
                        }
                    />
                </Label>
            </div>
        </HudSection>
    );
}

export function MarkerChildMapSection({ marker }: SectionProps) {
    const { campaignId, maps, editor } = useWorldEditorContext();

    const t = useTranslations('world');

    const [creating, setCreating] = useState(false);

    const m = useEditorMarkerFields(marker);

    const child = marker.childMapId
        ? maps.find((x) => x.id === marker.childMapId)
        : undefined;

    return (
        <>
            <HudSection title={t('editor.childMap')}>
                {marker.childMapId ? (
                    <div className="space-y-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => m.openMap(marker.childMapId)}
                            className="w-full gap-2"
                        >
                            <MapPinned aria-hidden className="size-5" />
                            {t('editor.openChild')}
                        </Button>
                        {child ? (
                            <>
                                <MoveMapMenu
                                    campaignId={campaignId}
                                    map={child}
                                    maps={maps}
                                    onMove={(parentMarkerId) =>
                                        void editor.map.move.mutateOk({
                                            id: child.id,
                                            parentMarkerId,
                                        })
                                    }
                                />
                                <Button
                                    type="button"
                                    variant="destructive"
                                    onClick={() => void m.removeMap(child)}
                                    className="w-full gap-2"
                                >
                                    <Trash2 aria-hidden className="size-5" />
                                    {t('editor.deleteMap')}
                                </Button>
                            </>
                        ) : null}
                    </div>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreating(true)}
                        className="w-full gap-2"
                    >
                        <MapPinned aria-hidden className="size-5" />
                        {t('editor.createChild')}
                    </Button>
                )}
            </HudSection>
            <NewWorldMapDialog
                open={creating}
                onOpenChange={setCreating}
                parentMarker={{ id: marker.id, name: marker.name, icon: marker.icon }}
            />
        </>
    );
}

export function MarkerDeleteButton({ marker }: SectionProps) {
    const tc = useTranslations('common.actions');

    const m = useEditorMarkerFields(marker);

    return (
        <QuietDeleteButton
            label={tc('delete')}
            onClick={() => void m.remove()}
        />
    );
}
