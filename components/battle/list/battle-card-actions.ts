import { Trash2 } from 'lucide-react';

export const deleteBattleAction = (
    label: string,
    del: { isDeleting: boolean; onDelete: () => Promise<void> | void },
    separatorBefore?: boolean
) => ({
    label,
    icon: Trash2,
    destructive: true as const,
    disabled: del.isDeleting,
    onSelect: () => void del.onDelete(),
    ...(separatorBefore !== undefined && { separatorBefore }),
});
