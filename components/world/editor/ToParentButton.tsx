'use client';

import { useTranslations } from 'next-intl';
import { CornerLeftUp } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { TOOL_BUTTON } from '@/components/world/nav/ToolButton';
import { cn } from '@/lib/utils';

export function ToParentButton({
    name,
    onClick,
}: {
    name: string;
    onClick(): void;
}) {
    const t = useTranslations('world.toolbar');

    return (
        <HudButton
            type="button"
            aria-label={t('toParent', { name })}
            onClick={onClick}
            className={cn(TOOL_BUTTON, 'world-tool-wide gap-1 px-2 text-sm')}
        >
            <CornerLeftUp aria-hidden />
            <span className="truncate">{name}</span>
        </HudButton>
    );
}
