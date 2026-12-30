'use client';

import { useTranslations } from 'next-intl';

import type { WfrpDraftFormState } from '../types';
import { BiographyFields, NameSection } from './identity-fields';

import './wfrp-quiz.css';
import { BoardSection } from '@/components/quiz/board/BoardSection';

/** An existing draft: the mechanics are settled, only the person can change */
export function IdentityScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('heroStory');

    return (
        <div className="wfrp-stats">
            <NameSection form={form} />
            <BoardSection index={2} title={t('biography')} note="">
                <BiographyFields form={form} />
            </BoardSection>
        </div>
    );
}
