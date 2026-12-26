'use client';

import { useTranslations } from 'next-intl';

import { useDeck } from '@/lib/hooks/show';
import {
    DEFAULT_BANNER_POSITION,
    DEFAULT_SCENE_BANNER,
    DEFAULT_SCENE_THUMB,
    type SceneCover,
} from '@/lib/utils/scenario/cover';

export function useBannerImage(
    campaignId: string,
    cover: SceneCover,
    title: string
): { src: string; position: string; alt: string } {
    const t = useTranslations('scenarioDesk.banner');

    const deckId = cover.kind === 'default' || cover.kind === 'url' ? null : cover.deckId;

    // the deck is usually cached by the show dock; never refetch just for the banner
    const deck = useDeck(campaignId, deckId, { refetchOnMount: false });

    const fallback = {
        src: DEFAULT_SCENE_BANNER,
        position: DEFAULT_BANNER_POSITION,
        alt: '',
    };

    if (cover.kind === 'url')
        return { ...fallback, src: cover.url, position: '50% 50%', alt: t('alt', { title }) };

    if (cover.kind === 'default') return fallback;

    const slide = deck.data?.slides.find((s) => s.id === cover.slideId);

    if (!slide?.imageUrl) return fallback;

    return {
        src: slide.imageUrl,
        position: `${(slide.focus?.x ?? 0.5) * 100}% ${(slide.focus?.y ?? 0.5) * 100}%`,
        alt: '',
    };
}

export function useSceneThumb(campaignId: string, cover: SceneCover) {
    const image = useBannerImage(campaignId, cover, '');

    return cover.kind === 'default' ? DEFAULT_SCENE_THUMB : image.src;
}
