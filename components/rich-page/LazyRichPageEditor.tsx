'use client';

import dynamic from 'next/dynamic';

import { LoadingState } from '@/components/common/states';

export const LazyRichPageEditor = dynamic(
    () => import('./RichPageEditor').then((m) => m.RichPageEditor),
    { loading: () => <LoadingState variant="form" count={1} /> }
);
