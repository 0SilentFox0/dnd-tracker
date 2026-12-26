'use client';

import { Fragment, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { HudButton } from '@/components/hud';
import { OptionButton } from '@/components/hud/OptionButton';
import type { AbilityKey } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/hooks/systems-kit';
import {
    abilityRaise,
    optionRows,
    type PickerContext,
    spellPool,
    withoutLastPick,
} from '@/systems/d20/rules/choices/options/pick-rows';
import { summarize } from '@/systems/d20/rules/classes/reference/summary';
import type { Choice } from '@/systems/d20/types/choices';
import {
    ChoiceCard,
    DetailsButton,
} from '@/systems/d20/ui/hero/choices/picker/ChoiceCard';
import type { ChoicePick } from '@/types/characters/picks';

export function Card({
    role,
    checked,
    disabled,
    onClick,
    title,
    note,
    icon,
}: {
    role: 'checkbox' | 'radio';
    checked: boolean;
    disabled?: boolean;
    onClick: () => void;
    title: string;
    note?: string;
    icon?: ReactNode;
}) {
    return (
        <OptionButton
            variant="form"
            role={role}
            checked={checked}
            disabled={disabled}
            onClick={onClick}
            text={{ title, note, icon }}
        />
    );
}

export function ChoiceSummary({
    title,
    text,
}: {
    title: string;
    text: string;
}) {
    const summary = summarize(text);

    return (
        <p className="flex items-center gap-1 text-xs text-hud-muted">
            {summary}
            {summary !== text.trim() && (
                <DetailsButton
                    title={title}
                    text={text.trim()}
                    className="-my-2 pointer-coarse:-my-3.5"
                />
            )}
        </p>
    );
}

export interface CardEntry {
    key: string;
    available: boolean;
    card: ReactNode;
}

export function CardGroups({
    entries,
    layout,
}: {
    entries: CardEntry[];
    layout: string;
}) {
    const t = useTranslations('choices');

    const available = entries.filter((e) => e.available);

    const unavailable = entries.filter((e) => !e.available);

    const group = (list: CardEntry[]) => (
        <div className={layout}>
            {list.map((e) => (
                <Fragment key={e.key}>{e.card}</Fragment>
            ))}
        </div>
    );

    return (
        <div className="space-y-3">
            {available.length > 0 && (
                <div className="space-y-1">
                    {unavailable.length > 0 && (
                        <p className="hud-sc text-xs text-hud-muted">
                            {t('picker.available')}
                        </p>
                    )}
                    {group(available)}
                </div>
            )}
            {unavailable.length > 0 && (
                <div className="space-y-1">
                    <p className="hud-sc text-xs text-hud-muted">
                        {t('picker.unavailable')}
                    </p>
                    {group(unavailable)}
                </div>
            )}
        </div>
    );
}

export function OptionCards({
    choice,
    value,
    level,
    onToggle,
}: {
    choice: Choice;
    value: ChoicePick[];
    level: number;
    onToggle: (id: string) => void;
}) {
    const names = Object.fromEntries(
        (choice.options ?? []).map((o) => [o.id, o.name])
    );

    const entries = optionRows(choice, value, level).map(
        ({ option: o, requirements, available }): CardEntry => {
            const checked = value.some((p) => p.id === o.id);

            return {
                key: o.id,
                available,
                card: (
                    <ChoiceCard
                        control={{
                            role: 'checkbox',
                            checked,
                            disabled: !available && !checked,
                            onClick: () => onToggle(o.id),
                        }}
                        content={{
                            title: o.name,
                            name: o.name,
                            summary: summarize(o.description),
                            description: o.description,
                        }}
                        requirements={{ items: requirements, names }}
                    />
                ),
            };
        }
    );

    return <CardGroups entries={entries} layout="grid gap-2 sm:grid-cols-2" />;
}

export function AbilityPoints({
    choice,
    value,
    onChange,
    ctx,
}: {
    choice: Choice;
    value: ChoicePick[];
    onChange: (next: ChoicePick[]) => void;
    ctx: Pick<PickerContext, 'scores' | 'scoreAfter'>;
}) {
    const tg = useTranslator('gameTerms');

    const label = (a: AbilityKey) => tg(`abilities.${a}.label`);

    return (
        <div className="space-y-1">
            {abilityRaise(choice, value, ctx).rows.map(
                ({ ability: a, added, after, canAdd }) => (
                    <div key={a} className="flex items-center gap-2 text-sm">
                        <span className="w-28">{label(a)}</span>
                        <HudButton
                            type="button"
                            aria-label={`−1 ${label(a)}`}
                            disabled={added === 0}
                            onClick={() => onChange(withoutLastPick(value, a))}
                            className="rounded-sm border border-hud-line/50 px-2 disabled:opacity-50"
                        >
                            −
                        </HudButton>
                        <HudButton
                            type="button"
                            aria-label={`+1 ${label(a)}`}
                            disabled={!canAdd}
                            onClick={() => onChange([...value, { id: a }])}
                            className="rounded-sm border border-hud-line/50 px-2 disabled:opacity-50"
                        >
                            +
                        </HudButton>
                        {after !== ctx.scores[a] && (
                            <span className="text-xs text-hud-muted">{`${ctx.scores[a]} → ${after}`}</span>
                        )}
                    </div>
                )
            )}
        </div>
    );
}

export function SpellList({
    choice,
    ids,
    ctx,
    onToggle,
}: {
    choice: Choice;
    ids: string[];
    ctx: PickerContext;
    onToggle: (id: string) => void;
}) {
    const t = useTranslations('choices');

    const tg = useTranslator('gameTerms');

    const pool = spellPool(choice, ctx);

    if (!pool) return null;

    return (
        <div className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2">
            {pool.spells.map((s) => (
                <Card
                    key={s.id}
                    role="checkbox"
                    checked={ids.includes(s.id)}
                    onClick={() => onToggle(s.id)}
                    title={s.name}
                    note={
                        pool.levels.length === 1
                            ? undefined
                            : tg(`spellLevels.${s.level}`)
                    }
                    icon={
                        <EntityIcon
                            src={s.icon}
                            name={s.name}
                            className="size-7 text-xs"
                        />
                    }
                />
            ))}
            {pool.spells.length === 0 && (
                <p className="text-xs text-hud-muted">
                    {t('picker.noSpells', {
                        lists: pool.lists.join(', ') || '—',
                    })}
                </p>
            )}
        </div>
    );
}
