'use client';

import type { WfrpDraftFormState } from '../types';
import { BiographyFields } from './identity-fields';

import './wfrp-quiz.css';
import { StoryBoard } from '@/components/quiz/story/StoryBoard';

export function StoryScreen({ form }: { form: WfrpDraftFormState }) {
    return (
        <StoryBoard
            story={form.story}
            summary={form.identity.values.background}
        >
            <BiographyFields form={form} />
        </StoryBoard>
    );
}
