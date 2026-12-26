'use client';

import { useTranslations } from 'next-intl';

import {
    AbilityPoints,
    Card,
    type CardEntry,
    CardGroups,
    ChoiceSummary,
    OptionCards,
    SpellList,
} from './ChoicePickerParts';

import { useTranslator } from '@/lib/hooks/systems-kit';
import { resolveChoiceCount } from '@/systems/d20/rules/choices/count';
import { broughtBy } from '@/systems/d20/rules/choices/engine';
import {
    featRows,
    isKnownPick,
    type PickerContext,
    skillRows,
    togglePick,
} from '@/systems/d20/rules/choices/options/pick-rows';
import { MULTICLASS_SKILLS_ID } from '@/systems/d20/rules/choices/sources/class-choices';
import { summarize } from '@/systems/d20/rules/classes/reference/summary';
import type { Choice } from '@/systems/d20/types/choices';
import { ChoiceCard } from '@/systems/d20/ui/hero/choices/picker/ChoiceCard';
import type { ChoicePick, Picks } from '@/types/characters/picks';

interface ChoicePickerProps {
    choice: Choice;
    value: ChoicePick[];
    onChange: (next: ChoicePick[]) => void;
    ctx: PickerContext;
    error?: string;
}

export function ChoicePicker({
    choice,
    value,
    onChange,
    ctx,
    error,
}: ChoicePickerProps) {
    const t = useTranslations('choices');

    const tg = useTranslator('gameTerms');

    const target = resolveChoiceCount(choice, ctx.level, ctx.columns);

    const ids = value.map((p) => p.id);

    const toggle = (id: string) => {
        const next = togglePick(value, id, target);

        if (next !== value) onChange(next);
    };

    const header = (
        <div className="flex items-baseline justify-between gap-2">
            <span className="hud-sc text-sm text-hud-ink">
                {choice.id === MULTICLASS_SKILLS_ID
                    ? t('picker.multiclassSkills')
                    : choice.label}
            </span>
            <span className="text-xs text-hud-muted">{`${value.length} / ${target}`}</span>
        </div>
    );

    return (
        <div className="space-y-2">
            {header}
            {choice.description && (
                <ChoiceSummary title={choice.label} text={choice.description} />
            )}
            {choice.kind === 'option' && (
                <OptionCards
                    choice={choice}
                    value={value}
                    level={ctx.level}
                    onToggle={toggle}
                />
            )}
            {choice.kind === 'feat' && (
                <FeatList
                    choice={choice}
                    value={value}
                    ctx={ctx}
                    actions={{ onToggle: toggle, onChange }}
                />
            )}
            {(choice.kind === 'skill' || choice.kind === 'expertise') && (
                <div className="flex flex-wrap gap-2">
                    {skillRows(choice, value, ctx).map(
                        ({ skill: s, available }) => (
                            <Card
                                key={s}
                                role="checkbox"
                                checked={ids.includes(s)}
                                disabled={!available}
                                onClick={() => toggle(s)}
                                title={tg(`dndSkills.${s}`)}
                            />
                        )
                    )}
                </div>
            )}
            {choice.kind === 'abilityScore' && (
                <AbilityPoints
                    choice={choice}
                    value={value}
                    onChange={onChange}
                    ctx={ctx}
                />
            )}
            {choice.kind === 'spell' && (
                <SpellList
                    choice={choice}
                    ids={ids}
                    ctx={ctx}
                    onToggle={toggle}
                />
            )}
            {value.some((p) => !isKnownPick(choice, p, ctx)) && (
                <p className="text-xs text-hud-danger">
                    {t('picker.notFound')}
                </p>
            )}
            {error && (
                <p role="alert" className="text-xs text-hud-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

/** Choices the picked feat or option opens, under its card */
function BroughtChoices({
    id,
    choice,
    value,
    ctx,
    onChange,
}: {
    id: string;
    choice: Choice;
    value: ChoicePick[];
    ctx: PickerContext;
    onChange: (next: ChoicePick[]) => void;
}) {
    const picked = value.find((p) => p.id === id);

    const own = picked && broughtBy(choice, picked, ctx);

    if (!picked || !own?.choices.length) return null;

    const setNested = (picks: Picks) =>
        onChange(value.map((p) => (p.id === id ? { ...p, picks } : p)));

    return (
        <div className="ml-4 space-y-3 border-l border-hud-line/40 pl-3">
            {own.choices.map((c) => (
                <ChoicePicker
                    key={c.id}
                    choice={c}
                    value={picked.picks?.[c.id] ?? []}
                    onChange={(list) =>
                        setNested({ ...picked.picks, [c.id]: list })
                    }
                    ctx={{ ...ctx, level: ctx.totalLevel, columns: [] }}
                />
            ))}
        </div>
    );
}

function FeatList({
    choice,
    value,
    ctx,
    actions,
}: {
    choice: Choice;
    value: ChoicePick[];
    ctx: PickerContext;
    actions: {
        onToggle: (id: string) => void;
        onChange: (next: ChoicePick[]) => void;
    };
}) {
    const t = useTranslations('choices');

    const own = { choice, value, ctx, onChange: actions.onChange };

    const entries: CardEntry[] = [
        ...(choice.options ?? []).map((o) => ({
            key: o.id,
            available: true,
            card: (
                <div className="space-y-2">
                    <ChoiceCard
                        control={{
                            role: 'radio',
                            checked: value.some((p) => p.id === o.id),
                            onClick: () => actions.onToggle(o.id),
                        }}
                        content={{
                            title: o.name,
                            name: o.name,
                            summary: summarize(o.description),
                            description: o.description,
                        }}
                    />
                    <BroughtChoices id={o.id} {...own} />
                </div>
            ),
        })),
        ...featRows(choice, value, ctx).map((row): CardEntry => {
            const {
                feat: f,
                title,
                list,
                pick: picked,
                taken,
                requirements,
                available,
            } = row;

            return {
                key: f.id,
                available,
                card: (
                    <div className="space-y-2">
                        <ChoiceCard
                            control={{
                                role: 'radio',
                                checked: !!picked,
                                disabled: !available && !picked,
                                onClick: () => actions.onToggle(f.id),
                            }}
                            content={{
                                title,
                                name: title,
                                icon: f.icon,
                                summary: (
                                    <>
                                        {summarize(f.description ?? undefined)}
                                        {list && (
                                            <span className="block text-hud-muted">
                                                {t('picker.featList', { list })}
                                            </span>
                                        )}
                                    </>
                                ),
                                description: f.description ?? undefined,
                                note: taken ? t('picker.featTaken') : undefined,
                            }}
                            requirements={{ items: requirements }}
                        />
                        <BroughtChoices id={f.id} {...own} />
                    </div>
                ),
            };
        }),
    ];

    return <CardGroups entries={entries} layout="space-y-2" />;
}
