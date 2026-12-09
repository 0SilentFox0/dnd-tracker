'use client';

import { systemUiOf } from './lookup';
import { SystemGate } from './SystemGate';
import type { DraftFormProps } from './types';

import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

function DraftFormBody({
    system,
    ...props
}: DraftFormProps & { system: SystemSelection }) {
    const DraftForm = systemUiOf(system.key, system.modules).DraftForm;

    return DraftForm ? <DraftForm {...props} /> : null;
}

/** Resolves the system's creation form after its UI chunk loads, so pages never import the eager UI root */
export function SystemDraftForm({
    system,
    ...props
}: DraftFormProps & { system: SystemSelection }) {
    return (
        <SystemGate system={system}>
            <DraftFormBody system={system} {...props} />
        </SystemGate>
    );
}
