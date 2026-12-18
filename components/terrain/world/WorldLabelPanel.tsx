'use client';

import { useTranslations } from 'next-intl';

import type { PanelProps } from './WorldPanelParts';

import { HudChipTabs } from '@/components/hud/page';
import { LABEL_SIZE_STEPS, type LabelKind } from '@/lib/utils/terrain/labels';

const KINDS: readonly LabelKind[] = ['region', 'area', 'sea'];

export function WorldLabelPanel({ state, onChange }: PanelProps) {
    const t = useTranslations('terrain.world.label');

    const kind = state.labelKind ?? 'region';

    const size = state.labelSize ?? 'M';

    return (
        <div className="flex flex-col gap-3">
            <HudChipTabs
                ariaLabel={t('kind.label')}
                items={KINDS.map((key) => ({
                    key,
                    label: t(`kind.${key}`),
                    active: kind === key,
                    onSelect: () => onChange({ labelKind: key }),
                }))}
            />
            <HudChipTabs
                ariaLabel={t('size.label')}
                items={LABEL_SIZE_STEPS.map((key) => ({
                    key,
                    label: key,
                    active: size === key,
                    onSelect: () => onChange({ labelSize: key }),
                }))}
            />
        </div>
    );
}
