'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';

export function CatalogEditLink({ href }: { href: string }) {
    const t = useTranslations('common.actions');

    const writable = useCanEditContent();

    return (
        <Button variant="outline" size="sm" asChild>
            <Link href={href}>{writable ? t('edit') : t('open')}</Link>
        </Button>
    );
}

export function CatalogDeleteMenu({ onDelete }: { onDelete: () => void }) {
    const t = useTranslations('common.actions');

    return (
        <ActionsMenu
            triggerSize="sm"
            triggerClassName="h-8 w-8 p-0"
            actions={[
                {
                    label: t('delete'),
                    icon: Trash2,
                    onSelect: onDelete,
                    destructive: true,
                },
            ]}
        />
    );
}
