'use client';

import * as React from 'react';
import * as SwitchPrimitives from '@radix-ui/react-switch';

import { cn } from '@/lib/utils';

const Switch = React.forwardRef<
    React.ElementRef<typeof SwitchPrimitives.Root>,
    React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
    <SwitchPrimitives.Root
        className={cn(
            'peer relative inline-flex h-[22px] w-10 shrink-0 cursor-pointer items-center rounded-full border border-hud-line bg-hud-inset transition-colors duration-200 hover:border-hud-accent before:absolute before:-inset-y-[9px] before:inset-x-0 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-hud-accent data-[state=checked]:bg-hud-accent',
            className
        )}
        {...props}
        ref={ref}
    >
        <SwitchPrimitives.Thumb
            className={cn(
                'pointer-events-none block size-4 rounded-full bg-hud-panel-2 shadow-[var(--hud-sh-btn)] ring-0 transition-transform duration-200 ease-[var(--ease-out)] data-[state=checked]:translate-x-[20px] data-[state=unchecked]:translate-x-[2px]'
            )}
        />
    </SwitchPrimitives.Root>
));

Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
