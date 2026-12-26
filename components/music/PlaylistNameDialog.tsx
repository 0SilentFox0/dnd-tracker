'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { TRACK_PLAYLIST_NAME_MAX } from '@/lib/constants/media/music';

export interface PlaylistNameTarget {
    id: string | null;
    name: string;
}

function NameForm({
    target,
    onClose,
    onSubmit,
}: {
    target: PlaylistNameTarget;
    onClose(): void;
    onSubmit(name: string): Promise<boolean>;
}) {
    const t = useTranslations('music.playlists');

    const [name, setName] = useState(target.name);

    const [pending, setPending] = useState(false);

    const creating = target.id === null;

    const trimmed = name.trim();

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange: (open) => !open && onClose(),
                title: creating ? t('createTitle') : t('renameTitle'),
            }}
            submit={{
                label: creating ? t('create') : t('rename'),
                canSubmit: trimmed.length > 0,
                pending,
            }}
            onSubmit={async () => {
                setPending(true);

                const ok = await onSubmit(trimmed);

                setPending(false);

                if (ok) onClose();
            }}
        >
            <Input
                autoFocus
                aria-label={t('nameLabel')}
                maxLength={TRACK_PLAYLIST_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
            />
        </FormDialog>
    );
}

export function PlaylistNameDialog({
    target,
    onClose,
    onSubmit,
}: {
    target: PlaylistNameTarget | null;
    onClose(): void;
    onSubmit(target: PlaylistNameTarget, name: string): Promise<boolean>;
}) {
    return (
        target && (
            <NameForm
                key={target.id ?? 'new'}
                target={target}
                onClose={onClose}
                onSubmit={(name) => onSubmit(target, name)}
            />
        )
    );
}
