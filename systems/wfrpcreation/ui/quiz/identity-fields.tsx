'use client';

import { useTranslations } from 'next-intl';

import { IdentityGoals } from '../IdentityGoals';
import type { WfrpDraftFormState } from '../types';
import { isInvalid } from './helpers';

import { BoardSection } from '@/components/quiz/board/BoardSection';
import { NameQuestion } from '@/components/quiz/NameQuestion';
import { StoryBiography } from '@/components/quiz/story/StoryBiography';
import { SelectField } from '@/components/ui/select-field';
import { ALIGNMENTS } from '@/lib/constants/characters/alignment';
import { useAlignmentLabel } from '@/lib/hooks/systems-kit';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';

export function NameSection({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.identity');

    const { values, set } = form.identity;

    const invalid = isInvalid(form, 'name');

    return (
        <BoardSection index={1} title={t('name')} note="" invalid={invalid}>
            <NameQuestion
                value={values.name}
                onChange={(name) => set({ name })}
                invalid={invalid}
                maxLength={100}
                labels={{
                    placeholder: t('name'),
                    hint: t('namePlaceholder'),
                    generate: '',
                }}
            />
        </BoardSection>
    );
}

export function BiographyFields({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.identity');

    const alignmentLabel = useAlignmentLabel();

    const { values, set } = form.identity;

    return (
        <StoryBiography
            identity={form.identity}
            field={{
                label: t('background'),
                placeholder: t('backgroundPlaceholder'),
            }}
        >
            {RULE_SYSTEM_REGISTRY.wfrp.identity?.alignments && (
                <SelectField
                    aria-label={t('alignment')}
                    value={values.alignment ?? ''}
                    onValueChange={(alignment) => set({ alignment })}
                    placeholder={t('alignmentPlaceholder')}
                    options={ALIGNMENTS.map((a) => ({
                        value: a,
                        label: alignmentLabel(a),
                    }))}
                    allowNone
                    triggerClassName="w-full"
                />
            )}
            <IdentityGoals form={form} />
        </StoryBiography>
    );
}
