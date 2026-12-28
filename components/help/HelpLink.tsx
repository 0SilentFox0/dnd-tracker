'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';

import { useHelpLink } from '@/lib/hooks/help';

/** A link that stays inside the campaign when it leads to the knowledge base */
export function HelpLink({
    href,
    ...props
}: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
    return <Link {...props} href={useHelpLink(href)} />;
}
