'use client';

import { useTranslations } from 'next-intl';
import { Eye, EyeOff, Layers, type LucideIcon, Plus } from 'lucide-react';

import { blocksSeenBy } from '../viewer-blocks';

import { HudButton, HudIconButton } from '@/components/hud';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';

export function LayersPanel<Id extends string>({
    editor,
    nameOf,
    warnOffText,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: Id): string;
    warnOffText: string;
}) {
    const t = useTranslations('battleInterface.editor');

    const { draft, view, selected, edit, def } = editor;

    const { registry, toggleBlock } = def.hud;

    const ids = blocksSeenBy(registry, view.viewer);

    const off = ids.filter((id) => !draft.blocks[id]);

    const fits = (id: Id) => !!toggleBlock(draft.blocks, id, true);

    return (
        <section
            aria-label={t('layers')}
            className="flex min-h-0 flex-1 flex-col gap-2"
        >
            <div className="flex items-center gap-2">
                <Layers className="size-5 text-hud-accent-fg" aria-hidden />
                <h2 className="hud-sc flex-1 text-lg text-hud-ink">
                    {t('layers')}
                </h2>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <HudButton
                            aria-label={t('add')}
                            title={t('add')}
                            disabled={!off.length}
                            className="flex size-8 items-center justify-center rounded-lg border border-hud-line"
                        >
                            <Plus className="size-4" aria-hidden />
                        </HudButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {off.map((id) => (
                            <DropdownMenuItem
                                key={id}
                                disabled={!fits(id)}
                                onSelect={() => {
                                    edit.toggle(id, true);
                                    selected.select(id);
                                }}
                            >
                                {nameOf(id)}
                                {!fits(id) && (
                                    <span className="text-xs text-hud-muted">
                                        {t('noRoom')}
                                    </span>
                                )}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            {/* the padding keeps focus rings inside the scroller */}
            <ul className="-m-1 min-h-0 flex-1 space-y-1 overflow-y-auto p-1">
                {ids.map((id) => {
                    const Icon: LucideIcon = def.icons[id];

                    const { required, warnOff } = registry.blocks[id];

                    const on = !!draft.blocks[id];

                    const active = selected.id === id;

                    const name = nameOf(id);

                    const stuck = !on && !fits(id);

                    return (
                        <li key={id} data-testid={`row-${id}`}>
                            <div
                                className={cn(
                                    'flex items-center gap-1 rounded-lg pr-1',
                                    active && 'bg-hud-accent text-hud-accent-ink'
                                )}
                            >
                                <HudButton
                                    aria-pressed={active}
                                    onClick={() => selected.select(id)}
                                    className={cn(
                                        'flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-sm',
                                        !on && !active && 'text-hud-faint'
                                    )}
                                >
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden
                                    />
                                    <span className="truncate">{name}</span>
                                </HudButton>
                                <HudIconButton
                                    aria-label={t('show', { name })}
                                    aria-pressed={on}
                                    title={
                                        required
                                            ? t('required')
                                            : stuck
                                              ? t('noRoom')
                                              : t('show', { name })
                                    }
                                    disabled={required || stuck}
                                    onClick={() => edit.toggle(id, !on)}
                                >
                                    {on || required ? (
                                        <Eye className="size-4" aria-hidden />
                                    ) : (
                                        <EyeOff
                                            className="size-4"
                                            aria-hidden
                                        />
                                    )}
                                </HudIconButton>
                            </div>
                            {!on && !required && warnOff && (
                                <p className="px-2 text-xs text-hud-muted">
                                    {warnOffText}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
