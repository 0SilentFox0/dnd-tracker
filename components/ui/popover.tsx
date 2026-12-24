'use client';

import * as React from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';

import { containSubmit } from '@/components/ui/contain-submit';
import { useHudPortalClass } from '@/components/ui/portal-class';
import { cn } from '@/lib/utils';

const Popover = PopoverPrimitive.Root;

const PopoverTrigger = PopoverPrimitive.Trigger;

const PopoverAnchor = PopoverPrimitive.Anchor;

function PopoverContent({
    className,
    sideOffset = 6,
    align = 'start',
    ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
    const hudClass = useHudPortalClass();

    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
                data-slot="popover-content"
                onSubmit={containSubmit}
                sideOffset={sideOffset}
                align={align}
                className={cn(
                    'z-50 rounded-xl bg-hud-panel shadow-[var(--hud-sh)] p-2 text-hud-ink outline-hidden duration-150 ease-[var(--ease-out)] data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 motion-reduce:animate-none',
                    hudClass,
                    className
                )}
                {...props}
            />
        </PopoverPrimitive.Portal>
    );
}

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger };
