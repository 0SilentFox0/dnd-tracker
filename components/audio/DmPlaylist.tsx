'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    ChevronRight,
    Pencil,
    Play,
    Plus,
    Search,
    X,
} from 'lucide-react';

import { AUDIO_SKIN } from './hud-skin';

import { HudButton } from '@/components/hud';
import { AddYoutubeTrackDialog } from '@/components/music/AddYoutubeTrackDialog';
import { TrackTitleInput } from '@/components/music/TrackTitleInput';
import { UploadTrackButton } from '@/components/music/UploadTrackButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import {
    type PlayerAudioDm,
    type PlaylistView,
    usePlayerAudio,
    usePlaylistView,
} from '@/lib/hooks/audio';
import { cn } from '@/lib/utils';
import {
    trackGroupLabel,
    trackLabelInGroup,
} from '@/lib/utils/audio/playlist-groups';
import type { CampaignTrack, TrackKind } from '@/types/audio';

function TrackRow({
    track,
    label,
    current,
    disabled,
    framed,
    actions,
}: {
    track: CampaignTrack;
    label: string;
    current: boolean;
    disabled: boolean;
    framed: boolean;
    actions: { play(): void; rename?: (title: string) => void };
}) {
    const t = useTranslations('music');

    const [editing, setEditing] = useState(false);

    return (
        <li
            className={cn(
                'flex items-center gap-1',
                framed && AUDIO_SKIN.separator
            )}
        >
            {editing ? (
                <TrackTitleInput
                    track={track}
                    onRename={(title) => actions.rename?.(title)}
                    onClose={() => setEditing(false)}
                    className="h-auto rounded-sm border-hud-rule bg-black/60 px-1.5 py-1 text-xs text-hud-bone md:text-xs"
                />
            ) : (
                <HudButton
                    type="button"
                    aria-current={current || undefined}
                    disabled={disabled}
                    onClick={actions.play}
                    title={track.title}
                    className={cn(
                        framed
                            ? cn(
                                  AUDIO_SKIN.row,
                                  'flex items-center gap-3',
                                  current && AUDIO_SKIN.rowCurrent
                              )
                            : 'min-w-0 flex-1 truncate rounded-sm px-1.5 py-1 text-left hover:bg-white/10',
                        !framed &&
                            current &&
                            'bg-hud-accent-fg/10 text-hud-accent-fg'
                    )}
                >
                    {framed ? (
                        <>
                            <Play
                                aria-hidden
                                className="size-4 shrink-0 fill-current text-hud-accent-fg"
                            />
                            <span className="min-w-0 truncate">{label}</span>
                        </>
                    ) : (
                        <>
                            {track.kind === 'youtube' ? '▶ ' : '♪ '}
                            {label}
                        </>
                    )}
                </HudButton>
            )}
            {!editing && actions.rename && (
                <HudButton
                    type="button"
                    aria-label={t('playlist.renameLabel', {
                        title: track.title,
                    })}
                    title={t('playlist.rename')}
                    onClick={() => setEditing(true)}
                    className={
                        framed
                            ? AUDIO_SKIN.edit
                            : 'flex size-7 shrink-0 items-center justify-center text-hud-muted hover:text-hud-bone'
                    }
                >
                    <Pencil className={framed ? 'size-4' : 'size-3.5'} />
                </HudButton>
            )}
        </li>
    );
}

const FIELD =
    'h-7 min-w-0 rounded-sm border border-hud-rule bg-black/60 px-1.5 text-xs text-hud-bone';

const SELECT =
    'h-7 min-w-0 rounded-sm border-hud-rule bg-black/60 px-1.5 py-0 text-xs text-hud-bone shadow-none data-[size=default]:h-7 dark:bg-black/60 dark:hover:bg-black/60';

const KINDS: TrackKind[] = ['youtube', 'file'];

function PlaylistFilters({
    view,
    total,
    framed,
}: {
    view: PlaylistView;
    total: number;
    framed: boolean;
}) {
    const t = useTranslations();

    const { data, set, active, reset } = view.filter;

    return (
        <div className={cn('mt-1 space-y-1', framed && 'mt-2 space-y-2')}>
            <div className="relative flex items-center">
                <Search
                    aria-hidden
                    className={cn(
                        'pointer-events-none absolute text-hud-muted',
                        framed ? 'left-3 size-4' : 'left-1.5 size-3.5'
                    )}
                />
                <Input
                    type="search"
                    aria-label={t('music.search.label')}
                    placeholder={t('music.search.placeholder')}
                    value={data.query}
                    onChange={(e) => set({ query: e.target.value })}
                    className={cn(framed ? AUDIO_SKIN.field : FIELD, !framed && 'w-full pl-6')}
                />
            </div>
            <div className="flex items-center gap-1">
                {view.groupNames.length > 1 && (
                    <SelectField
                        aria-label={t('music.playlist.group')}
                        value={data.group ?? ''}
                        onValueChange={(v) => set({ group: v || null })}
                        allowNone
                        noneLabel={t('music.playlist.allGroups')}
                        options={view.groupNames.map((g) => ({
                            value: g,
                            label: trackGroupLabel(t, g),
                        }))}
                        className="flex-1"
                        triggerClassName={framed ? AUDIO_SKIN.select : SELECT}
                    />
                )}
                <SelectField
                    aria-label={t('music.playlist.kind')}
                    value={data.kind ?? ''}
                    onValueChange={(v) =>
                        set({ kind: (v || null) as TrackKind | null })
                    }
                    allowNone
                    noneLabel={t('music.playlist.allKinds')}
                    options={KINDS.map((k) => ({
                        value: k,
                        label: t(`music.playlist.kinds.${k}`),
                    }))}
                    className="flex-1"
                    triggerClassName={framed ? AUDIO_SKIN.select : SELECT}
                />
                {active && (
                    <HudButton
                        type="button"
                        aria-label={t('music.playlist.resetFilters')}
                        title={t('music.playlist.resetFilters')}
                        onClick={reset}
                        className="flex size-7 shrink-0 items-center justify-center text-hud-muted hover:text-hud-bone"
                    >
                        <X className="size-3.5" />
                    </HudButton>
                )}
            </div>
            {active && (
                <p className="text-hud-muted">
                    {t('music.playlist.found', {
                        shown: view.shownCount,
                        total,
                    })}
                </p>
            )}
        </div>
    );
}

