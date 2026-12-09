'use client';

import type { ComponentProps } from 'react';
import dynamic from 'next/dynamic';

import { LoadingState } from '@/components/common/states';

const Editor = dynamic(
    () => import('./RichPageEditor').then((m) => m.RichPageEditor),
    { loading: () => <LoadingState variant="form" count={1} /> }
);

export function LazyRichPageEditor(
    props: ComponentProps<typeof import('./RichPageEditor').RichPageEditor>
) {
    return <Editor {...props} />;
}
