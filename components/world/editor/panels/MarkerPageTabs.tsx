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
import { DmMarkerNotes } from './DmMarkerNotes';
import { QuietDeleteButton } from './WorldPanelHeader';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
    WORLD_DM_NOTE_MAX,
    WORLD_MARKER_DESCRIPTION_MAX,
    WORLD_NAME_MAX,
} from '@/lib/constants/world';
import type { WorldMarker } from '@/types/world';

export function MarkerNotesTab({ marker }: { marker: WorldMarker }) {
    const { detail } = useWorldEditorContext();

    const t = useTranslations('world');

    const m = useEditorMarkerFields(marker);

    return (
        <div>
            <HudSection title={t('editor.forDm')}>
                <div className="space-y-3">
                    <Label variant="plain" className="block space-y-1 text-sm">
                        {t('editor.dmNote')}
                        <Textarea
                            value={m.note}
                            maxLength={WORLD_DM_NOTE_MAX}
                            onChange={(e) => m.setNote(e.target.value)}
                            onBlur={m.commitNote}
                        />
                    </Label>
                </div>
            </HudSection>
            {detail ? (
                <HudSection title={t('editor.playerNotes')}>
                    <DmMarkerNotes marker={marker} />
                </HudSection>
            ) : null}
        </div>
    );
}

export function MarkerSettingsTab({ marker }: { marker: WorldMarker }) {
    const { campaignId, detail, maps, editor } = useWorldEditorContext();

    const t = useTranslations('world');

    const tc = useTranslations('common.actions');

    const [creating, setCreating] = useState(false);

    const m = useEditorMarkerFields(marker);

    const layer = detail?.layers?.find((l) => l.id === marker.layerId);

    const child = marker.childMapId
        ? maps.find((x) => x.id === marker.childMapId)
        : undefined;

    return (
        <div>
            <HudSection title={t('editor.basic')}>
                <div className="space-y-3">
                    <LabeledInput
                        label={t('name')}
                        maxLength={WORLD_NAME_MAX}
                        value={m.name}
                        onChange={(e) => m.setName(e.target.value)}
                        onBlur={m.commitName}
                    />
                    <Label variant="plain" className="block space-y-1 text-sm">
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
                    <div className="text-sm">
                        <MarkerStyleFields
                            marker={marker}
                            layer={layer}
                            form={m}
                        />
                    </div>
                    {marker.kind === 'zone' ? (
                        <Button
                            type="button"
                            variant={m.redrawing ? 'default' : 'outline'}
                            onClick={() =>
                                m.redraw(m.redrawing ? null : marker.id)
                            }
                            className="w-full gap-2"
                        >
                            <PenLine className="size-4" />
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
                        className="flex items-center justify-between gap-3 text-sm"
                    >
                        <span>
                            {t('editor.knownLocation')}
                            <span className="block text-xs text-hud-muted">
                                {t('editor.knownLocationHint')}
                            </span>
                        </span>
                        <Switch
                            checked={marker.alwaysVisible}
                            onCheckedChange={(v) =>
                                void m.save({ alwaysVisible: v })
                            }
                        />
                    </Label>
                </div>
            </HudSection>
            <HudSection title={t('editor.childMap')}>
                {marker.childMapId ? (
                    <div className="space-y-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => m.openMap(marker.childMapId)}
                            className="w-full gap-2"
                        >
                            <MapPinned className="size-4" />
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
                                    variant="outline"
                                    onClick={() => void m.removeMap(child)}
                                    className="w-full gap-2 text-destructive"
                                >
                                    <Trash2 className="size-4" />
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
                        <MapPinned className="size-4" />
                        {t('editor.createChild')}
                    </Button>
                )}
            </HudSection>
            <QuietDeleteButton
                label={tc('delete')}
                onClick={() => void m.remove()}
            />
            <NewWorldMapDialog
                open={creating}
                onOpenChange={setCreating}
                parentMarker={{ id: marker.id, name: marker.name, icon: marker.icon }}
            />
        </div>
    );
}
