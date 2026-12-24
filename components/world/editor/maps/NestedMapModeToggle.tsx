'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud/HudSegmented';
import type { EntryMode } from '@/lib/hooks/terrain-location';

interface Props {
    id: string;
    value: EntryMode;
    onChange(mode: EntryMode): void;
}

export function NestedMapModeToggle({ id, value, onChange }: Props) {
    const t = useTranslations('terrain.world.entry.mode');

    return (
        <HudSegmented
            id={id}
            label={t('label')}
            value={value}
            onValueChange={onChange}
            options={[
                { value: 'world', label: t('world') },
                { value: 'location', label: t('location') },
            ]}
            classNames={{ item: 'h-10 flex-1 justify-center text-base pointer-coarse:min-h-11' }}
        />
    );
}
