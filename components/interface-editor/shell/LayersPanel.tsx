'use client';

import { type MouseEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    Copy,
    Eye,
    EyeOff,
    Layers,
    Lock,
    LockOpen,
    type LucideIcon,
    Monitor,
    Plus,
} from 'lucide-react';

import { atElement } from '../at-element';
import { PanelHeading } from './PanelHeading';

import { HudButton, HudIconButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import {
    baseOf,
    copyOf,
    type HudKey,
    isCopy,
} from '@/lib/utils/common/hud-layout';

const reveal = (row: HTMLLIElement | null) =>
    row?.scrollIntoView?.({ block: 'nearest' });

const ROW_BUTTON =
    'ie-row-action shrink-0 text-hud-muted aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

/** The eye and the lock of a row */
function RowActions<Id extends string>({
    editor,
    id,
    name,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
    name: string;
}) {
    const t = useTranslations('battleInterface.editor');

    const { draft, selected, edit, def, say } = editor;

    const copy = isCopy(id);

    const { registry, toggleBlock } = def.hud;

    const place = draft.blocks[id];

    const on = !!place;

    const locked = !!place?.lock;

    const stuck = !on && !toggleBlock(draft.blocks, id, true);

    const mustStay = registry.blocks[baseOf<Id>(id)].required && !copy;

    const eyeReason = mustStay
        ? t('required')
        : stuck
          ? t('noRoom')
          : locked && t('lockedNote');

    const toggle = (e: MouseEvent) => {
        if (stuck) return say({ reason: 'noRoom', name: id }, atElement(e));

        edit.toggle(id, !on, atElement(e));

        // a block just shown is pointed out on the stage
        if (!on) selected.select(id);
    };

    const eyeLabel = t(copy ? 'removeCopy' : 'show', { name });

    return (
        <>
            <HudIconButton
                aria-label={eyeLabel}
                aria-pressed={on}
                aria-disabled={!!eyeReason || undefined}
                title={eyeReason || eyeLabel}
                className={ROW_BUTTON}
                onClick={toggle}
            >
                {on || mustStay ? (
                    <Eye className="size-5" aria-hidden />
                ) : (
                    <EyeOff className="size-5" aria-hidden />
                )}
            </HudIconButton>
            <HudIconButton
                aria-label={t('lockBlock', { name })}
                aria-pressed={locked}
                aria-disabled={!on || undefined}
                title={on ? t('lockBlock', { name }) : t('hiddenBlock')}
                className={cn(ROW_BUTTON, locked && 'text-hud-accent-fg')}
                onClick={(e) =>
                    on
                        ? edit.lock(id, !locked)
                        : say({ reason: 'off', name: id }, atElement(e))
                }
            >
                {locked ? (
                    <Lock className="size-4" aria-hidden />
                ) : (
                    <LockOpen className="size-4" aria-hidden />
                )}
            </HudIconButton>
        </>
    );
}

function LayerRow<Id extends string>({
    editor,
    id,
    nameOf,
    warnOffText,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
    nameOf(id: HudKey<Id>): string;
    warnOffText: string;
}) {
    const t = useTranslations('battleInterface.editor');

    const { draft, view, selected, def } = editor;

    const base = baseOf<Id>(id);

    const name = nameOf(id);

    const copy = isCopy(id);

    const Icon: LucideIcon = def.icons[base];

    const { registry, audienceOf } = def.hud;

    const { required, warnOff } = registry.blocks[base];

    const place = draft.blocks[id];

    const on = !!place;

    const active = selected.id === id;

    const folded = !!view.resolved?.folded.includes(id);

    const audience = copy ? audienceOf(draft.blocks, id) : null;

    return (
        <li
            ref={active ? reveal : undefined}
            data-testid={`row-${id}`}
            data-copy={copy || undefined}
        >
            <span className="ie-node" aria-hidden />
            <div
                className={cn(
                    'flex items-center rounded-lg border pr-0.5',
                    active
                        ? 'border-hud-accent bg-gradient-to-r from-hud-accent/30 to-hud-accent/10 text-hud-ink'
                        : 'border-transparent'
                )}
            >
                <HudButton
                    data-key={id}
                    aria-label={copy ? name : undefined}
                    aria-pressed={active}
                    title={name}
                    onClick={() => selected.select(id)}
                    className={cn(
                        'ie-layer flex min-w-0 flex-1 items-center gap-1.5 rounded-lg pr-1 pl-1.5 text-left text-base',
                        !on && !active && 'text-hud-faint'
                    )}
                >
                    {copy ? (
                        <Copy className="size-4 shrink-0" aria-hidden />
                    ) : (
                        <Icon
                            className="size-5 shrink-0 max-[1599px]:size-4"
                            aria-hidden
                        />
                    )}
                    <span className="truncate">
                        {copy ? nameOf(base) : name}
                    </span>
                    {audience && (
                        <HudPill tone="meta">{t(`badges.${audience}`)}</HudPill>
                    )}
                </HudButton>
                <RowActions editor={editor} id={id} name={name} />
            </div>
            {on && folded && (
                <p className="px-2 text-xs text-hud-muted">
                    {t('foldedRow', { width: view.screen.w })}
                </p>
            )}
            {!on && !required && !copy && warnOff && (
                <p className="px-2 text-xs text-hud-muted">{warnOffText}</p>
            )}
        </li>
    );
}

/** Turns hidden blocks on and makes copies */
function AddMenu<Id extends string>({
    editor,
    ids,
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    ids: HudKey<Id>[];
    nameOf(id: HudKey<Id>): string;
}) {
    const t = useTranslations('battleInterface.editor');

    const { draft, selected, edit, def } = editor;

    const { registry, toggleBlock } = def.hud;

    const originals = ids.filter((id): id is Id => !isCopy(id));

    const off = originals.filter((id) => !draft.blocks[id]);

    const copyable = originals.filter(
        (id) =>
            registry.blocks[id].copy &&
            draft.blocks[id] &&
            !draft.blocks[copyOf(id)]
    );

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <HudButton
                    aria-label={t('add')}
                    title={t('add')}
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hud-line bg-hud-inset text-hud-ink"
                >
                    <Plus className="size-5" aria-hidden />
                </HudButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border border-hud-line">
                {!off.length && !copyable.length && (
                    <DropdownMenuLabel>{t('nothingToAdd')}</DropdownMenuLabel>
                )}
                {off.map((id) => {
                    const fits = !!toggleBlock(draft.blocks, id, true);

                    return (
                        <DropdownMenuItem
                            key={id}
                            disabled={!fits}
                            onSelect={() => {
                                edit.toggle(id, true);
                                selected.select(id);
                            }}
                        >
                            {nameOf(id)}
                            {!fits && (
                                <span className="text-xs text-hud-muted">
                                    {t('noRoom')}
                                </span>
                            )}
                        </DropdownMenuItem>
                    );
                })}
                {!!off.length && !!copyable.length && (
                    <DropdownMenuSeparator />
                )}
                {copyable.map((id) => (
                    <DropdownMenuItem
                        key={copyOf(id)}
                        onSelect={() => edit.duplicate(id)}
                    >
                        <Copy aria-hidden />
                        {t('duplicateNamed', { name: nameOf(id) })}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function LayersPanel<Id extends string>({
    editor,
    nameOf,
    warnOffText,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: HudKey<Id>): string;
    warnOffText: string;
}) {
    const t = useTranslations('battleInterface.editor');

    const { draft, view, def } = editor;

    const [open, setOpen] = useState(true);

    const ids = def.hud.seenBy(draft.blocks, view.viewer);

    return (
        <section
            aria-label={t('layers')}
            className="flex min-h-0 flex-1 flex-col gap-2"
        >
            <PanelHeading icon={Layers} title={t('layers')}>
                <AddMenu editor={editor} ids={ids} nameOf={nameOf} />
            </PanelHeading>
            <HudButton
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="ie-root flex shrink-0 items-center gap-3 rounded-lg border border-hud-accent/30 bg-gradient-to-b from-hud-accent/25 to-hud-accent/10 px-3 text-left text-base font-semibold text-hud-ink"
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
                className="ie-tree ie-fade -m-1 min-h-0 flex-1 overflow-y-auto p-1"
            >
                {ids.map((id) => (
                    <LayerRow
                        key={id}
                        editor={editor}
                        id={id}
                        nameOf={nameOf}
                        warnOffText={warnOffText}
                    />
                ))}
            </ul>
        </section>
    );
}
