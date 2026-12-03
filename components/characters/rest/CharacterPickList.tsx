'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { useCheckedIds } from '@/lib/hooks/common';
import type { CharacterListItem } from '@/types/characters';

interface CharacterPickListProps {
    characters: CharacterListItem[];
    checked: ReturnType<typeof useCheckedIds>;
    suffix?: (c: CharacterListItem) => string;
}

export function CharacterPickList({
    characters,
    checked,
    suffix,
}: CharacterPickListProps) {
    return (
        <ul className="space-y-1">
            {characters.map((c) => (
                <li key={c.id}>
                    <Label
                        variant="plain"
                        className="flex min-h-10 items-center gap-3 text-sm"
                    >
                        <Checkbox
                            aria-label={c.name}
                            checked={checked.picked.has(c.id)}
                            onCheckedChange={() => checked.toggle(c.id)}
                        />
                        {c.name}
                        {suffix?.(c)}
                    </Label>
                </li>
            ))}
        </ul>
    );
}
