'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { SPOTS } from '../../rules/combat/constants';
import { PERCENTILE_SIDES } from '../../rules/percentile/input';

import { DieInput } from '@/components/battle/hud/DiceInput';
import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';
import type { WfrpAttackMods } from '@/systems/wfrp/rules/percentile/fortune/fortune';

type Patch = { [K in keyof WfrpAttackMods]?: WfrpAttackMods[K] | undefined };

interface AttackModsPickerProps {
    mods: WfrpAttackMods;
    set: (patch: Patch) => void;
    kind: 'melee' | 'ranged' | null;
    helpless: boolean;
    canFeint?: boolean;
    canTrade?: boolean;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div
            role="group"
            aria-label={label}
            className="mt-1 flex h-9 flex-wrap border border-white/20"
        >
            {children}
        </div>
    );
}

function Toggle({
    on,
    onClick,
    children,
}: {
    on: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <HudButton
            type="button"
            aria-pressed={on}
            onClick={onClick}
            className={cn(
                'flex-1 border-l border-white/20 px-1 text-sm first:border-l-0',
                on ? 'bg-white/10 font-bold text-[var(--ink)]' : 'text-hud-soft'
            )}
        >
            {children}
        </HudButton>
    );
}

const MELEE_FLAGS = ['enclosed', 'badFooting', 'grapple'] as const;

export function AttackModsPicker({
    mods,
    set,
    kind,
    helpless,
    canFeint = false,
    canTrade = false,
}: AttackModsPickerProps) {
    const t = useTranslations('battleWfrp.ui.attackMods');

    const tf = useTranslations('battleWfrp.ui.fortune');

    return (
        <div className="mt-3">
            <div className="text-sm text-[var(--hud-muted)]">{t('title')}</div>
            <Row label={t('calledShot')}>
                <Toggle
                    on={!mods.calledShot}
                    onClick={() => set({ calledShot: undefined })}
                >
                    {t('off')}
                </Toggle>
                {SPOTS.map((spot) => (
                    <Toggle
                        key={spot}
                        on={mods.calledShot === spot}
                        onClick={() => set({ calledShot: spot })}
                    >
                        {tf(`locations.${spot}`)}
                    </Toggle>
                ))}
            </Row>
            <Row label={t('highGround')}>
                <Toggle
                    on={!mods.highGround}
                    onClick={() => set({ highGround: undefined })}
                >
                    {t('off')}
                </Toggle>
                <Toggle
                    on={mods.highGround === 'attacker'}
                    onClick={() => set({ highGround: 'attacker' })}
                >
                    {t('highAttacker')}
                </Toggle>
                <Toggle
                    on={mods.highGround === 'defender'}
                    onClick={() => set({ highGround: 'defender' })}
                >
                    {t('highDefender')}
                </Toggle>
            </Row>
            <Row label={t('situation')}>
                {kind === 'ranged' && (
                    <Toggle
                        on={!!mods.cover}
                        onClick={() =>
                            set({ cover: mods.cover ? undefined : true })
                        }
                    >
                        {t('cover')}
                    </Toggle>
                )}
                {kind === 'melee' &&
                    MELEE_FLAGS.map((flag) => (
                        <Toggle
                            key={flag}
                            on={!!mods[flag]}
                            onClick={() =>
                                set({ [flag]: mods[flag] ? undefined : true })
                            }
                        >
                            {t(flag)}
                        </Toggle>
                    ))}
                {kind === 'melee' && canFeint && (
                    <Toggle
                        on={!!mods.feint}
                        onClick={() =>
                            set({ feint: mods.feint ? undefined : true })
                        }
                    >
                        {t('feint')}
                    </Toggle>
                )}
                {kind === 'melee' && canTrade && (
                    <Toggle
                        on={!!mods.trade}
                        onClick={() =>
                            set({ trade: mods.trade ? undefined : true })
                        }
                    >
                        {t('trade')}
                    </Toggle>
                )}
            </Row>
            {helpless && (
                <div className="mt-1 flex items-center gap-2 text-sm text-hud-soft">
                    {t('helplessRoll')}
                    <DieInput
                        label={t('helplessRoll')}
                        sides={PERCENTILE_SIDES}
                        value={mods.helplessRoll}
                        onChange={(v) => set({ helplessRoll: v })}
                        strict
                        className="h-8 w-16 border border-white/25 bg-black/30 px-1 text-center text-[var(--ink)]"
                    />
                </div>
            )}
        </div>
    );
}
