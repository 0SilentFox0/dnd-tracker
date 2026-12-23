'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    EyeOff,
    Image as ImageIcon,
    Map as MapIcon,
    Music,
    Plus,
    SkipForward,
    Swords,
    Users,
} from 'lucide-react';

import type { SceneTabProps } from './types';

import { AudioDock } from '@/components/audio/AudioDock';
import { HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { ShowButton } from '@/components/show/stage/show-ui';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { ShowTransport } from '@/components/show/stage/ShowTransport';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { type ScenarioPlay, useNextRow, useSharedSound } from '@/lib/hooks/scenario';
import { useDeck, useDecks } from '@/lib/hooks/show';
import { useWorldMaps } from '@/lib/hooks/world';
import { showsCover, visibleSlide } from '@/lib/utils/show/player-view';

function MapName({ campaignId, mapId }: { campaignId: string; mapId: string }) {
    const t = useTranslations('world.show');

    const { data: maps } = useWorldMaps(campaignId, { refetchOnMount: false });

    return <>{maps?.find((m) => m.id === mapId)?.name ?? t('map')}</>;
}

function OnScreen({
    campaignId,
    play,
}: {
    campaignId: string;
    play: ScenarioPlay;
}) {
    const t = useTranslations('show');

    const tp = useTranslations('scenarioDesk.panel');

    const { show } = play.lookup;

    const current = play.currentRow;

    const cover = showsCover(show);

    const slide = visibleSlide(show);

    const world = !show?.battle && !show?.curtain ? show?.world : undefined;

    let body;

    if (show?.battle)
        body = (
            <>
                <Swords className="size-6" aria-hidden />
                <span>{show.battle.name}</span>
            </>
        );
    else if (world)
        body = (
            <>
                <MapIcon className="size-6" aria-hidden />
                <span>
                    <MapName campaignId={campaignId} mapId={world.mapId} />
                </span>
            </>
        );
    else if (slide)
        body = (
            <>
                <SlideThumb
                    slide={slide}
                    width={320}
                    height={180}
                    className="sd-bigslide-img"
                    label
                />
                {slide.title && (
                    <span className="sd-bigslide-label">{slide.title}</span>
                )}
            </>
        );
    else
        body = (
            <>
                <EyeOff className="size-6" aria-hidden />
                <span>
                    {show?.deckId
                        ? t('deckStrip.cover')
                        : tp('idle')}
                </span>
            </>
        );

    return (
        <HudButton
            type="button"
            className="sd-bigslide"
            data-curtain={(cover && !!show?.deckId) || undefined}
            disabled={!current}
            title={current ? tp('locate') : undefined}
            onClick={() => current && play.locateRow(current.id)}
        >
            {body}
        </HudButton>
    );
}

export function MediaTab({ campaignId, page, play }: SceneTabProps) {
    const t = useTranslations('scenarioDesk');

    const ts = useTranslations('show');

    const tm = useTranslations('music.page');

    const { show } = play.lookup;

    const { data: decks } = useDecks(campaignId, { refetchOnMount: false });

    const deckId =
        show?.deckId ?? decks?.find((d) => d.scenarioPageId === page.id)?.id;

    const { data: deck } = useDeck(campaignId, deckId ?? null, {
        refetchOnMount: false,
    });

    const at = deck?.slides.findIndex((s) => s.id === show?.slide?.id) ?? -1;

    const nextRow = useNextRow(play);

    const sound = useSharedSound();

    return (
        <div className="sd-pane" data-pane="media">
            <section className="sd-panel">
                <h3 className="sd-cph">
                    <ImageIcon className="size-4" aria-hidden />
                    <span>{t('panel.slides')}</span>
                    {at >= 0 && (
                        <span className="sd-cph-r sd-count">
                            {at + 1} / {deck?.slides.length}
                        </span>
                    )}
                </h3>
                <div className="sd-cbody">
                    <OnScreen campaignId={campaignId} play={play} />
                    <div className="sd-transport">
                        <ShowTransport
                            campaignId={campaignId}
                            show={show}
                            control={play.control}
                        />
                        <ShowButton
                            aria-label={t('keys.nextRow')}
                            title={`${t('keys.nextRow')} · N`}
                            disabled={play.pending || !play.nextRow}
                            onClick={nextRow}
                        >
                            <SkipForward className="size-4" />
                        </ShowButton>
                    </div>
                    {decks?.length === 0 && (
                        <p className="sd-empty">{ts('decksPage.emptyTitle')}</p>
                    )}
                    <div className="sd-strip">
                        <ShowDeckStrip
                            campaignId={campaignId}
                            show={show}
                            control={play.control}
                            sceneId={page.id}
                            orientation="grid"
                            contained
                        />
                    </div>
                    <Link
                        className="sd-add"
                        href={`/campaigns/${campaignId}/dm/show${deckId ? `/${deckId}` : ''}`}
                        target="_blank"
                        rel="noopener"
                        aria-label={ts('addSlides.images')}
                        title={ts('addSlides.images')}
                    >
                        <Plus className="size-4" aria-hidden />
                    </Link>
                </div>
            </section>
            <section className="sd-panel">
                <h3 className="sd-cph">
                    <Music className="size-4" aria-hidden />
                    <span>{tm('title')}</span>
                </h3>
                <div className="sd-cbody">
                    <HudButton
                        type="button"
                        className="sd-sound"
                        aria-pressed={sound.on}
                        disabled={sound.disabled}
                        title={t('panel.soundHint')}
                        onClick={sound.toggle}
                    >
                        <Users className="size-4" aria-hidden />
                        {t('panel.sound')}
                    </HudButton>
                    <AudioDock placement="inline" video={false} />
                    <div className="sd-board">
                        <SoundboardPanel campaignId={campaignId} />
                    </div>
                </div>
            </section>
        </div>
    );
}
