'use client';

import { useTranslations } from 'next-intl';

import { ScenePlayedToggle } from './ScenePlayedToggle';

import { BannerTools } from '@/components/scenario/desk/BannerTools';
import { SceneBanner } from '@/components/scenario/desk/SceneBanner';
import { useAppDark } from '@/lib/hooks/theme';
import { sceneCover } from '@/lib/utils/scenario/cover';
import type { ScenarioPage } from '@/types/campaign/scenario';

export type BookTheme = 'light' | 'dark' | null;

export function PageBanner({
    campaignId,
    page,
    position: { sceneOrder, section },
    theme,
    focus,
    playing,
    editSlot,
}: {
    campaignId: string;
    page: ScenarioPage;
    /** `section` is a zero-based index. */
    position: { sceneOrder: number | null; section: number };
    /** `null` follows the app theme. */
    theme: { value: BookTheme; onChange: (theme: BookTheme) => void };
    focus: { on: boolean; toggle: () => void };
    playing: boolean;
    /** Set in edit mode only. */
    editSlot?: (el: HTMLElement | null) => void;
}) {
    const td = useTranslations('scenarioDesk');

    const appDark = useAppDark();

    const dark = theme.value ? theme.value === 'dark' : appDark;

    const badge = !sceneOrder
        ? ''
        : page.content.sections.length === 0
          ? td('scenes.chapter', { n: sceneOrder })
          : td('badge.chapter', { scene: sceneOrder, section: section + 1 });

    return (
        <SceneBanner
            campaignId={campaignId}
            cover={sceneCover(page.content)}
            badge={badge}
            title={page.title}
            edit={editSlot ? { slot: editSlot } : undefined}
            tools={
                <BannerTools
                    reader={!editSlot}
                    theme={{ dark, onChange: theme.onChange }}
                    focus={focus}
                />
            }
            meta={
                playing ? (
                    <ScenePlayedToggle campaignId={campaignId} page={page} />
                ) : undefined
            }
        />
    );
}
