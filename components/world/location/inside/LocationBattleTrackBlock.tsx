'use client';

import { useState } from 'react';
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

    return (
        <div className="space-y-4">
            {error ? <ErrorState error={error} onRetry={retry} /> : null}
            <section className="space-y-2">
                <h3 className="hud-label">{t('battles')}</h3>
                <ul className="space-y-1.5">
                    {(error ? [] : battles).map(({ id, item }) => (
                        <LocationLinkRow
                            key={id}
                            name={item?.name ?? ''}
                            meta={item ? t(`status.${item.status}`) : undefined}
                            missing={item ? undefined : { label: t('missing') }}
                            removeLabel={t('remove')}
                            onRemove={() => remove('battleIds', id)}
                            action={
                                item &&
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
                    ))}
                </ul>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={battleIds.length >= LOCATION_LINKS_MAX}
                    onClick={() => setPicker('battle')}
                >
                    <Plus aria-hidden />
                    {t('addBattle')}
                </Button>
            </section>
            <section className="space-y-2">
                <h3 className="hud-label">{t('tracks')}</h3>
                <ul className="space-y-1.5">
                    {(error ? [] : tracks).map(({ id, item }) => (
                        <LocationLinkRow
                            key={id}
                            name={item?.title ?? ''}
                            missing={item ? undefined : { label: t('missing') }}
                            removeLabel={t('remove')}
                            onRemove={() => remove('trackIds', id)}
                            action={
                                item ? (
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={pending}
                                        onClick={() => actions.playTrack(id)}
                                    >
                                        <Music aria-hidden />
                                        {t('play')}
                                    </Button>
                                ) : null
                            }
                        />
                    ))}
                </ul>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={trackIds.length >= LOCATION_LINKS_MAX}
                    onClick={() => setPicker('track')}
                >
                    <Plus aria-hidden />
                    {t('addTrack')}
                </Button>
            </section>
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
