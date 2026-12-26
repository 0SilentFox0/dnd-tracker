'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { HudPanel } from '@/components/hud/page';
import type { UnitListItem } from '@/lib/hooks/units';

export function SpellKnownBy({
    units,
    unitHref,
}: {
    units: UnitListItem[];
    unitHref: (unitId: string) => string;
}) {
    const t = useTranslations('spells.view');

    if (units.length === 0) return null;

    return (
        <HudPanel className="space-y-3">
            <h2 className="hud-label">{t('knownBy')}</h2>
            <ul className="flex flex-wrap gap-3">
                {units.map((unit) => (
                    <li key={unit.id} className="min-w-0">
                        <Link
                            href={unitHref(unit.id)}
                            className="ds-interactive flex w-24 min-w-0 flex-col items-center gap-1 rounded-lg p-1.5 text-center"
                        >
                            <EntityIcon
                                src={unit.avatar}
                                name={unit.name}
                                size={48}
                                emoji
                                className="size-12"
                            />
                            <span className="line-clamp-2 w-full text-sm break-words text-hud-ink">
                                {unit.name}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </HudPanel>
    );
}
