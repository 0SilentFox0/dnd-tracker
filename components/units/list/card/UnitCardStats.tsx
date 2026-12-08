'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, Footprints, type LucideIcon, Skull, Star, Swords, Target, Zap } from 'lucide-react';

import { HeartBadge, ShieldBadge, TallHexBadge } from '@/components/common/badges';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format';
import type { UnitCardModel } from '@/lib/utils/units/card-model';

const RULE = 'mt-4 border-t border-hud-faint-deco/50 pt-4';

function Stat({ caption, children }: { caption: string; children: ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col items-center gap-1">
            {children}
            <span className="truncate text-sm text-hud-muted">{caption}</span>
        </div>
    );
}

function IconValue({ icon: Icon, value }: { icon: LucideIcon; value: ReactNode }) {
    return (
        <span className="flex h-25 flex-col items-center justify-end gap-2">
            <Icon aria-hidden className="size-10 text-hud-muted" />
            <b className="hud-num hud-stat text-3xl leading-none text-hud-ink">{value}</b>
        </span>
    );
}

function SideValue({
    icon: Icon,
    value,
    caption,
    accent = false,
}: {
    icon: LucideIcon;
    value: ReactNode;
    caption: string;
    accent?: boolean;
}) {
    return (
        <div className="flex min-w-0 items-start gap-3">
            <Icon
                aria-hidden
                className={cn('mt-0.5 size-11 shrink-0 text-hud-muted', accent && 'text-hud-accent-fg')}
            />
            <div className="flex min-w-0 flex-col">
                <b className="hud-num hud-stat text-3xl leading-none text-hud-ink">{value}</b>
                <span className="truncate text-sm text-hud-muted">{caption}</span>
            </div>
        </div>
    );
}

export function UnitCardStats({ model }: { model: UnitCardModel }) {
    const t = useTranslations('units.card.stats');

    const tg = useTranslations('gameTerms.abilities');

    const { stats } = model;

    const primary = model.actions[0];

    const PrimaryIcon = primary?.kind === 'ranged' ? Target : Swords;

    const secondary = [
        stats.cr === null ? null : (
            <SideValue key="cr" icon={Skull} accent value={stats.cr} caption={t('cr')} />
        ),
        stats.xp === null ? null : (
            <SideValue key="xp" icon={Star} value={stats.xp} caption={t('xp')} />
        ),
        stats.passivePerception === null ? null : (
            <SideValue
                key="perception"
                icon={Eye}
                value={stats.passivePerception}
                caption={t('perception')}
            />
        ),
    ].filter(Boolean);

    return (
        <div className="min-w-0 rounded-xl border border-hud-accent/25 bg-hud-field/40 p-4 @5xl:w-104">
            <div className="flex items-end justify-between gap-3">
                <div className="flex shrink-0 items-end gap-3">
                    <Stat caption={t('hp')}>
                        <HeartBadge size="lg" value={model.hp} label={t('hp')} />
                    </Stat>
                    <Stat caption={t('ac')}>
                        <ShieldBadge size="lg" value={model.ac} label={t('ac')} />
                    </Stat>
                </div>
                <div className="grid min-w-0 flex-1 grid-cols-2 divide-x divide-hud-faint-deco/50 self-stretch">
                    <Stat caption={t('initiative')}>
                        <IconValue icon={Zap} value={signed(stats.initiative)} />
                    </Stat>
                    <Stat caption={t('speed')}>
                        <IconValue icon={Footprints} value={stats.speed} />
                    </Stat>
                </div>
            </div>
            {secondary.length > 0 && (
                <div className={cn(RULE, 'flex flex-wrap justify-around gap-4')}>{secondary}</div>
            )}
            <div className={cn(RULE, 'grid grid-cols-6 gap-1.5')}>
                {model.abilities.map(a => (
                    <TallHexBadge
                        key={a.key}
                        value={signed(a.mod)}
                        label={tg(`${a.key}.label`)}
                        short={tg(`${a.key}.short`)}
                        score={a.score}
                        tone={a.high ? 'accent' : 'neutral'}
                    />
                ))}
            </div>
            {primary && (
                <div className={cn(RULE, 'flex items-center gap-3')}>
                    <span className="hud-num hud-stat rounded-lg border border-hud-accent px-4 py-2 text-2xl leading-none text-hud-accent-fg">
                        {signed(primary.toHit)}
                    </span>
                    <PrimaryIcon aria-hidden className="size-6 shrink-0 text-hud-muted" />
                    <span className="hud-num hud-stat min-w-0 text-xl break-words text-hud-ink">
                        {primary.damage} {primary.damageType}
                    </span>
                </div>
            )}
        </div>
    );
}
