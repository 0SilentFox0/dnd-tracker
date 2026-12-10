'use client';

import { SectionHeading } from './SectionHeading';

import { HudButton } from '@/components/hud';

export function ProfileSectionHeader({
    title,
    editing,
    toggle,
}: {
    title: string;
    editing: boolean;
    toggle?: { label: { edit: string; done: string }; onToggle: () => void };
}) {
    return (
        <SectionHeading
            aside={
                toggle ? (
                    <HudButton
                        aria-pressed={editing}
                        className="rounded-lg border border-hud-rule px-2 py-1 text-sm"
                        onClick={toggle.onToggle}
                    >
                        {editing ? toggle.label.done : toggle.label.edit}
                    </HudButton>
                ) : undefined
            }
        >
            {title}
        </SectionHeading>
    );
}
