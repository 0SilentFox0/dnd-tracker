'use client';

import { useTranslations } from 'next-intl';

import type { ChoiceViewProps } from './choice-view';
import { PickBoard } from './PickBoard';
import { isLong } from './PickList';

import { useTranslator } from '@/lib/hooks/systems-kit';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format/format';
import {
    isSkillKey,
    skillAbility,
    type SkillKey,
} from '@/lib/utils/rules/systems/skill-keys';
import { skillRows } from '@/systems/d20/rules/choices/options/pick-rows';

/** Skills and expertise */
export function SkillPicks({
    choice,
    value,
    target,
    ctx,
    onToggle,
    intro,
}: ChoiceViewProps & { intro: string }) {
    const t = useTranslations('characterQuiz.board');

    const tq = useTranslator('characterQuiz');

    const tg = useTranslator('gameTerms');

    const scores = ctx.scoreAfter ?? ctx.scores;

    const nameOf = (skill: SkillKey) => tg(`dndSkills.${skill}`);

    const abilityOf = (skill: SkillKey, form: 'label' | 'short') => {
        const ability = skillAbility(skill);

        return `${tg(`abilities.${ability}.${form}`)} ${signed(getAbilityModifier(scores[ability]))}`;
    };

    // a campaign may have skills of its own
    const hintOf = (skill: SkillKey) => {
        const key = `board.skillHints.${skill}`;

        return tq.has(key) ? tq(key) : undefined;
    };

    const rows = skillRows(choice, value, ctx);

    const available = rows.filter((r) => r.available);

    const locked = rows.filter((r) => !r.available);

    // a row of a long list is one line, the reader has the full words
    const ownedNote = t(isLong(available) ? 'ownedShort' : 'owned');

    return (
        <>
            <PickBoard
                label={choice.label}
                picked={{ ids: value.map((p) => p.id), target }}
                onToggle={onToggle}
                intro={intro}
                rows={available.map(({ skill, owned }) => ({
                    id: skill,
                    name: nameOf(skill),
                    facts: !owned && (
                        <span className="quiz-pick-fact">
                            {abilityOf(skill, 'short')}
                        </span>
                    ),
                    lead: hintOf(skill),
                    note: owned ? ownedNote : undefined,
                    owned,
                }))}
                read={(id) =>
                    isSkillKey(id) && (
                        <p>
                            {[
                                rows.some((r) => r.skill === id && r.owned)
                                    ? t('owned')
                                    : abilityOf(id, 'label'),
                                hintOf(id),
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                    )
                }
            />
            {locked.length > 0 && (
                <p className="quiz-panel-note">
                    {t('needsProficiency', {
                        skills: locked.map((r) => nameOf(r.skill)).join(', '),
                    })}
                </p>
            )}
        </>
    );
}
