'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Map as MapIcon, MapPin } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { MARKER_ICON } from '@/components/world/marker-icons';
import { mapHref } from '@/lib/utils/world/map-href';
import type {
    LocationCollected,
    LocationMarkerRef,
} from '@/types/campaign/world-location';

const ROW =
    'ds-interactive flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-hud-ink';

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-1">
            <h3 className="hud-label">{title}</h3>
            <ul className="space-y-0.5">{children}</ul>
        </section>
    );
}

export function LocationCollectedList({
    campaignId,
    collected,
    actions,
}: {
    campaignId: string;
    collected: LocationCollected;
    actions: { onOpenMarker: (marker: LocationMarkerRef) => void };
}) {
    const t = useTranslations('worldLocation.inside');

    const pathname = usePathname();

    const { childMap, markers, quests, enemies, scenes } = collected;

    return (
        <div className="space-y-4">
            {childMap ? (
                <Section title={t('childMap')}>
                    <li>
                        <Link
                            href={mapHref(pathname, childMap.id)}
                            className={ROW}
                        >
                            <MapIcon className="size-4 shrink-0" aria-hidden />
                            {t('openMap', { name: childMap.name })}
                        </Link>
                    </li>
                </Section>
            ) : null}
            {markers.length ? (
                <Section title={t('markers')}>
                    {markers.map((m) => {
                        const Icon = (m.icon && MARKER_ICON[m.icon]) || MapPin;

                        return (
                            <li key={m.id}>
                                <HudButton
                                    className={ROW}
                                    onClick={() => actions.onOpenMarker(m)}
                                >
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {m.name}
                                    </span>
                                </HudButton>
                            </li>
                        );
                    })}
                </Section>
            ) : null}
            {quests.length ? (
                <Section title={t('quests')}>
                    {quests.map((q) => (
                        <li key={q.id}>
                            <Link
                                href={`/campaigns/${campaignId}/journal`}
                                className={ROW}
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {q.title}
                                </span>
                                <span className="text-xs text-hud-muted">
                                    {t(`questStatus.${q.status}`)}
                                </span>
                            </Link>
                        </li>
                    ))}
                </Section>
            ) : null}
            {enemies?.length ? (
                <Section title={t('enemies')}>
                    {enemies.map((e) => (
                        <li key={e.id} className="px-2 py-1.5 text-sm">
                            {e.name}
                        </li>
                    ))}
                </Section>
            ) : null}
            {scenes?.length ? (
                <Section title={t('scenes')}>
                    {scenes.map((s) => (
                        <li key={s.pageId}>
                            <Link
                                href={`/campaigns/${campaignId}/dm/scenario/${s.pageId}`}
                                className={ROW}
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {s.title}
                                </span>
                            </Link>
                        </li>
                    ))}
                </Section>
            ) : null}
        </div>
    );
}
