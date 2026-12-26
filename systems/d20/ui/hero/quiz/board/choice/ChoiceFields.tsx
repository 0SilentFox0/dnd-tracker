'use client';

import { useTranslations } from 'next-intl';

import { AbilityRaises } from './AbilityRaises';
import type { ChoiceViewProps, NextChoice } from './choice-view';
import { OptionPicks } from './OptionPicks';
import { SkillPicks } from './SkillPicks';
import { SpellPicks } from './SpellPicks';

import { resolveChoiceCount } from '@/systems/d20/rules/choices/count';
import {
    isKnownPick,
    type PickerContext,
    togglePick,
} from '@/systems/d20/rules/choices/options/pick-rows';
import type { Choice } from '@/systems/d20/types/choices';
import { ChoiceSummary } from '@/systems/d20/ui/hero/choices/picker/ChoicePickerParts';
import type { ChoicePick } from '@/types/characters/picks';

const aboutKey = ({ kind, spells, grant }: Choice) => {
    if (kind === 'skill' || kind === 'expertise') return kind;

    if (kind !== 'spell' || grant) return null;

    return spells?.maxLevel === 0 ? 'cantrip' : 'spell';
};

interface ChoiceFieldsProps {
    campaignId: string;
    choice: Choice;
    value: ChoicePick[];
    onChange: (next: ChoicePick[]) => void;
    ctx: PickerContext;
    /** choices that the picks of this one opened elsewhere on the board */
    next?: NextChoice[];
}

/** The large view of one choice in the quiz; the choice wizard of the sheet has the small `ChoicePicker` */
export function ChoiceFields({
    campaignId,
    choice,
    value,
    onChange,
    ctx,
    next = [],
}: ChoiceFieldsProps) {
    const t = useTranslations('characterQuiz.board');

    const tc = useTranslations('choices.picker');

    const target = resolveChoiceCount(choice, ctx.level, ctx.columns);

    const { kind, description } = choice;

    const key = aboutKey(choice);

    const about = key && t(`about.${key}`);

    const isSkill = kind === 'skill' || kind === 'expertise';

    const view: ChoiceViewProps = {
        choice,
        value,
        target,
        ctx,
        onToggle: (id) => {
            const picks = togglePick(value, id, target);

            if (picks !== value) onChange(picks);
        },
    };

    return (
        <div className="quiz-picks">
            {!isSkill &&
                (description ? (
                    <ChoiceSummary title={choice.label} text={description} />
                ) : (
                    about && <p className="quiz-panel-note">{about}</p>
                ))}
            {value.some((p) => !isKnownPick(choice, p, ctx)) && (
                <p className="text-hud-danger">{tc('notFound')}</p>
            )}
            {(kind === 'option' || kind === 'feat') && (
                <OptionPicks {...view} next={next} />
            )}
            {isSkill && (
                <SkillPicks {...view} intro={description || about || ''} />
            )}
            {kind === 'spell' && (
                <SpellPicks {...view} campaignId={campaignId} />
            )}
            {kind === 'abilityScore' && (
                <AbilityRaises
                    choice={choice}
                    value={value}
                    onChange={onChange}
                    ctx={ctx}
                />
            )}
        </div>
    );
}
