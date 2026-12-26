'use client';

import { useCallback } from 'react';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';

type Issue = Parameters<typeof translateIssue>[1];

/** One sentence for a list of schema issues, each said once */
export function useIssueText(): (issues: readonly Issue[]) => string {
    const t = useTranslator();

    return useCallback(
        (issues) =>
            [...new Set(issues.map((i) => translateIssue(t, i)))].join('. '),
        [t]
    );
}
