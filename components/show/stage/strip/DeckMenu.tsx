'use client';

import { ChevronDown } from 'lucide-react';

import type { DeckGroups } from './deck-groups';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type DeckOption = { value: string; label: string };

export function DeckMenu({
    label,
    title,
    value,
    groups,
    onPick,
}: {
    label: string;
    title: string;
    value: string | null;
    groups: DeckGroups;
    onPick(id: string): void;
}) {
    const sections: { label?: string; options: DeckOption[] }[] =
        'groups' in groups && groups.groups
            ? groups.groups
            : [{ options: groups.options ?? [] }];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={label}
                className="flex h-8 max-w-full min-w-0 items-center gap-1 rounded-sm px-1 text-hud-text hover:bg-hud-panel-2"
            >
                <span className="hud-label min-w-0 truncate">{title}</span>
                <ChevronDown aria-hidden className="size-4 shrink-0" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="max-h-80 min-w-56 overflow-y-auto"
            >
                <DropdownMenuRadioGroup
                    value={value ?? ''}
                    onValueChange={onPick}
                >
                    {sections.map((section, i) => (
                        <div key={section.label ?? i}>
                            {i > 0 && <DropdownMenuSeparator />}
                            {section.label && (
                                <DropdownMenuLabel>
                                    {section.label}
                                </DropdownMenuLabel>
                            )}
                            {section.options.map((o) => (
                                <DropdownMenuRadioItem
                                    key={o.value}
                                    value={o.value}
                                >
                                    {o.label}
                                </DropdownMenuRadioItem>
                            ))}
                        </div>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
