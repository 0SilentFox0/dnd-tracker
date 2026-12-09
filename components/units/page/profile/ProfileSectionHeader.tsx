'use client';

import { useTranslations } from 'next-intl';

import { SectionHeading } from '../SectionHeading';

import { HudButton } from '@/components/hud';

export function ProfileSectionHeader({
    title,
    editing,
    onToggle,
}: {
    title: string;
    editing: boolean;
    onToggle?: () => void;
}) {
    const t = useTranslations('units.view.profile');

    return (
        <SectionHeading
            aside={
                onToggle ? (
                    <HudButton
                        aria-pressed={editing}
                        className="rounded-lg border border-hud-rule px-2 py-1 text-xs"
                        onClick={onToggle}
                    >
                        {editing ? t('done') : t('edit')}
                    </HudButton>
                ) : undefined
            }
        >
            {title}
        </SectionHeading>
    );
}
