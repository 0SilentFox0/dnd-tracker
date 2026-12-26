'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';

import { D100Input } from './D100Input';

import { AiRollButton } from '@/components/battle/hud/DiceInput';
import { HudButton } from '@/components/hud';
import type { ConditionTestPanelProps } from '@/components/systems/types';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useText } from '@/lib/hooks/systems-kit';
import { cn } from '@/lib/utils';
import { useConditionTestPanel } from '@/systems/wfrp/hooks/useConditionTestPanel';

const SOURCES = ['server', 'manual'] as const;

const btn =
    'h-10 w-full border border-white/25 px-2 text-left text-sm text-[var(--bone)] disabled:opacity-50';

/** Ticked under one condition, a power rides with the test of that one only */
function PowerChecks({
    powers,
    ticked,
    onTick,
}: {
    powers: { key: string; source: string }[];
    ticked: string | null;
    onTick(key: string | null): void;
}) {
    const t = useTranslations('battleWfrp.ui.test');

    const uid = useId();

    return powers.map((w) => (
        <div key={w.key} className="mt-2 flex items-center gap-2">
            <Checkbox
                id={`${uid}-${w.key}`}
                checked={ticked === w.key}
                onCheckedChange={(v) => onTick(v === true ? w.key : null)}
            />
            <Label
                htmlFor={`${uid}-${w.key}`}
                variant="plain"
                className="text-sm"
            >
                {t('power', { source: w.source })}
            </Label>
        </div>
    ));
}

export function ConditionTestPanel({ hero }: ConditionTestPanelProps) {
    const t = useTranslations('battleWfrp.ui.test');

    const tf = useTranslations('battleWfrp.ui.fortune');

    const text = useText();

    const panel = useConditionTestPanel(hero);

    const [open, setOpen] = useState<string | null>(null);

    const [power, setPower] = useState<{
        condition: string;
        key: string;
    } | null>(null);

    const [source, setSource] = useState<(typeof SOURCES)[number]>('server');

    if (!panel) return null;

    const run = (key: string, roll?: number) => {
        setOpen(null);
        panel.attempt(
            key,
            roll,
            power?.condition === key ? power.key : undefined
        );
        setPower(null);
    };

    return (
        <div className="mt-2 space-y-1.5">
            {panel.items.map(
                ({ key, label, stand, testable, fortune, powers }) => (
                    <div key={key}>
                        {testable && (
                            <HudButton
                                type="button"
                                disabled={panel.isPending}
                                aria-expanded={open === key}
                                className={btn}
                                onClick={() =>
                                    stand
                                        ? run(key)
                                        : setOpen(open === key ? null : key)
                                }
                            >
                                {stand
                                    ? t('stand')
                                    : t('attempt', { condition: text(label) })}
                            </HudButton>
                        )}
                        {fortune && (
                            <HudButton
                                type="button"
                                disabled={panel.isPending}
                                className={cn(btn, testable && 'mt-1')}
                                onClick={() => panel.removeWithFortune(key)}
                            >
                                {tf('removeCondition')} · {text(label)}
                            </HudButton>
                        )}
                        {testable && open === key && (
                            <div className="pb-1">
                                <PowerChecks
                                    powers={powers}
                                    ticked={
                                        power?.condition === key
                                            ? power.key
                                            : null
                                    }
                                    onTick={(picked) =>
                                        setPower(
                                            picked
                                                ? {
                                                      condition: key,
                                                      key: picked,
                                                  }
                                                : null
                                        )
                                    }
                                />
                                <div className="mt-2 grid h-9 grid-cols-2 border border-white/20">
                                    {SOURCES.map((m) => (
                                        <HudButton
                                            key={m}
                                            type="button"
                                            aria-pressed={source === m}
                                            onClick={() => setSource(m)}
                                            className={cn(
                                                'border-l border-white/20 text-sm first:border-l-0',
                                                source === m
                                                    ? 'bg-white/10 font-bold text-[var(--ink)]'
                                                    : 'text-hud-soft'
                                            )}
                                        >
                                            {t(
                                                m === 'server'
                                                    ? 'auto'
                                                    : 'manual'
                                            )}
                                        </HudButton>
                                    ))}
                                </div>
                                {source === 'manual' ? (
                                    <D100Input
                                        onRoll={(roll) => run(key, roll)}
                                    />
                                ) : (
                                    <div className="mt-2">
                                        <AiRollButton
                                            onClick={() => run(key)}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )
            )}
        </div>
    );
}
