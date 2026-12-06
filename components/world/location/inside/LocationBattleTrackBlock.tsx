'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Music, Plus, Swords } from 'lucide-react';

import { LocationLinkRow } from './LocationLinkRow';

import { ErrorState } from '@/components/common/states';
import { BattlePickerDialog } from '@/components/scenario/editor/dialogs/BattlePickerDialog';
import { SectionTrackDialog } from '@/components/scenario/editor/dialogs/SectionTrackDialog';
import { Button } from '@/components/ui/button';
import { BattleStatus } from '@/lib/constants/battle';
import { LOCATION_LINKS_MAX } from '@/lib/constants/world';
import { useLocationLinks } from '@/lib/hooks/world';

function LinkSection<T>({
    title,
    rows,
    nameOf,
    metaOf,
    missingLabel,
    removeLabel,
    addLabel,
    full,
    onAdd,
    onRemove,
    renderAction,
}: {
    title: string;
    rows: { id: string; item: T | null }[];
    nameOf: (item: T) => string;
    metaOf?: (item: T) => string;
    missingLabel: string;
    removeLabel: string;
    addLabel: string;
    full: boolean;
    onAdd: () => void;
    onRemove: (id: string) => void;
    renderAction: (id: string, item: T) => ReactNode;
}) {
    return (
        <section className="space-y-2">
            <h3 className="hud-label">{title}</h3>
            <ul className="space-y-1.5">
                {rows.map(({ id, item }) => (
                    <LocationLinkRow
                        key={id}
                        name={item ? nameOf(item) : ''}
                        meta={item ? metaOf?.(item) : undefined}
                        missing={item ? undefined : { label: missingLabel }}
                        removeLabel={removeLabel}
                        onRemove={() => onRemove(id)}
                        action={item ? renderAction(id, item) : null}
                    />
                ))}
            </ul>
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={full}
                onClick={onAdd}
            >
                <Plus aria-hidden />
                {addLabel}
            </Button>
        </section>
    );
}

export function LocationBattleTrackBlock({
    campaignId,
    links,
    onChange,
}: {
    campaignId: string;
    links: { battleIds: string[]; trackIds: string[] };
    onChange: (patch: { battleIds?: string[]; trackIds?: string[] }) => void;
}) {
    const t = useTranslations('worldLocation.links');

    const [picker, setPicker] = useState<'battle' | 'track' | null>(null);

    const { battleIds, trackIds } = links;

    const { battles, tracks, actions, pending, error, retry } =
        useLocationLinks({
            campaignId,
            battleIds,
            trackIds,
            enabled: true,
        });

    const add = (key: 'battleIds' | 'trackIds', id: string | undefined) => {
        if (id && !links[key].includes(id))
            onChange({ [key]: [...links[key], id] });
    };

    const remove = (key: 'battleIds' | 'trackIds', id: string) =>
        onChange({ [key]: links[key].filter((x) => x !== id) });

    const rows = (list: typeof battles | typeof tracks) => (error ? [] : list);

    return (
        <div className="space-y-4">
            {error ? <ErrorState error={error} onRetry={retry} /> : null}
            <LinkSection
                title={t('battles')}
                rows={error ? [] : battles}
                nameOf={(item) => item.name}
                metaOf={(item) => t(`status.${item.status}`)}
                missingLabel={t('missing')}
                removeLabel={t('remove')}
                addLabel={t('addBattle')}
                full={battleIds.length >= LOCATION_LINKS_MAX}
                onAdd={() => setPicker('battle')}
                onRemove={(id) => remove('battleIds', id)}
                renderAction={(id, item) =>
                    item.status !== BattleStatus.COMPLETED ? (
                        <Button
                            type="button"
                            size="sm"
                            disabled={pending}
                            onClick={() => actions.launchBattle(id)}
                        >
                            <Swords aria-hidden />
                            {item.status === BattleStatus.ACTIVE
                                ? t('show')
                                : t('launch')}
                        </Button>
                    ) : null
                }
            />
            <LinkSection
                title={t('tracks')}
                rows={error ? [] : tracks}
                nameOf={(item) => item.title}
                missingLabel={t('missing')}
                removeLabel={t('remove')}
                addLabel={t('addTrack')}
                full={trackIds.length >= LOCATION_LINKS_MAX}
                onAdd={() => setPicker('track')}
                onRemove={(id) => remove('trackIds', id)}
                renderAction={(id) => (
                    <Button
                        type="button"
                        size="sm"
                        disabled={pending}
                        onClick={() => actions.playTrack(id)}
                    >
                        <Music aria-hidden />
                        {t('play')}
                    </Button>
                )}
            />
            <BattlePickerDialog
                campaignId={campaignId}
                open={picker === 'battle'}
                onOpenChange={(open) => !open && setPicker(null)}
                onPick={(id) => add('battleIds', id)}
            />
            <SectionTrackDialog
                campaignId={campaignId}
                value={undefined}
                open={picker === 'track'}
                onOpenChange={(open) => !open && setPicker(null)}
                onPick={(id) => add('trackIds', id)}
            />
        </div>
    );
}
