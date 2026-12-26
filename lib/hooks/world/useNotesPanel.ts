'use client';

import { useTranslations } from 'next-intl';

import { useWorldNotes } from './useWorldNotes';

import { WORLD_NOTE_MAX } from '@/lib/constants/campaign/world';
import { useConfirm, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { useKeptState } from '@/lib/hooks/world/interface/useKeptState';
import type { RosterHero } from '@/lib/hooks/world/travel/useWorldHeroes';
import type { WorldNote } from '@/types/campaign/world';

export type NotesTab = 'public' | 'private';

interface Options {
    campaignId: string;
    mapId: string;
    markerId: string;
    notes: WorldNote[];
    heroes: RosterHero[];
    isDM: boolean;
}

function useNoteLeaveGuard(
    drafts: Record<string, string>,
    editing: { text: string; from: string } | null
) {
    useUnsavedChangesGuard(
        Object.values(drafts).some((d) => d.trim()) ||
            (!!editing && editing.text !== editing.from)
    );
}

/** A note is removed only after the question */
function useRemoveNote(remove: (id: string) => Promise<unknown>) {
    const confirm = useConfirm();

    const t = useTranslations('world.notes');

    const tc = useTranslations('common.actions');

    return async (id: string) => {
        if (
            await confirm({
                title: t('deleteTitle'),
                confirmLabel: tc('delete'),
                destructive: true,
            })
        )
            await remove(id);
    };
}

export function useNotesPanel({
    campaignId,
    mapId,
    markerId,
    notes,
    heroes,
    isDM,
}: Options) {
    const { create, update, remove } = useWorldNotes(campaignId, mapId);

    const removeNote = useRemoveNote(remove.mutateOk);

    const [tab, setTab] = useKeptState<NotesTab>('notes:tab', 'public');

    const activeTab: NotesTab = isDM ? 'public' : tab;

    // one draft per marker: the panel stays mounted while the marker changes
    const [drafts, setDrafts] = useKeptState<Record<string, string>>(
        'notes:drafts',
        {}
    );

    const text = drafts[markerId] ?? '';

    const setText = (value: string) =>
        setDrafts((d) => ({ ...d, [markerId]: value }));

    const [characterId, setCharacterId] = useKeptState('notes:hero', '');

    const [editing, setEditing] = useKeptState<{
        id: string;
        text: string;
        from: string;
    } | null>('notes:editing', null);

    useNoteLeaveGuard(drafts, editing);

    const shown = notes.filter(
        (n) =>
            n.markerId === markerId &&
            n.visibility === activeTab &&
            (activeTab === 'public' || n.mine)
    );

    const canSubmit =
        text.trim().length > 0 &&
        text.length <= WORLD_NOTE_MAX &&
        !create.isPending;

    const submit = async () => {
        if (!canSubmit) return;

        const author = isDM ? undefined : characterId || heroes[0]?.id;

        const sent = text;

        if (
            await create.mutateOk({
                markerId,
                text: sent.trim(),
                visibility: activeTab,
                ...(author ? { characterId: author } : {}),
            })
        )
            setDrafts((d) =>
                d[markerId] === sent ? { ...d, [markerId]: '' } : d
            );
    };

    const saveEdit = async () => {
        if (
            !editing ||
            !editing.text.trim() ||
            editing.text.length > WORLD_NOTE_MAX
        )
            return;

        if (
            await update.mutateOk({
                id: editing.id,
                data: { text: editing.text.trim() },
            })
        )
            setEditing(null);
    };

    return {
        tab: activeTab,
        setTab,
        shown,
        text,
        setText,
        remaining: WORLD_NOTE_MAX - text.length,
        characterId: characterId || heroes[0]?.id || '',
        setCharacterId,
        canSubmit,
        submit,
        editing,
        startEdit: (n: WorldNote) =>
            setEditing({ id: n.id, text: n.text, from: n.text }),
        setEditText: (t: string) =>
            setEditing((e) => (e ? { ...e, text: t } : e)),
        cancelEdit: () => setEditing(null),
        saveEdit,
        removeNote,
        canEdit: (n: WorldNote) => n.mine,
        canRemove: (n: WorldNote) => n.mine || isDM,
        isPending: create.isPending,
    };
}
