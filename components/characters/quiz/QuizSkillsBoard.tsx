import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { AbilityKey } from '@/lib/constants/abilities';
import type { ClassSkillChoice } from '@/lib/utils/characters/choices/class-skills';
import type { SkillCard } from '@/lib/utils/characters/skills/cards';
import type {
    SkillBudgetRow,
    SkillRow,
} from '@/lib/utils/characters/skills/ledger';
import { signed } from '@/lib/utils/common/format';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';

const LEVEL_KEY = { 0: '0', 0.5: 'half', 1: '1', 2: '2' } as const;

export interface SkillActions {
    cycleSkill: (skill: SkillKey) => void;
    toggleSave: (ability: AbilityKey) => void;
}

/** A player's own choice: only the class list, other rows inform */
export interface SkillPick extends ClassSkillChoice {
    toggle: (skill: SkillKey) => void;
}

interface QuizSkillsBoardProps {
    cards: SkillCard[];
    budget?: SkillBudgetRow[];
    actions?: SkillActions;
    pick?: SkillPick;
}

export function QuizSkillsBoard({
    cards,
    budget = [],
    actions,
    pick,
}: QuizSkillsBoardProps) {
    const t = useTranslations('characters.skills');

    return (
        <div className="quiz-skills">
            {budget.length > 0 && (
                <ul className="quiz-skills-budget">
                    {budget.map((b) => (
                        <li key={b.source}>
                            {t(`budget.${b.source}`, {
                                picked: b.picked,
                                allowed: b.allowed,
                            })}
                        </li>
                    ))}
                </ul>
            )}
            <div className="quiz-skills-grid">
                {cards.map((card) => (
                    <AbilityCard
                        key={card.ability}
                        card={card}
                        actions={actions}
                        pick={pick}
                    />
                ))}
            </div>
        </div>
    );
}

function AbilityCard({
    card: { ability, mod, save, skills },
    actions,
    pick,
}: {
    card: SkillCard;
    actions?: SkillActions;
    pick?: SkillPick;
}) {
    const t = useTranslations('characterQuiz.board.skills');

    const tg = useTranslations('gameTerms');

    const tf = useTranslations('characters.form.sections');

    const headingId = useId();

    const name = tg(`abilities.${ability}.label`);

    const saveText = t('save', { bonus: signed(save.bonus) });

    const mark = (
        <span
            className="quiz-skill-mark"
            data-level={save.proficient ? 1 : 0}
            aria-hidden
        />
    );

    return (
        <section className="quiz-skill-card" aria-labelledby={headingId}>
            <div className="quiz-skill-head">
                <h4 id={headingId} className="hud-sc">
                    {name}
                </h4>
                <span className="quiz-skill-mod">{signed(mod)}</span>
                {actions ? (
                    <HudButton
                        className="quiz-save"
                        aria-pressed={save.proficient}
                        aria-label={t('saveLabel', {
                            bonus: signed(save.bonus),
                            ability: name,
                        })}
                        title={save.fromClass ? tf('fromClass') : undefined}
                        disabled={save.fromClass}
                        onClick={() => actions.toggleSave(ability)}
                    >
                        {mark}
                        {saveText}
                    </HudButton>
                ) : (
                    <span
                        className="quiz-save"
                        data-on={save.proficient || undefined}
                        title={save.fromClass ? tf('fromClass') : undefined}
                    >
                        {mark}
                        {saveText}
                        {save.fromClass && (
                            <span className="sr-only">{tf('fromClass')}</span>
                        )}
                    </span>
                )}
            </div>
            {skills.length === 0 ? (
                <p className="quiz-skill-none">{t('none')}</p>
            ) : (
                <ul className="quiz-skill-list">
                    {skills.map((row) => (
                        <Skill
                            key={row.skill}
                            row={row}
                            onCycle={actions?.cycleSkill}
                            pick={pick}
                        />
                    ))}
                </ul>
            )}
        </section>
    );
}

function Skill({
    row,
    onCycle,
    pick,
}: {
    row: SkillRow;
    onCycle?: (skill: SkillKey) => void;
    pick?: SkillPick;
}) {
    const t = useTranslations('characters.skills');

    const tg = useTranslations('gameTerms.dndSkills');

    const level = t(`level.${LEVEL_KEY[row.level]}`);

    const sources = row.sources.map((s) => t(`source.${s.kind}`)).join(', ');

    const detail = sources ? `${level}: ${sources}` : level;

    const content = (
        <>
            <span
                className="quiz-skill-mark"
                data-level={row.level}
                aria-hidden
            />
            <span className="quiz-skill-name">{tg(row.skill)}</span>{' '}
            <span className="sr-only">{detail}</span>{' '}
            <span className="quiz-skill-bonus">{signed(row.bonus)}</span>
        </>
    );

    const picked = !!pick?.picked.includes(row.skill);

    const toggle = pick?.options.includes(row.skill) && {
        'aria-pressed': picked,
        disabled: !picked && pick.picked.length >= pick.target,
        onClick: () => pick.toggle(row.skill),
    };

    return (
        <li>
            {onCycle || toggle ? (
                <HudButton
                    className="quiz-skill-row"
                    data-level={row.level}
                    title={detail}
                    onClick={() => onCycle?.(row.skill)}
                    {...toggle}
                >
                    {content}
                </HudButton>
            ) : (
                <div
                    className="quiz-skill-row"
                    data-level={row.level}
                    title={detail}
                >
                    {content}
                </div>
            )}
        </li>
    );
}
