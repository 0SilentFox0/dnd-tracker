'use client';

import type { FieldProps } from './FieldRenderer';
import { SelectInput } from './SelectInput';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';

export function StatSelect(props: FieldProps<string | undefined>) {
    const { campaignId } = useAbilityEditor();

    const { stats } = useAbilityComposition(campaignId);

    const options = (props.meta.options ?? []).filter((o) =>
        stats.includes(o.value as never)
    );

    return <SelectInput {...props} meta={{ ...props.meta, options }} />;
}
