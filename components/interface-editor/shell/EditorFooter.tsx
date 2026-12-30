'use client';

import type { MouseEvent } from 'react';
import { useTranslations } from 'next-intl';
import {
    BookOpen,
    Copy,
    Lock,
    LockOpen,
    type LucideIcon,
    RotateCcw,
    UserRound,
} from 'lucide-react';

import { atElement } from '../at-element';
import { refusalText } from '../refusal-text';

import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import type { HudKey, HudRefusal } from '@/lib/utils/common/hud-layout';

const LOW_MAP_PERCENT = 50;

/** Refusals of the footer tiles that have a wording short enough for their line */
const SHORT = ['noCopy', 'hasCopy', 'off', 'noSelection'] as const;

export function PlayerEyesSwitch({
    checked,
    onCheckedChange,
    thin = false,
}: {
    checked: boolean;
    onCheckedChange(on: boolean): void;
    /** one line, for the row under the stage in preview */
    thin?: boolean;
}) {
    const t = useTranslations('interfaceEditor');

    return (
        <Label
            variant="plain"
            title={t('editor.playerEyesHint')}
            className={cn(
                'ds-panel flex cursor-pointer items-center gap-3 px-3',
                thin ? 'py-1' : 'py-2'
            )}
        >
            <UserRound className="size-5 text-hud-muted" aria-hidden />
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-hud-ink">
                    {t('editor.playerEyes')}
                </span>
                {!thin && (
                    <span className="ie-hint block text-xs text-hud-muted">
                        {t('editor.playerEyesHint')}
                    </span>
                )}
            </span>
            <Switch
                aria-label={t('editor.playerEyes')}
                checked={checked}
                onCheckedChange={onCheckedChange}
            />
        </Label>
    );
}

/** A footer action; an unavailable one stays reachable and says why */
function FooterTile({
    icon: Icon,
    label,
    hint,
    reason,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    hint: string;
    /** why it cannot be used now: `short` is shown, `full` is the tooltip */
    reason?: { short: string; full: string } | false | null;
    onClick(e: MouseEvent): void;
}) {
    return (
        <HudButton
            aria-label={label}
            aria-disabled={!!reason || undefined}
            title={reason ? reason.full : hint}
            onClick={onClick}
            className="ie-tile-button flex shrink-0 items-center gap-2 rounded-lg border border-hud-line px-2 py-1 text-left aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
            <span className="ie-tile-icon flex size-8 shrink-0 items-center justify-center rounded-full border border-hud-accent text-hud-accent-fg">
                <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-hud-ink">
                    {label}
                </span>
                <span className="ie-hint block max-w-48 truncate text-xs text-hud-muted">
                    {reason ? reason.short : hint}
                </span>
            </span>
        </HudButton>
    );
}

/** What to do next, by what is selected or dragged */
function Tip<Id extends string>({
    editor: { selected, draft, def, dragging },
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: HudKey<Id>): string;
}) {
    const t = useTranslations('interfaceEditor');

    const { id } = selected;

    const locked = !!(id && draft.blocks[id]?.lock);

    const tip = dragging
        ? t('editor.tipDrag')
        : !id
          ? // only the battle has blocks that sit elsewhere without a layout
            draft.standard
              ? t(
                    def.key === 'battle'
                        ? 'editor.gridNoteBattle'
                        : 'editor.gridNote'
                )
              : t('editor.tip')
          : locked
            ? t('editor.tipLocked', { name: nameOf(id) })
            : t('editor.tipSelected', { name: nameOf(id) });

    return (
        <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="ie-medallion ie-medallion-tip" aria-hidden>
                <BookOpen className="size-5" />
            </span>
            <div className="min-w-0 text-sm">
                <p className="ie-hint hud-sc text-hud-accent-fg">
                    {t('editor.tipTitle')}
                </p>
                <p className="line-clamp-2 text-hud-muted" title={tip}>
                    {tip}
                </p>
            </div>
        </div>
    );
}

export function EditorFooter<Id extends string>({
    editor,
    nameOf,
    reset,
    eyes,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: HudKey<Id>): string;
    reset: { disabled: boolean; run(): void };
    eyes: { checked: boolean; onCheckedChange(on: boolean): void };
}) {
    const t = useTranslations('interfaceEditor');

    const { view, selected, draft, edit, say, copyBlocked } = editor;

    const { id } = selected;

    const place = id ? draft.blocks[id] : null;

    const locked = !!place?.lock;

    const share = view.openShare ?? view.resolved?.openShare;

    const noCopy = copyBlocked(id);

    const lockWhy = !id
        ? ({ reason: 'noSelection' } as const)
        : !place
          ? ({ reason: 'off', name: id } as const)
          : null;

    const why = (refusal: HudRefusal<HudKey<Id>>) => {
        const full = refusalText(t, refusal, nameOf);

        const key = SHORT.find((reason) => reason === refusal.reason);

        return { full, short: key ? t(`editor.refuseShort.${key}`) : full };
    };

    return (
        <footer
            className={cn(
                HUD_FRAME_PANEL,
                'ie-footer flex items-center gap-3 px-3 py-2'
            )}
        >
            <Tip editor={editor} nameOf={nameOf} />
            {share !== undefined && (
                <p
                    className={cn(
                        'shrink-0 text-sm tabular-nums',
                        share < LOW_MAP_PERCENT && 'text-hud-danger'
                    )}
                >
                    {t('editor.mapVisible', { percent: share })}
                </p>
            )}
            <span
                className="w-px self-stretch bg-hud-faint-deco"
                aria-hidden
            />
            <FooterTile
                icon={RotateCcw}
                label={t('editor.reset')}
                hint={t('editor.resetHint')}
                reason={
                    reset.disabled && {
                        short: t('editor.resetNothing'),
                        full: t('editor.resetNothing'),
                    }
                }
                onClick={() => {
                    if (!reset.disabled) reset.run();
                }}
            />
            <FooterTile
                icon={Copy}
                label={t('editor.duplicate')}
                hint={t('editor.duplicateHint')}
                reason={noCopy && why(noCopy)}
                onClick={(e) => edit.duplicate(id, atElement(e))}
            />
            <FooterTile
                icon={locked ? LockOpen : Lock}
                label={t(locked ? 'editor.unlockElement' : 'editor.lockElement')}
                hint={t(locked ? 'editor.unlockHint' : 'editor.lockHint')}
                reason={lockWhy && why(lockWhy)}
                onClick={(e) => {
                    if (lockWhy) say(lockWhy, atElement(e));
                    else if (id) edit.lock(id, !locked);
                }}
            />
            <PlayerEyesSwitch {...eyes} />
        </footer>
    );
}
