'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Copy, MoreVertical, Move, Pencil, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCopyToClipboard } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import type { SpellGroup } from '@/types/content/spells';

interface SpellCardMenuProps {
    spell: { id: string; spellGroup?: SpellListRow['spellGroup'] };
    editHref: string;
    spellGroups: SpellGroup[];
    actions?: {
        onRemoveFromGroup?: (spellId: string) => void;
        onMoveToGroup?: (spellId: string, groupId: string | null) => void;
    };
}

export function SpellCardMenu({
    spell,
    editHref,
    spellGroups,
    actions,
}: SpellCardMenuProps) {
    const t = useTranslations('spells.card');

    const ta = useTranslations('common.actions');

    const tg = useTranslator('gameTerms');

    const { copy } = useCopyToClipboard();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-lg border border-hud-accent/30"
                    aria-label={t('menu')}
                >
                    <MoreVertical className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                    <Link href={editHref}>
                        <Pencil className="mr-2 size-4" />
                        {ta('edit')}
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void copy(spell.id)}>
                    <Copy className="mr-2 size-4" />
                    {t('copyId')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                        <Move className="mr-2 size-4" />
                        {t('moveToGroup')}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                        <DropdownMenuItem
                            onClick={() => actions?.onMoveToGroup?.(spell.id, null)}
                        >
                            {tg('ungrouped.spellGroup')}
                        </DropdownMenuItem>
                        {spellGroups.map((group) => (
                            <DropdownMenuItem
                                key={group.id}
                                onClick={() =>
                                    actions?.onMoveToGroup?.(spell.id, group.id)
                                }
                            >
                                {group.name}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuSubContent>
                </DropdownMenuSub>
                {spell.spellGroup && actions?.onRemoveFromGroup && (
                    <DropdownMenuItem
                        onClick={() => actions.onRemoveFromGroup?.(spell.id)}
                    >
                        <X className="mr-2 size-4" />
                        {t('removeFromGroup')}
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
