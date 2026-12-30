import { memo, type ReactNode, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    Flame,
    Frown,
    Hourglass,
    type LucideIcon,
    ScrollText,
    Shield,
    Sparkles,
    Star,
    Swords,
    Zap,
} from 'lucide-react';

import { HpChips } from './HpChips';

import { Portrait } from '@/components/battle/hud';
import { LogEntryDetails } from '@/components/battle/log/LogEntryDetails';
import { HudButton } from '@/components/hud';
import { ParticipantSide } from '@/lib/constants/battle';
import { useServiceActorName } from '@/lib/i18n/react/use-service-actor-name';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { logEntryView } from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { TextRef } from '@/types/text';

const ICON: Partial<Record<BattleAction['actionType'], LucideIcon>> = {
    attack: Swords,
    spell: Sparkles,
    bonus_action: Zap,
    ability: Star,
    end_turn: Hourglass,
    skip_turn: Hourglass,
    morale_skip: Frown,
    retaliation: Shield,
    opportunity: Shield,
};

export const LogEntryCard = memo(function LogEntryCard({
    entry,
    actor,
    open,
    onToggle,
    actions,
    hpChange,
}: {
    entry: BattleAction;
    actor: BattleParticipant | undefined;
    open: boolean;
    onToggle: (actionIndex: number) => void;
    actions?: ReactNode;
    hpChange?: TextRef;
}) {
    const t = useTranslations('battle.log');

    const serviceActorNameOf = useServiceActorName();

    const text = useText();

    const view = useMemo(() => logEntryView(entry), [entry]);

    const Icon =
        view.kind === 'hazard' ? Flame : (ICON[entry.actionType] ?? Sparkles);

    const serviceActorName = serviceActorNameOf(entry.actorId);

    const enemy = entry.actorSide === ParticipantSide.ENEMY;

    return (
        <div
            className={cn(
                'my-1.5 flex gap-2.5 rounded-sm border-l-2 bg-white/[.03] px-2.5 py-2',
                enemy ? 'border-hud-danger/70' : 'border-hud-good-dim/70',
                entry.isCancelled && 'line-through opacity-40'
            )}
        >
            <span className="relative mt-0.5 shrink-0">
                {actor ? (
                    <Portrait participant={actor} size={28} />
                ) : (
                    <span className="flex size-7 items-center justify-center rounded-full bg-white/5 text-[var(--hud-muted)] ring-1 ring-white/10">
                        <ScrollText className="size-3.5" />
                    </span>
                )}
                <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-hud-surface text-hud-ink ring-1 ring-white/15">
                    <Icon className="size-2.5" />
                </span>
            </span>
            <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-baseline gap-1.5 text-xs leading-4">
                    <span
                        className={cn(
                            'hud-sc font-bold',
                            enemy ? 'text-hud-bad' : 'text-hud-good'
                        )}
                    >
                        {actor?.basicInfo.name ??
                            serviceActorName ??
                            (entry.actorName || t('battle'))}
                    </span>
                    <span className="text-[var(--hud-muted)]">
                        ·{' '}
                        {actor && !view.isTrigger
                            ? text(view.kindLabel)
                            : t('triggers')}
                    </span>
                </div>
                <div className="text-sm leading-[18px] font-medium text-[var(--ink)]">
                    {text(view.headline)}
                </div>
                {view.lines.map((line, n) => (
                    <div
                        key={n}
                        className="mt-0.5 text-sm leading-[17px] text-hud-muted"
                    >
                        {text(line)}
                    </div>
                ))}
                <HpChips hp={view.hp} />
                {view.hasDetails && (
                    <HudButton
                        type="button"
                        aria-expanded={open}
                        onClick={() => onToggle(entry.actionIndex)}
                        className="mt-1 flex items-center gap-1 text-xs text-[var(--hud-muted)] hover:text-[var(--ink)]"
                    >
                        <ChevronDown
                            className={cn(
                                'size-3.5 transition-transform',
                                open && 'rotate-180'
                            )}
                        />
                        {open ? t('hideDetails') : t('details')}
                    </HudButton>
                )}
                {open && <LogEntryDetails action={entry} hpChange={hpChange} />}
            </div>
            {actions && <div className="shrink-0 self-start">{actions}</div>}
        </div>
    );
});
