'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, Footprints, type LucideIcon, Skull, Star, Swords, Target, Zap } from 'lucide-react';

import {
    HeartBadge,
    HexBadge,
    ShieldBadge,
    TallHexBadge,
} from '@/components/common/badges';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format/format';
import type { UnitCardModel } from '@/lib/utils/units/view/card-model';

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

function Scores({ scores }: Pick<UnitCardModel, 'scores'>) {
    const text = useText();

    if (scores.length === 0) return null;

    return (
        <div className={cn(RULE, 'grid', scores.length > 6 ? 'grid-cols-5' : 'grid-cols-6', 'gap-1.5')}>
            {scores.map(({ key, label, short, value, mod, high }) => {
                const tone = high ? 'accent' : 'neutral';

                return mod === undefined ? (
                    <HexBadge
                        key={key}
                        value={value}
                        label={`${text(label)} ${value}`}
                        caption={{ text: text(short) }}
                        tone={tone}
                        className="aspect-square size-auto w-full max-w-16 justify-self-center"
                    />
                ) : (
                    <TallHexBadge
                        key={key}
                        value={signed(mod)}
                        label={text(label)}
                        short={text(short)}
                        score={value}
                        tone={tone}
                    />
                );
            })}
        </div>
    );
}

function Pace({ model: { stats, move } }: { model: UnitCardModel }) {
    const t = useTranslations('units.card.stats');

    const text = useText();

    const items = [
        stats.initiative !== null && (
            <Stat key="initiative" caption={t('initiative')}>
                <IconValue icon={Zap} value={signed(stats.initiative)} />
            </Stat>
        ),
        stats.speed !== null && (
            <Stat key="speed" caption={t('speed')}>
                <IconValue icon={Footprints} value={stats.speed} />
            </Stat>
        ),
        move && (
            <Stat key="move" caption={text(move.label)}>
                <IconValue icon={Footprints} value={move.value} />
            </Stat>
        ),
    ].filter(Boolean);

    if (items.length === 0) return null;

    return (
        <div
            className={cn(
                'grid min-w-0 flex-1',
                items.length > 1 ? 'grid-cols-2' : 'grid-cols-1',
                'divide-x divide-hud-faint-deco/50 self-stretch'
            )}
        >
            {items}
        </div>
    );
}

export function UnitCardStats({ model }: { model: UnitCardModel }) {
    const t = useTranslations('units.card.stats');

    const text = useText();

    const { stats } = model;

    const hp = model.hpName ? text(model.hpName) : t('hp');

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
                    <Stat caption={hp}>
                        <HeartBadge size="lg" value={model.hp} label={hp} />
                    </Stat>
                    {model.ac !== null && (
                        <Stat caption={t('ac')}>
                            <ShieldBadge size="lg" value={model.ac} label={t('ac')} />
                        </Stat>
                    )}
                </div>
                <Pace model={model} />
            </div>
            {secondary.length > 0 && (
                <div className={cn(RULE, 'flex flex-wrap justify-around gap-4')}>{secondary}</div>
            )}
            <Scores scores={model.scores} />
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
