'use client';

import { useTranslations } from 'next-intl';

import type { SlotFace } from './previewParticipants';

import { START_ZONES_MAX } from '@/lib/constants/battle/map-limits';
import type { usePlacementInput, ZoneKeyEvent } from '@/lib/hooks/battles';

type Input = ReturnType<typeof usePlacementInput>;

interface Props extends Pick<Input, 'placedAt' | 'announceCell'> {
    faces: Map<string, SlotFace>;
    zoneEvent: ZoneKeyEvent | null;
    outsideZone: boolean;
}

function zoneAnnouncement(e: ZoneKeyEvent) {
    switch (e.type) {
        case 'cursor':
            return ['announce.cell', { x: e.x + 1, y: e.y + 1 }] as const;
        case 'anchor':
            return [
                'zones.announce.anchor',
                { x: e.x + 1, y: e.y + 1 },
            ] as const;
        case 'added':
            return ['zones.announce.added', { w: e.w, h: e.h }] as const;
        case 'cancelled':
            return ['zones.announce.cancelled', {}] as const;
        case 'full':
            return ['zones.full', { max: START_ZONES_MAX }] as const;
    }
}

/** Tells a screen reader what the last key did on the placement map. */
export function PlacementAnnouncement({
    faces,
    zoneEvent,
    placedAt,
    announceCell,
    outsideZone,
}: Props) {
    const t = useTranslations('battleSetup.placement');

    const zoneNote = zoneEvent ? zoneAnnouncement(zoneEvent) : null;

    const announcement = zoneNote
        ? t(zoneNote[0], zoneNote[1])
        : placedAt
          ? t('announce.placed', {
                name: faces.get(placedAt.key)?.name ?? '',
                x: placedAt.cell.x + 1,
                y: placedAt.cell.y + 1,
            })
          : announceCell
            ? t('announce.cell', {
                  x: announceCell.x + 1,
                  y: announceCell.y + 1,
              }) + (outsideZone ? ` ${t('announce.outsideZone')}` : '')
            : '';

    return (
        <p aria-live="polite" className="sr-only">
            {announcement}
        </p>
    );
}
