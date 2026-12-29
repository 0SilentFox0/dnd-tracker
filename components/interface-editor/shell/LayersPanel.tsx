'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    Eye,
    EyeOff,
    Layers,
    type LucideIcon,
    Monitor,
    Plus,
} from 'lucide-react';

import { PanelHeading } from './PanelHeading';

import { HudButton, HudIconButton } from '@/components/hud';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import { isCopy } from '@/lib/utils/common/hud-layout';

const reveal = (row: HTMLLIElement | null) =>
    row?.scrollIntoView?.({ block: 'nearest' });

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

    const [open, setOpen] = useState(true);

    const { registry, toggleBlock } = def.hud;

    // rows of copies are not drawn here yet
    const ids = def.hud
        .seenBy(draft.blocks, view.viewer)
        .filter((key): key is Id => !isCopy(key));

    const off = ids.filter((id) => !draft.blocks[id]);

    const fits = (id: Id) => !!toggleBlock(draft.blocks, id, true);

    return (
        <section
            aria-label={t('layers')}
            className="flex min-h-0 flex-1 flex-col gap-2"
        >
            <PanelHeading icon={Layers} title={t('layers')}>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <HudButton
                            aria-label={t('add')}
                            title={t('add')}
                            disabled={!off.length}
                            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hud-line bg-hud-inset text-hud-ink"
                        >
                            <Plus className="size-5" aria-hidden />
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
            </PanelHeading>
            <HudButton
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg border border-hud-accent/30 bg-gradient-to-b from-hud-accent/25 to-hud-accent/10 px-3 text-left text-base font-semibold text-hud-ink"
            >
                <Monitor className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                    {t(`root.${def.key}`)}
                </span>
                <ChevronDown
                    className={cn('size-4 shrink-0', !open && '-rotate-90')}
                    aria-hidden
                />
            </HudButton>
            {/* the padding keeps focus rings inside the scroller */}
            <ul
                hidden={!open}
                data-ie-keys=""
                className="ie-tree -m-1 min-h-0 flex-1 overflow-y-auto p-1"
            >
                {ids.map((id) => {
                    const Icon: LucideIcon = def.icons[id];

                    const { required, warnOff } = registry.blocks[id];

                    const on = !!draft.blocks[id];

                    const active = selected.id === id;

                    const name = nameOf(id);

                    const stuck = !on && !fits(id);

                    return (
                        <li
                            key={id}
                            ref={active ? reveal : undefined}
                            data-testid={`row-${id}`}
                        >
                            <span className="ie-node" aria-hidden />
                            <div
                                className={cn(
                                    'flex items-center gap-1 rounded-lg border pr-1',
                                    active
                                        ? 'border-hud-accent bg-gradient-to-r from-hud-accent/30 to-hud-accent/10 text-hud-ink'
                                        : 'border-transparent'
                                )}
                            >
                                <HudButton
                                    data-key={id}
                                    aria-pressed={active}
                                    onClick={() => selected.select(id)}
                                    className={cn(
                                        'flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left text-base',
                                        !on && !active && 'text-hud-faint'
                                    )}
                                >
                                    <Icon
                                        className="size-5 shrink-0"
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
                                    className="text-hud-muted"
                                    onClick={() => edit.toggle(id, !on)}
                                >
                                    {on || required ? (
                                        <Eye className="size-5" aria-hidden />
                                    ) : (
                                        <EyeOff
                                            className="size-5"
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
