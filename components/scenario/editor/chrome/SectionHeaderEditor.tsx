'use client';

import { useTranslations } from 'next-intl';

import { OrderButtons } from './OrderButtons';

import { SectionIcon } from '@/components/scenario/chips/SectionIcon';
import { Input } from '@/components/ui/input';
import { sectionIcon } from '@/lib/utils/scenario/sections/section-icon';
import type { ScenarioSection } from '@/types/campaign/scenario';

type Actions = {
    onTitle: (title: string) => void;
    onMove: (dir: -1 | 1) => void;
    onRemove: () => void;
};

export function SectionHeaderEditor({
    section,
    number,
    actions,
}: {
    section: ScenarioSection;
    number: string | null;
    actions: Actions;
}) {
    const t = useTranslations('scenario.sectionHeader');

    return (
        <h2 className="sb-sec-edit">
            {number && <span className="sd-sec-num">{number}</span>}
            <SectionIcon name={sectionIcon(section)} className="sb-sec-icon" />
            <Input
                aria-label={t('title')}
                value={section.title}
                maxLength={200}
                onChange={(e) => actions.onTitle(e.target.value)}
                className="sb-sec-title-input"
                style={{
                    font: 'inherit',
                    background: 'transparent',
                    color: 'inherit',
                    border: 0,
                }}
            />
            <OrderButtons
                labels={{
                    up: t('up', { title: section.title }),
                    down: t('down', { title: section.title }),
                    remove: t('remove', { title: section.title }),
                }}
                onMove={actions.onMove}
                onRemove={actions.onRemove}
            />
        </h2>
    );
}
