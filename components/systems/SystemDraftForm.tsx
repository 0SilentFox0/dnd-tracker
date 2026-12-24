'use client';

import type { ReactNode } from 'react';

import { systemUiOf } from './lookup';
import { SystemGate } from './SystemGate';
import type { DraftFormProps } from './types';

type SystemDraftFormProps = DraftFormProps & {
    /** Shown when the system has no form of its own */
    fallback?: ReactNode;
};

function DraftFormBody({ fallback = null, ...props }: SystemDraftFormProps) {
    const { key, modules } = props.system;

    const { DraftForm } = systemUiOf(key, modules);

    return DraftForm ? <DraftForm {...props} /> : fallback;
}

/** Resolves the system's creation form after its UI chunk loads, so pages never import the eager UI root */
export function SystemDraftForm(props: SystemDraftFormProps) {
    return (
        <SystemGate system={props.system}>
            <DraftFormBody {...props} />
        </SystemGate>
    );
}
