'use client';

import { useComponentsLine } from '@/lib/hooks/spells';
import { cn } from '@/lib/utils';
import type { Spell } from '@/types/content/spells';

export function SpellComponentsLine({
    spell,
    className,
}: {
    spell: Pick<Spell, 'ingredients' | 'componentFlags' | 'components'>;
    className?: string;
}) {
    const line = useComponentsLine(spell);

    return line ? (
        <p className={cn('text-sm text-hud-muted', className)}>{line}</p>
    ) : null;
}
