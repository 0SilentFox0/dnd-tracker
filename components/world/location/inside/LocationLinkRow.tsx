'use client';

import type { ReactNode } from 'react';
import { X } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';

export function LocationLinkRow({
    name,
    meta,
    missing,
    action,
    removeLabel,
    onRemove,
}: {
    name: string;
    meta?: string;
    missing?: { label: string };
    action?: ReactNode;
    removeLabel: string;
    onRemove: () => void;
}) {
    return (
        <li className="flex items-center gap-2">
            {missing ? (
                <HudPill tone="npc">{missing.label}</HudPill>
            ) : (
                <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
            )}
            {missing ? <span className="flex-1" /> : null}
            {meta ? <HudPill tone="meta">{meta}</HudPill> : null}
            {action}
            <HudIconButton aria-label={removeLabel} onClick={onRemove}>
                <X aria-hidden />
            </HudIconButton>
        </li>
    );
}
