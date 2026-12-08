'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Info, Lock } from 'lucide-react';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { HudButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import { Disclosure } from '@/components/ui/disclosure';
import { DND_SKILLS, type DndSkill } from '@/lib/constants/skills';
import { cn } from '@/lib/utils';
import {
    hasSubclassOnly,
    pickStepKey,
    rowItems,
    subclassPreview,
} from '@/lib/utils/characters/classes';
import type {
    ClassProgression,
    ProgressionItem,
    ProgressionPick,
    ProgressionRow,
} from '@/types/classes';

interface PathRowCardProps {
    row: ProgressionRow;
    progression: ClassProgression;
    chosen: string | null;
    onPick?: (pickKey: string) => void;
    onDetail: (item: ProgressionItem) => void;
    names?: Record<string, string>;
}

const STATE_TONE = {
    current: 'accent',
    next: 'accent',
    reached: 'meta',
    future: 'meta',
    template: 'meta',
    waiting: 'accent',
} as const;

function SubclassOptions({ progression }: { progression: ClassProgression }) {
    const t = useTranslations('characterProfile.path');

    const preview = useMemo(() => subclassPreview(progression), [progression]);

    return (
        <Disclosure
            className="mt-1 text-sm text-hud-muted"
            summary={t('subclassOptions')}
        >
            <ul className="mt-1 space-y-1">
                {preview.map((sub) => (
                    <li key={sub.id}>
                        <span className="flex items-center gap-1.5 font-semibold text-hud-ink">
                            {sub.icon && (
                                <EntityIcon
                                    src={sub.icon}
                                    name={sub.name}
                                    size={20}
                                    className="size-5 rounded-sm text-xs"
                                />
                            )}
                            {sub.name}
                        </span>
                        {sub.gains.map((g) => (
                            <p key={g.level} className="break-words">
                                {t('subclassGain', {
                                    level: g.level,
                                    names: g.names.join(', '),
                                })}
                            </p>
                        ))}
                    </li>
                ))}
            </ul>
        </Disclosure>
    );
}

function PickLine({
    pick,
    level,
    progression,
    chosen,
    names,
    onPick,
}: {
    pick: ProgressionPick;
    level: number;
    progression: ClassProgression;
    chosen: string | null;
    names?: Record<string, string>;
    onPick?: (pickKey: string) => void;
}) {
    const t = useTranslations('characterProfile.path');

    const tg = useTranslations('gameTerms');

    const tc = useTranslations('classes.progression');

    const values = {
        label: pick.label,
        done: pick.done ?? 0,
        required: pick.required,
    };

    const subclass = progression.subclasses.find((c) => c.id === chosen)?.name;

    const pickButton = (label: string) => (
        <HudButton
            type="button"
            onClick={() => onPick?.(pickStepKey(progression.classId, pick))}
            className="min-h-11 w-full rounded-lg border border-dashed border-hud-accent px-3 py-2 text-left text-base text-hud-accent-fg hover:bg-hud-raised"
        >
            {label}
        </HudButton>
    );

    if (pick.kind === 'subclass') {
        if (subclass)
            return (
                <span className="flex items-center gap-2 text-base text-hud-ink">
                    <Check aria-hidden className="size-4 text-hud-accent-fg" />
                    {t('done', { label: subclass })}
                </span>
            );

        return (
            <>
                {pick.status === 'open' && onPick ? (
                    pickButton(t('pickSubclass'))
                ) : (
                    <span className="text-sm">
                        {tc(
                            pick.status === 'open'
                                ? 'chooseSubclass'
                                : 'subclass'
                        )}
                    </span>
                )}
                <SubclassOptions progression={progression} />
            </>
        );
    }

    if (pick.status === 'locked')
        return (
            <span className="flex items-center gap-2 text-base text-hud-muted">
                <Lock aria-hidden className="size-4" />
                {t('unlocksAt', { label: pick.label, level })}
            </span>
        );

    if (pick.status === 'done') {
        const chosen = (pick.chosen ?? [])
            .map(
                (id) =>
                    names?.[id] ??
                    ((DND_SKILLS as readonly string[]).includes(id)
                        ? tg(`dndSkills.${id as DndSkill}`)
                        : id)
            )
            .join(', ');

        return (
            <span className="flex items-start gap-2 text-base text-hud-ink">
                <Check
                    aria-hidden
                    className="mt-1 size-4 shrink-0 text-hud-accent-fg"
                />
                {chosen
                    ? t('doneWith', { label: pick.label, chosen })
                    : t('done', { label: pick.label })}
            </span>
        );
    }

    if (!onPick)
        return (
            <span className="text-base text-hud-ink">
                {t('pickOpen', values)}
            </span>
        );

    return pickButton(t('pick', values));
}

export function PathRowCard({
    row,
    progression,
    chosen,
    onPick,
    onDetail,
    names,
}: PathRowCardProps) {
    const t = useTranslations('characterProfile.path');

    const stateKey =
        row.state === 'reached' && row.picks.some((p) => p.status === 'open')
            ? 'waiting'
            : row.state;

    return (
        <section
            data-state={row.state}
            className={cn(
                'ds-inset rounded-xl p-4',
                row.state === 'current' &&
                    'border border-hud-accent/70 bg-hud-accent/5',
                (row.state === 'future' || row.state === 'template') &&
                    'opacity-80'
            )}
        >
            <header className="mb-3 flex items-center justify-between gap-2">
                <h4 className="hud-title text-lg text-hud-ink">
                    {t('level', { level: row.level })}
                </h4>
                <span className="flex items-center gap-1">
                    {row.state === 'future' && hasSubclassOnly(row, chosen) ? (
                        <HudPill tone="meta">{t('subclassDepends')}</HudPill>
                    ) : null}
                    <HudPill tone={STATE_TONE[stateKey]}>
                        {t(`state.${stateKey}`)}
                    </HudPill>
                </span>
            </header>
            <ul className="space-y-3">
                {rowItems(row, chosen).map((item) => (
                    <li key={item.key} className="flex items-start gap-3">
                        <EntityIcon
                            src={item.icon ?? progression.icon}
                            name={progression.className}
                            size={40}
                            className="size-10 rounded-lg bg-hud-field text-base text-hud-muted"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="text-base font-semibold break-words text-hud-ink">
                                {item.name}
                            </p>
                            {item.summary ? (
                                <p className="line-clamp-2 text-sm break-words text-hud-muted">
                                    {item.summary}
                                </p>
                            ) : null}
                        </div>
                        {item.description ? (
                            <HudButton
                                type="button"
                                aria-label={t('details', { name: item.name })}
                                onClick={() => onDetail(item)}
                                className="flex size-10 shrink-0 items-center justify-center rounded-lg text-hud-muted hover:bg-hud-raised hover:text-hud-ink"
                            >
                                <Info aria-hidden className="size-5" />
                            </HudButton>
                        ) : null}
                    </li>
                ))}
                {row.picks.map((pick, i) => (
                    <li key={`${i}:${pick.key}`}>
                        <PickLine
                            pick={pick}
                            level={row.level}
                            progression={progression}
                            chosen={chosen}
                            names={names}
                            onPick={onPick}
                        />
                    </li>
                ))}
            </ul>
        </section>
    );
}
