'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, Footprints, type LucideIcon, Skull, Star, Swords, Target, Zap } from 'lucide-react';

import { HeartBadge, HexBadge, ShieldBadge } from '@/components/common/badges';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format';
import type { UnitCardModel } from '@/lib/utils/units/card-model';

const RULE = 'mt-3 border-t border-hud-faint-deco/40 pt-3';

function Stat({ caption, children }: { caption: string; children: ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col items-center gap-1">
            {children}
            <span className="truncate text-xs text-hud-muted">{caption}</span>
        </div>
    );
}

function IconValue({ icon: Icon, value }: { icon: LucideIcon; value: ReactNode }) {
    return (
        <span className="flex h-[51px] flex-col items-center justify-end gap-1">
            <Icon aria-hidden className="size-5 text-hud-muted" />
            <b className="hud-num text-xl leading-none text-hud-ink">{value}</b>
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
        <div className="flex min-w-0 flex-col items-center gap-1">
            <span className="flex items-center gap-2">
                <Icon
                    aria-hidden
                    className={cn('size-6 text-hud-muted', accent && 'text-hud-accent-fg')}
                />
                <b className="hud-num text-xl leading-none text-hud-ink">{value}</b>
            </span>
            <span className="truncate text-xs text-hud-muted">{caption}</span>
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
        <div className="min-w-0 rounded-xl border border-hud-accent/30 bg-hud-field/40 p-3 @3xl:w-88">
            <div className="grid grid-cols-4 items-end gap-2">
                <Stat caption={t('hp')}>
                    <HeartBadge value={model.hp} label={t('hp')} />
                </Stat>
                <Stat caption={t('ac')}>
                    <ShieldBadge value={model.ac} label={t('ac')} />
                </Stat>
                <Stat caption={t('initiative')}>
                    <IconValue icon={Zap} value={signed(stats.initiative)} />
                </Stat>
                <Stat caption={t('speed')}>
                    <IconValue icon={Footprints} value={stats.speed} />
                </Stat>
            </div>
            {secondary.length > 0 && (
                <div className={cn(RULE, 'flex flex-wrap justify-around gap-3')}>
                    {secondary}
                </div>
            )}
            <div className={cn(RULE, 'grid grid-cols-6 gap-1')}>
                {model.abilities.map(a => (
                    <div key={a.key} className="flex flex-col items-center">
                        <HexBadge
                            value={signed(a.mod)}
                            label={tg(`${a.key}.label`)}
                            tone={a.high ? 'accent' : 'neutral'}
                        />
                        <span className="hud-num text-xs text-hud-muted">
                            {tg(`${a.key}.short`)}
                        </span>
                        <span className="hud-num text-xs text-hud-muted">{a.score}</span>
                    </div>
                ))}
            </div>
            {primary && (
                <div className={cn(RULE, 'flex items-center gap-3')}>
                    <span className="hud-num rounded-lg border border-hud-accent px-3 py-1.5 text-lg text-hud-accent-fg">
                        {signed(primary.toHit)}
                    </span>
                    <PrimaryIcon aria-hidden className="size-5 shrink-0 text-hud-muted" />
                    <span className="hud-num min-w-0 text-lg break-words text-hud-ink">
                        {primary.damage} {primary.damageType}
                    </span>
                </div>
            )}
        </div>
    );
}
