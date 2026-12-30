'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { useInCornerStack } from '@/components/battle/scene/layout/CornerStack';
import {
    useMapStripSlot,
    useNoticeStack,
} from '@/components/battle/scene/layout/MapStrip';
import { HUD_SURFACE, HudButton } from '@/components/hud';
import { systemUiByKey } from '@/components/systems';
import { useActionResult, useBattleRules } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import { cn } from '@/lib/utils';
import { ruleSystemByKey } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { ActionResultFx } from '@/types/battle/scene';

const TONE = {
    hit: 'text-hud-bad',
    crit: 'text-hud-accent-fg',
    miss: 'text-hud-muted',
} as const;

// desktop always renders the card in CornerStack, so "fixed" only applies on phones before the stack appears
const PLACEMENT = {
    slot: 'mb-1',
    stack: '',
    corner: 'w-[300px]',
    fixed: 'fixed inset-x-4 top-14 z-50 mx-auto max-w-md',
} as const;

function SystemLines({
    system,
    hit,
    exact,
    saves,
}: {
    system?: SystemSlot;
    hit: boolean;
    exact: boolean;
    saves?: Extract<ActionResultFx, { kind: 'spell' }>['saves'];
}) {
    const Result = system && systemUiByKey(system.key)?.ActionResult;

    return Result ? (
        <Result details={system} hit={hit} exact={exact} saves={saves} />
    ) : null;
}

type AttackFx = Exclude<ActionResultFx, { kind: 'spell' }>;

type ResultT = ReturnType<typeof useTranslations<'battle.result'>>;

const strikeText = (
    t: ResultT,
    s: { kind: 'hit' | 'crit' | 'miss'; damage: number; downed: boolean }
) =>
    s.kind === 'miss'
        ? t('miss')
        : `${s.kind === 'crit' ? t('critPrefix') : ''}−${s.damage}${s.downed ? ` · ${t('downed')}` : ''}`;

function AttackBody({ fx }: { fx: AttackFx }) {
    const t = useTranslations('battle.result');

    const text = useText();

    const { serverJudged } = useBattleRules();

    const critFail = fx.kind === 'miss' ? fx.critFail : undefined;

    const effect = fx.kind === 'miss' ? critFail : fx.critEffect;

    return (
        <>
            <div
                className={cn(
                    'hud-sc text-lg font-extrabold tracking-[.08em]',
                    critFail ? 'text-hud-bad' : TONE[fx.kind]
                )}
            >
                {critFail ? t('critFail') : t(`title.${fx.kind}`)}
            </div>
            {fx.strikes && fx.strikes.length > 1 ? (
                <ul className="mt-1 space-y-0.5 text-sm">
                    {fx.strikes.map((s, i) => (
                        <li key={i} className="flex justify-between gap-3">
                            <span className="truncate">
                                {s.targetName}
                                {s.splash ? ` · ${t('splash')}` : ''}
                            </span>
                            <span className={cn('shrink-0', TONE[s.kind])}>
                                {strikeText(t, s)}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : fx.kind === 'miss' ? (
                serverJudged ? (
                    <>
                        <div className="mt-1 text-sm">{fx.targetName}</div>
                        <SystemLines
                            system={fx.system}
                            hit={false}
                            exact={!!fx.exact}
                        />
                    </>
                ) : (
                    <div className="mt-1 text-sm">
                        {fx.targetName} · d20 {fx.d20} · AC {fx.known}
                    </div>
                )
            ) : (
                <>
                    <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate">
                            {fx.targetName}
                            {fx.downed ? ` · ${t('downed')}` : ''}
                        </span>
                        {fx.damage > 0 && (
                            <span
                                className={cn(
                                    'hud-sc shrink-0 text-2xl font-extrabold',
                                    TONE[fx.kind]
                                )}
                            >
                                −{fx.damage}
                            </span>
                        )}
                    </div>
                    <SystemLines system={fx.system} hit exact={!!fx.exact} />
                </>
            )}
            {effect && (
                <div className="mt-1 text-sm">
                    <b className="hud-sc">{text(effect.name)}</b>
                    {effect.flavor && (
                        <span className="text-hud-soft italic">
                            {' '}
                            · {text(effect.flavor)}
                        </span>
                    )}
                </div>
            )}
            {fx.retaliation && (
                <div className="mt-1 text-sm text-hud-bad">
                    {text(
                        dynamicTextRef(fx.retaliation.resultKey, {
                            name: fx.retaliation.name,
                            outcome:
                                fx.retaliation.damage > 0
                                    ? `−${fx.retaliation.damage}`
                                    : t('miss'),
                        })
                    )}
                </div>
            )}
        </>
    );
}

function SpellBody({ fx }: { fx: Extract<ActionResultFx, { kind: 'spell' }> }) {
    const t = useTranslations('battle.result');

    return (
        <>
            <div className="hud-sc text-lg font-extrabold tracking-[.06em] text-hud-ink">
                {fx.spellName}
            </div>
            <SystemLines system={fx.system} hit exact saves={fx.saves} />
            {fx.countered ? (
                <div className="mt-1 text-sm text-[var(--hud-muted)]">
                    {t('countered')}
                </div>
            ) : fx.changes.length > 0 ? (
                <ul className="mt-1 space-y-0.5 text-sm">
                    {fx.changes.map((c) => (
                        <li key={c.name} className="flex justify-between gap-3">
                            <span className="truncate">{c.name}</span>
                            <span
                                className={cn(
                                    'shrink-0',
                                    c.change > 0
                                        ? 'text-hud-bad'
                                        : 'text-hud-good'
                                )}
                            >
                                {c.change > 0
                                    ? `−${c.change}`
                                    : `+${-c.change}`}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : fx.system &&
              ruleSystemByKey(fx.system.key)?.combat.details?.failed(
                  fx.system
              ) ? null : (
                <div className="mt-1 text-sm text-[var(--hud-muted)]">
                    {fx.targetCount > 0
                        ? t('appliedTargets', { count: fx.targetCount })
                        : t('applied')}
                </div>
            )}
        </>
    );
}

export function ActionResultCard() {
    const t = useTranslations('battle.result');

    const tu = useTranslations('common.ui');

    const { fx, close } = useActionResult();

    const slot = useMapStripSlot();

    const stack = useNoticeStack();

    const corner = useInCornerStack();

    if (!fx) return null;

    const placement = slot
        ? 'slot'
        : stack
          ? 'stack'
          : corner
            ? 'corner'
            : 'fixed';

    const card = (
        <div
            role="status"
            aria-label={t('aria')}
            onClick={close}
            className={cn(
                HUD_SURFACE,
                'relative animate-[hud-fade_.2s] cursor-pointer border border-hud-line bg-hud-surface/95 py-2 pr-9 pl-3 text-[var(--ink)]',
                PLACEMENT[placement]
            )}
        >
            {fx.kind === 'spell' ? (
                <SpellBody fx={fx} />
            ) : (
                <AttackBody fx={fx} />
            )}
            <HudButton
                type="button"
                aria-label={tu('close')}
                onClick={close}
                className="absolute top-1 right-1 flex size-8 items-center justify-center text-[var(--hud-muted)]"
            >
                <X className="size-4" />
            </HudButton>
        </div>
    );

    const target = slot ?? stack;

    return target ? createPortal(card, target) : card;
}