export function DmPlaylist({
    dm,
    framed = false,
}: {
    dm: PlayerAudioDm;
    framed?: boolean;
}) {
    const t = useTranslations();

    const { state, prefs } = usePlayerAudio();

    const { open, set } = prefs.playlist;

    const { control, library } = dm;

    const view = usePlaylistView(library.tracks);

    const grouped = view.groupNames.length > 1;

    const [youtubeOpen, setYoutubeOpen] = useState(false);

    const row = (tr: CampaignTrack) => (
        <TrackRow
            key={tr.id}
            track={tr}
            label={grouped ? trackLabelInGroup(tr.title) : tr.title}
            current={tr.id === state?.trackId}
            disabled={control.pending}
            framed={framed}
            actions={{
                play: () => control.send({ action: 'play', trackId: tr.id }),
                ...(!dm.readOnly && {
                    rename: (title: string) => library.rename(tr.id, title),
                }),
            }}
        />
    );

    return (
        <div className="mt-2" data-tour="music.playlist">
            <HudButton
                type="button"
                aria-expanded={open}
                onClick={() => set(!open)}
                className={cn(
                    'flex w-full items-center gap-1',
                    framed
                        ? cn(AUDIO_SKIN.heading, 'gap-2 py-1 hover:text-hud-ink')
                        : 'text-hud-muted hover:text-hud-bone'
                )}
            >
                {open ? (
                    <ChevronDown className="size-3.5" />
                ) : (
                    <ChevronRight className="size-3.5" />
                )}
                <span className={framed ? undefined : 'hud-sc tracking-[.08em]'}>
                    {t('music.playlist.title')}
                </span>
            </HudButton>
            {open && (
                <>
                    {!dm.readOnly && (
                        <>
                            <div className="mt-2 flex flex-col gap-1">
                                <UploadTrackButton
                                    pending={library.isBusy}
                                    onFile={(file) => void library.upload(file)}
                                    size="sm"
                                    className={cn(
                                        'w-full',
                                        framed && AUDIO_SKIN.bronzeButton
                                    )}
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={library.isBusy}
                                    onClick={() => setYoutubeOpen(true)}
                                    className={cn(
                                        'w-full',
                                        framed && AUDIO_SKIN.bronzeButton
                                    )}
                                >
                                    <Plus />
                                    {t('music.youtube.add')}
                                </Button>
                            </div>
                            <AddYoutubeTrackDialog
                                open={youtubeOpen}
                                onOpenChange={setYoutubeOpen}
                                pending={library.isBusy}
                                onSubmit={library.addYoutube}
                            />
                        </>
                    )}
                    <PlaylistFilters
                        view={view}
                        total={library.tracks.length}
                        framed={framed}
                    />
                    {view.shownCount === 0 && (
                        <p className="mt-1 text-hud-muted">
                            {t('music.list.nothingFound')}
                        </p>
                    )}
                    <ul
                        aria-label={t('music.playlist.title')}
                        className={cn(
                            'mt-1 max-h-64 overflow-y-auto',
                            framed && 'mt-2 max-h-80'
                        )}
                    >
                        {grouped
                            ? view.groups.map((g) => {
                                  const folded = view.collapsed.has(g.name);

                                  const groupLabel = trackGroupLabel(t, g.name);

                                  return (
                                      <li key={g.name}>
                                          <HudButton
                                              type="button"
                                              aria-expanded={!folded}
                                              onClick={() =>
                                                  view.collapsed.toggle(g.name)
                                              }
                                              className={
                                                  framed
                                                      ? AUDIO_SKIN.group
                                                      : 'sticky top-0 z-[1] flex w-full items-center gap-1 bg-black/90 px-1 py-0.5 text-left text-hud-ink hover:text-hud-ink'
                                              }
                                          >
                                              {folded ? (
                                                  <ChevronRight className="size-3" />
                                              ) : (
                                                  <ChevronDown className="size-3" />
                                              )}
                                              <span className="min-w-0 flex-1 truncate">
                                                  {groupLabel}
                                              </span>
                                              <span className="text-hud-muted">
                                                  {g.tracks.length}
                                              </span>
                                          </HudButton>
                                          {!folded && (
                                              <ul aria-label={groupLabel}>
                                                  {g.tracks.map(row)}
                                              </ul>
                                          )}
                                      </li>
                                  );
                              })
                            : view.groups.flatMap((g) => g.tracks).map(row)}
                    </ul>
                </>
            )}
        </div>
    );
}
