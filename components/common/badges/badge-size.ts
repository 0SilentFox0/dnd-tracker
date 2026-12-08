export function valueSizeClass(
    value: number | string
): 'text-lg' | 'text-base' | 'text-sm' | 'text-xs' {
    const len = String(value).length;

    if (len <= 2) return 'text-lg';

    if (len === 3) return 'text-base';

    if (len === 4) return 'text-sm';

    return 'text-xs';
}
