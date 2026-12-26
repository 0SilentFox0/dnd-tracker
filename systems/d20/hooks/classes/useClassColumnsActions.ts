import { useTranslations } from 'next-intl';

import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import type { ClassColumn } from '@/systems/d20/types/classes';

export function useClassColumnsActions(
    value: ClassColumn[],
    onChange: (next: ClassColumn[]) => void
) {
    const t = useTranslations('classes');

    const patch = (i: number, next: Partial<ClassColumn>) =>
        onChange(value.map((c, j) => (j === i ? { ...c, ...next } : c)));

    const setPool = (i: number, on: boolean) =>
        onChange(
            value.map((c, j) => {
                if (j !== i) return c;

                const { pool: _drop, ...rest } = c;

                return on ? { ...rest, pool: { rest: 'long' as const } } : rest;
            })
        );

    const add = () => {
        const n = value.length + 1;

        onChange([
            ...value,
            {
                key: `column-${n}`,
                label: t('columns.defaultLabel', { n }),
                values: Array(MAX_CLASS_LEVEL).fill(''),
            },
        ]);
    };

    const remove = (i: number) => onChange(value.filter((_, j) => j !== i));

    return { patch, setPool, add, remove };
}
