'use client';

import { useMemo, useState } from 'react';

import { COMPENDIUM_PAGE_SIZES } from '@/lib/constants/content/compendium-import';
import { usePager } from '@/lib/hooks/common';
import { REPORT_ROW_FILTERS } from '@/lib/utils/compendium-import/labels';
import type { CompendiumReport } from '@/types/content/compendium-import';

type Filter = keyof typeof REPORT_ROW_FILTERS;

export function useReportRows(rows: CompendiumReport['rows']) {
    const [filter, setFilter] = useState<Filter>(() =>
        rows.some(REPORT_ROW_FILTERS.changed) ||
        !rows.some(REPORT_ROW_FILTERS.manual)
            ? 'changed'
            : 'manual'
    );

    const visible = useMemo(
        () => rows.filter(REPORT_ROW_FILTERS[filter]),
        [rows, filter]
    );

    const pager = usePager(visible, COMPENDIUM_PAGE_SIZES.reportRows);

    return {
        filter,
        setFilter,
        pager,
        empty: visible.length === 0,
        hidden: rows.length - visible.length,
    };
}

export type ReportRows = ReturnType<typeof useReportRows>;
