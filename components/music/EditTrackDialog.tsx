'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TRACK_TITLE_MAX } from '@/lib/constants/media/music';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { buildTrackPatch, trackToDraft } from '@/lib/utils/audio/track-edit';
import { trackLink } from '@/lib/utils/audio/track-link';
import type { CampaignTrack, UpdateTrackData } from '@/types/media/audio';

const FORM_ID = 'edit-track';

const GROUPS_ID = 'edit-track-groups';

export interface EditTrackDialogProps {
    track: CampaignTrack | null;
    onClose(): void;
    onSave(id: string, patch: UpdateTrackData): Promise<boolean>;
    pending: boolean;
    groups: string[];
}

function EditTrackForm({
    track,
    onClose,
    onSave,
    pending,
    groups,
}: EditTrackDialogProps & { track: CampaignTrack }) {
    const t = useTranslator();

    const tr = useTranslations();

    const other = tr('music.groups.other');

    const battle = tr('music.groups.battle');

    const [draft, setDraft] = useState(() => trackToDraft(track));

    const built = buildTrackPatch(track, draft);

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange: (open) => !open && onClose(),
                title: tr('music.edit.title'),
                description: track.title,
            }}
            submit={{
                label: tr('common.actions.save'),
                canSubmit: built.ok,
                pending,
            }}
            form={{ id: FORM_ID, className: 'flex flex-col gap-3' }}
            onSubmit={async () => {
                if (
                    built.ok &&
                    (Object.keys(built.patch).length === 0 ||
                        (await onSave(track.id, built.patch)))
                )
                    onClose();
            }}
        >
            <Label
                variant="plain"
                className="flex flex-col gap-1 text-xs text-hud-muted"
            >
                {tr('music.edit.category')}
                <Input
                    aria-label={tr('music.edit.category')}
                    list={GROUPS_ID}
                    placeholder={other}
                    maxLength={TRACK_TITLE_MAX}
                    value={draft.group}
                    onChange={(e) =>
                        setDraft({ ...draft, group: e.target.value })
                    }
                />
                <datalist id={GROUPS_ID}>
                    {groups.map((g) => (
                        <option key={g} value={g} />
                    ))}
                </datalist>
                <span>{tr('music.edit.categoryHint', { other, battle })}</span>
            </Label>
            <Label
                variant="plain"
                className="flex flex-col gap-1 text-xs text-hud-muted"
            >
                {tr('music.edit.name')}
                <Input
                    aria-label={tr('music.edit.name')}
                    maxLength={TRACK_TITLE_MAX}
                    value={draft.name}
                    onChange={(e) =>
                        setDraft({ ...draft, name: e.target.value })
                    }
                />
                {!built.ok && built.error.title && (
                    <span className="text-[var(--enemy)]">
                        {translateIssue(t, { message: built.error.title })}
                    </span>
                )}
            </Label>
            <Label
                variant="plain"
                className="flex flex-col gap-1 text-xs text-hud-muted"
            >
                {tr('music.edit.link')}
                {track.kind === 'youtube' ? (
                    <Input
                        aria-label={tr('music.edit.link')}
                        value={draft.url}
                        onChange={(e) =>
                            setDraft({ ...draft, url: e.target.value })
                        }
                    />
                ) : (
                    <Input
                        aria-label={tr('music.edit.link')}
                        value={trackLink(track) ?? ''}
                        readOnly
                    />
                )}
                {!built.ok && built.error.url && (
                    <span className="text-[var(--enemy)]">
                        {translateIssue(t, { message: built.error.url })}
                    </span>
                )}
            </Label>
            <Label
                variant="plain"
                className="flex flex-col gap-1 text-xs text-hud-muted"
            >
                {tr('music.edit.duration')}
                <Input
                    aria-label={tr('music.edit.duration')}
                    inputMode="numeric"
                    value={draft.durationSec}
                    onChange={(e) =>
                        setDraft({ ...draft, durationSec: e.target.value })
                    }
                />
                {!built.ok && built.error.durationSec && (
                    <span className="text-[var(--enemy)]">
                        {translateIssue(t, {
                            message: built.error.durationSec,
                        })}
                    </span>
                )}
            </Label>
        </FormDialog>
    );
}

export function EditTrackDialog(props: EditTrackDialogProps) {
    return (
        props.track && (
            <EditTrackForm
                key={props.track.id}
                {...props}
                track={props.track}
            />
        )
    );
}
