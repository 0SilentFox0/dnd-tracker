'use client';

import { useTranslations } from 'next-intl';

import { AbilityFlow } from '@/components/abilities/flow/AbilityFlow';
import { SectionHeading } from '@/components/rich-page/profile/SectionHeading';
import type { UnitTraitLine } from '@/lib/utils/units/view/page-model';

export function UnitTraitLineRow({ line }: { line: UnitTraitLine }) {
    return (
        <li className="min-w-0 space-y-1.5">
            {line.name && (
                <p className="text-lg font-semibold break-words text-hud-ink">
                    {line.name}
                </p>
            )}
            <AbilityFlow summary={line.summary} variant="card" palette="page" />
        </li>
    );
}

export function UnitTraitsPanel({ traits }: { traits: UnitTraitLine[] }) {
    const t = useTranslations('units.view.traits');

    if (!traits.length) return null;

    return (
        <section className="space-y-3">
            <SectionHeading>{t('title')}</SectionHeading>
            <ul className="space-y-3">
                {traits.map(line => (
                    <UnitTraitLineRow key={line.id} line={line} />
                ))}
            </ul>
        </section>
    );
}
