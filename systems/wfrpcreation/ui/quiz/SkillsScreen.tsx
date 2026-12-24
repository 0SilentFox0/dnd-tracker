'use client';

import { useTranslations } from 'next-intl';

import type { WfrpDraftFormState } from '../types';
import { PointStepper } from './controls';
import { isInvalid, skillText, sum } from './helpers';

import './wfrp-quiz.css';
import { HudButton } from '@/components/hud';
import { ChecklistIcon } from '@/components/hud/icons/battle/game';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { BoardCounter } from '@/components/quiz/board/BoardPanel';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import {
    CAREER_SKILL_PURCHASES,
    LANGUAGE_PURCHASES,
    SKILL_PURCHASE_CAP,
} from '@/systems/wfrp/rules/creation';

type Canon = NonNullable<WfrpDraftFormState['canon']>;

interface PartProps {
    canon: Canon;
    index: number;
    invalid: boolean;
}

export function SkillsScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation');

    const { canon } = form;

    if (!canon) return null;

    const ofSpecies = canon.speciesSkills.count > 0;

    const empty = form.career.careerId ? 'noSkills' : 'noCareer';

    return (
        <div className="quiz-board wfrp-board" data-screen="pairs">
            {ofSpecies && (
                <div className="quiz-board-main">
                    <SpeciesSkills
                        canon={canon}
                        index={1}
                        invalid={isInvalid(form, 'speciesSkills')}
                    />
                </div>
            )}
            <div className="quiz-board-main">
                {canon.careerSkills.options.length > 0 ? (
                    <CareerSkills
                        canon={canon}
                        index={ofSpecies ? 2 : 1}
                        invalid={isInvalid(form, 'careerSkills')}
                    />
                ) : (
                    <BoardEmpty
                        icon={ChecklistIcon}
                        title={t(`skills.${empty}.title`)}
                        text={t(`skills.${empty}.text`)}
                    />
                )}
            </div>
        </div>
    );
}

function SpeciesSkills({ canon, index, invalid }: PartProps) {
    const t = useTranslations('wfrpCreation.skills');

    const tg = useTranslations('gameTerms');

    const { count, options, languages, picked, toggle } = canon.speciesSkills;

    return (
        <BoardSection
            index={index}
            title={t('species')}
            invalid={invalid}
            note={
                <>
                    {t('speciesNote', { points: canon.step })}
                    <BoardCounter picked={picked.length} target={count} />
                </>
            }
        >
            <div
                role="group"
                aria-label={t('species')}
                className="wfrp-list wfrp-pairs"
            >
                {options.map((key) => {
                    const checked = picked.includes(key);

                    return (
                        <HudButton
                            key={key}
                            role="checkbox"
                            aria-checked={checked}
                            disabled={!checked && picked.length >= count}
                            className="quiz-row wfrp-pick"
                            onClick={() => toggle(key, count)}
                        >
                            {skillText(tg, key)}
                        </HudButton>
                    );
                })}
            </div>
            {languages.length > 0 && (
                <p className="quiz-panel-note">
                    {t('languages', {
                        points: LANGUAGE_PURCHASES * canon.step,
                        names: languages
                            .map((key) => skillText(tg, key))
                            .join(', '),
                    })}
                </p>
            )}
        </BoardSection>
    );
}

function CareerSkills({ canon, index, invalid }: PartProps) {
    const t = useTranslations('wfrpCreation.skills');

    const tg = useTranslations('gameTerms');

    const { options, counts, step } = canon.careerSkills;

    const spent = sum(Object.values(counts));

    return (
        <BoardSection
            index={index}
            title={t('career')}
            invalid={invalid}
            note={
                <>
                    {t('careerNote', {
                        points: canon.step,
                        cap: SKILL_PURCHASE_CAP,
                    })}
                    <BoardCounter
                        picked={spent}
                        target={CAREER_SKILL_PURCHASES}
                    />
                </>
            }
        >
            <ul className="wfrp-list">
                {options.map((key) => {
                    const name = skillText(tg, key);

                    const value = counts[key] ?? 0;

                    // a species pick of the same skill counts towards its limit
                    const taken = canon.speciesSkills.picked.includes(key)
                        ? 1
                        : 0;

                    const cap = SKILL_PURCHASE_CAP - taken;

                    return (
                        <li
                            key={key}
                            className="wfrp-item"
                            data-over={value > cap || undefined}
                        >
                            <span className="quiz-row-name">
                                {name}
                                {taken > 0 && (
                                    <span className="quiz-row-note">
                                        {t('fromSpecies', {
                                            points: taken * canon.step,
                                        })}
                                    </span>
                                )}
                            </span>
                            <PointStepper
                                label={name}
                                value={value}
                                min={0}
                                max={
                                    spent >= CAREER_SKILL_PURCHASES
                                        ? value
                                        : cap
                                }
                                onStep={(delta) => step(key, delta, cap)}
                            />
                        </li>
                    );
                })}
            </ul>
        </BoardSection>
    );
}
