'use client';

import { useTranslations } from 'next-intl';

import { IdentityGoals } from '../IdentityGoals';
import type { WfrpDraftFormState } from '../types';
import { isInvalid } from './helpers';

import { HudButton } from '@/components/hud';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { NameQuestion } from '@/components/quiz/NameQuestion';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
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

    const ts = useTranslations('wfrpStory');

    const alignmentLabel = useAlignmentLabel();

    const { values, set, quiz } = form.identity;

    return (
        <div className="wfrp-biography">
            <Textarea
                aria-label={t('background')}
                rows={6}
                maxLength={4000}
                value={values.background ?? ''}
                placeholder={t('backgroundPlaceholder')}
                onChange={(e) => set({ background: e.target.value })}
            />
            {quiz.canReplace && (
                <HudButton className="quiz-btn" onClick={quiz.replace}>
                    {ts('replace')}
                </HudButton>
            )}
            {quiz.truncated && (
                <p className="quiz-panel-note">{ts('truncated')}</p>
            )}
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
        </div>
    );
}
