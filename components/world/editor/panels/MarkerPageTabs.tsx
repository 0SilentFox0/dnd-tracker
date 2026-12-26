'use client';

import { useTranslations } from 'next-intl';

import { useEditorMarkerFields } from '../use-editor-fields';
import { useWorldEditorContext } from '../WorldEditorContext';
import { DmMarkerNotes } from './DmMarkerNotes';
import {
    MarkerBasicSection,
    MarkerChildMapSection,
    MarkerDeleteButton,
} from './MarkerSections';

import { HudSection } from '@/components/hud/form';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { WORLD_DM_NOTE_MAX } from '@/lib/constants/campaign/world';
import type { WorldMarker } from '@/types/campaign/world';

export function MarkerNotesTab({ marker }: { marker: WorldMarker }) {
    const { detail } = useWorldEditorContext();

    const t = useTranslations('world');

    const m = useEditorMarkerFields(marker, ['note']);

    return (
        <div>
            <HudSection title={t('editor.forDm')}>
                <Label variant="plain" className="block space-y-1.5 text-base">
                    {t('editor.dmNote')}
                    <Textarea
                        value={m.note}
                        maxLength={WORLD_DM_NOTE_MAX}
                        onChange={(e) => m.setNote(e.target.value)}
                        onBlur={m.commitNote}
                    />
                </Label>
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
    return (
        <div className="world-fields">
            <MarkerBasicSection marker={marker} />
            <MarkerChildMapSection marker={marker} />
            <MarkerDeleteButton marker={marker} />
        </div>
    );
}
