'use client';

import { useTranslations } from 'next-intl';
import { ArrowRight, Check } from 'lucide-react';

import type { ChoiceViewProps, NextChoice } from './choice-view';
import { leadOf } from './lead';
import { PickBoard } from './PickBoard';

import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { HudButton } from '@/components/hud';
import {
    featRows,
    optionRows,
} from '@/systems/d20/rules/choices/options/pick-rows';
import { isUnmet } from '@/systems/d20/rules/choices/options/requirements';
import {
    RequirementList,
    useRequirementText,
} from '@/systems/d20/ui/hero/choices/picker/RequirementList';

function NextChoices({ items }: { items: NextChoice[] }) {
    const t = useTranslations('characterQuiz.board');

    return (
        <p className="quiz-picks-next">
            <span className="quiz-panel-note">{t('opensMore')}</span>
            {items.map(({ key, label, done, open }) => {
                const Icon = done ? Check : ArrowRight;

                return (
                    <HudButton
                        key={key}
                        className="quiz-pick-level"
                        onClick={open}
                    >
                        {label}
                        <Icon aria-hidden />
                    </HudButton>
                );
            })}
        </p>
    );
}

/** Options of the choice itself and, for a feat choice, the feats it allows */
export function OptionPicks({
    choice,
    value,
    target,
    ctx,
    onToggle,
    next,
}: ChoiceViewProps & { next: NextChoice[] }) {
    const t = useTranslations('choices.picker');

    const names = Object.fromEntries(
        (choice.options ?? []).map((o) => [o.id, o.name])
    );

    const requirementText = useRequirementText(names);

    const options = optionRows(choice, value, ctx.level).map(
        ({ option, requirements, available }) => ({
            id: option.id,
            name: option.name,
            text: option.description,
            requirements,
            available,
            note: undefined as string | undefined,
            opensMore: !!option.choices?.length,
        })
    );

    const feats =
        choice.kind === 'feat'
            ? featRows(choice, value, ctx).map(
                  ({ feat, title, list, taken, requirements, available }) => ({
                      id: feat.id,
                      name: title,
                      icon: feat.icon,
                      text: feat.description,
                      requirements,
                      available,
                      opensMore: feat.choices.length > 0,
                      note: taken
                          ? t('featTaken')
                          : list
                            ? t('featList', { list })
                            : undefined,
                  })
              )
            : [];

    const all = [...options, ...feats];

    const ids = value.map((p) => p.id);

    return (
        <PickBoard
            label={choice.label}
            picked={{ ids, target }}
            onToggle={onToggle}
            rows={all.map((entry) => {
                const { text, requirements, available, note, opensMore, ...row } =
                    entry;

                const unmet = requirements.filter(isUnmet).map(requirementText);

                return {
                    ...row,
                    ...leadOf(text),
                    ...(opensMore && { more: true }),
                    note: [...unmet, note].filter(Boolean).join(' · '),
                    locked: !available && !ids.includes(row.id),
                };
            })}
            read={(id) => {
                const row = all.find((r) => r.id === id);

                return (
                    row && (
                        <>
                            {ids.includes(id) && next.length > 0 && (
                                <NextChoices items={next} />
                            )}
                            <MarkdownLite
                                inline
                                className="space-y-2"
                                text={row.text ?? ''}
                            />
                            <RequirementList
                                items={row.requirements}
                                names={names}
                            />
                        </>
                    )
                );
            }}
        />
    );
}
