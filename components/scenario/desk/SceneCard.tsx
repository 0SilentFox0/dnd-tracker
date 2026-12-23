'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useBannerImage } from './SceneBanner';

import { isSupabaseStorageUrl, normalizeImageUrl } from '@/lib/utils/common/image-url';
import { DEFAULT_SCENE_THUMB, type SceneCover } from '@/lib/utils/scenario/cover';
import type { ScenarioPageStatus } from '@/types/scenario';

export function useSceneThumb(campaignId: string, cover: SceneCover) {
    const image = useBannerImage(campaignId, cover, '');

    return cover.kind === 'default' ? DEFAULT_SCENE_THUMB : image.src;
}

type Props = {
    href?: string;
    scene: {
        number: number | null;
        title: string;
        thumb: string;
        sectionCount?: number;
        status: ScenarioPageStatus;
    };
    active?: boolean;
    children?: ReactNode;
};

export function SceneCard({ href, scene, active, children }: Props) {
    const { number, title, thumb, sectionCount, status } = scene;

    const t = useTranslations('scenarioDesk.scenes');

    const src = normalizeImageUrl(thumb);

    const meta =
        number === null
            ? null
            : sectionCount === undefined
              ? t('chapter', { n: number })
              : t('meta', { n: number, count: sectionCount });

    const body = (
        <>
            <span className="sd-thumb">
                <Image
                    src={src}
                    alt=""
                    fill
                    sizes="66px"
                    unoptimized={!src.startsWith('/') && !isSupabaseStorageUrl(src)}
                    referrerPolicy="no-referrer"
                />
            </span>
            <span className="min-w-0">
                <span className="sd-scene-t block">
                    {number === null ? title : `${number}. ${title}`}
                </span>
                <span className="sd-scene-m">
                    {meta && <span>{meta}</span>}
                    {status === 'played' && (
                        <span className="ok">✓ {t('played')}</span>
                    )}
                    {status === 'draft' && (
                        <span className="draft">{t('draft')}</span>
                    )}
                </span>
            </span>
        </>
    );

    return (
        <li>
            {href ? (
                <Link href={href} className="sd-scene">
                    {body}
                </Link>
            ) : (
                <div className="sd-scene" aria-current={active ? 'page' : undefined}>
                    {body}
                </div>
            )}
            {children}
        </li>
    );
}
