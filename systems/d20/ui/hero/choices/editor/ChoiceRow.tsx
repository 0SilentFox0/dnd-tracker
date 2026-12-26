'use client';

import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';

import {
    ChoiceCountFields,
    ChoiceDescriptionField,
} from './ChoiceCommonFields';
import { ChoiceHeaderRow } from './ChoiceHeaderRow';
import {
    AbilityScoreChoiceFields,
    OptionChoiceFields,
    SkillChoiceFields,
    SpellChoiceFields,
} from './ChoiceKindFields';
import { TechnicalIdField } from './TechnicalIdField';

import { Disclosure } from '@/components/ui/disclosure';
import type { Choice } from '@/systems/d20/types/choices';

type OptionProps = ComponentProps<typeof OptionChoiceFields>;

interface ChoiceRowProps extends ComponentProps<typeof ChoiceHeaderRow> {
    options: Pick<OptionProps, 'campaignId' | 'classColumns' | 'errors'>;
    defaultOpen: boolean;
}

function ChoiceSummary({ choice }: { choice: Choice }) {
    const t = useTranslations('choices');

    return (
        <>
            <span className="hud-sc">
                {choice.label || t('list.newChoice')}
            </span>
            <span className="text-xs text-hud-muted">
                {[
                    t(`kinds.${choice.kind}`),
                    typeof choice.count === 'number'
                        ? `×${choice.count}`
                        : null,
                    choice.lineage ? t('list.lineageTag') : null,
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </span>
        </>
    );
}

function KindFields(props: OptionProps) {
    const { choice, owner, onPatch } = props;

    switch (choice.kind) {
        case 'skill':
        case 'expertise':
            return <SkillChoiceFields choice={choice} onPatch={onPatch} />;

        case 'abilityScore':
            return (
                <AbilityScoreChoiceFields choice={choice} onPatch={onPatch} />
            );

        case 'spell':
            return (
                <SpellChoiceFields
                    choice={choice}
                    owner={owner}
                    onPatch={onPatch}
                />
            );

        case 'option':
        case 'feat':
            return <OptionChoiceFields {...props} />;
    }
}

/** One choice of a race, class or feat, folded into its summary */
export function ChoiceRow({
    index,
    choice,
    owner,
    kinds,
    actions,
    options,
    defaultOpen,
}: ChoiceRowProps) {
    const t = useTranslations('choices');

    const { onPatch } = actions;

    return (
        <Disclosure
            className="rounded-lg border border-hud-line/60"
            triggerClassName="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
            defaultOpen={defaultOpen}
            summary={<ChoiceSummary choice={choice} />}
        >
            <div className="space-y-3 p-3 pt-1">
                <ChoiceHeaderRow
                    index={index}
                    choice={choice}
                    owner={owner}
                    kinds={kinds}
                    actions={actions}
                />
                <ChoiceCountFields
                    index={index}
                    choice={choice}
                    owner={owner}
                    classColumns={options.classColumns}
                    onPatch={onPatch}
                />
                <ChoiceDescriptionField
                    index={index}
                    choice={choice}
                    onPatch={onPatch}
                />
                <KindFields
                    choice={choice}
                    owner={owner}
                    onPatch={onPatch}
                    {...options}
                />
                <TechnicalIdField
                    id={`choice-${index}-id`}
                    value={choice.id}
                    labels={{ name: t('header.id'), hint: t('header.idHint') }}
                    onChange={(id) => onPatch({ id })}
                />
            </div>
        </Disclosure>
    );
}
