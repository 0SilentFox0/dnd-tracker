'use client';

import { useTranslations } from 'next-intl';

import { AiRollButton } from '@/components/battle/hud/DiceInput';
import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';
import { D100Input } from '@/systems/wfrp/ui/battle/D100Input';

export const SOURCES = ['server', 'manual'] as const;

export type RollSourceMode = (typeof SOURCES)[number];

interface Props {
    source: { value: RollSourceMode; set(mode: RollSourceMode): void };
    onRoll(roll?: number): void;
}

export function RollSource({ source, onRoll }: Props) {
    const t = useTranslations('battleWfrp.ui.test');

    return (
        <div className="pb-1">
            <div className="grid h-9 grid-cols-2 border border-white/20">
                {SOURCES.map((m) => (
                    <HudButton
                        key={m}
                        type="button"
                        aria-pressed={source.value === m}
                        onClick={() => source.set(m)}
                        className={cn(
                            'border-l border-white/20 text-sm first:border-l-0',
                            source.value === m
                                ? 'bg-white/10 font-bold text-[var(--ink)]'
                                : 'text-hud-soft'
                        )}
                    >
                        {t(m === 'server' ? 'auto' : 'manual')}
                    </HudButton>
                ))}
            </div>
            {source.value === 'manual' ? (
                <D100Input onRoll={(roll) => onRoll(roll)} />
            ) : (
                <div className="mt-2">
                    <AiRollButton onClick={() => onRoll()} />
                </div>
            )}
        </div>
    );
}
