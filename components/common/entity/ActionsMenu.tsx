'use client';

import {
    type ComponentProps,
    type ComponentType,
    Fragment,
    type MouseEvent,
    useRef,
} from 'react';
import Link from 'next/link';
import { MoreVertical } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface ActionsMenuItem {
    label: string;
    icon: ComponentType<{ className?: string }>;
    onSelect?: (event: MouseEvent) => void;
    href?: string;
    destructive?: boolean;
    disabled?: boolean;
    separatorBefore?: boolean;
    /** Opens a non-modal surface that takes focus: the menu must not pull it back. */
    takesFocus?: boolean;
}

interface ActionsMenuProps {
    actions: ActionsMenuItem[];
    label?: string;
    triggerSize?: ComponentProps<typeof Button>['size'];
    triggerClassName?: string;
    iconClassName?: string;
    onTriggerClick?: (event: MouseEvent) => void;
    stopPropagation?: boolean;
}

export function ActionsMenu({
    actions,
    label,
    triggerSize = 'icon',
    triggerClassName,
    iconClassName = 'h-4 w-4',
    onTriggerClick,
    stopPropagation,
}: ActionsMenuProps) {
    const handedOff = useRef(false);

    if (actions.length === 1) {
        const [
            {
                label: itemLabel,
                icon: Icon,
                onSelect,
                href,
                destructive,
                disabled,
            },
        ] = actions;

        const className = cn(
            destructive && 'text-hud-crimson-fg hover:text-hud-crimson-fg',
            triggerClassName
        );

        const icon = <Icon className={iconClassName} />;

        return href ? (
            <Button
                asChild
                variant="ghost"
                size={triggerSize}
                className={className}
                disabled={disabled}
            >
                <Link href={href} aria-label={itemLabel} title={itemLabel}>
                    {icon}
                </Link>
            </Button>
        ) : (
            <Button
                type="button"
                variant="ghost"
                size={triggerSize}
                className={className}
                aria-label={itemLabel}
                title={itemLabel}
                disabled={disabled}
                onClick={(e) => {
                    if (stopPropagation) e.stopPropagation();

                    onTriggerClick?.(e);
                    onSelect?.(e);
                }}
            >
                {icon}
            </Button>
        );
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size={triggerSize}
                    className={triggerClassName}
                    aria-label={label}
                    onClick={onTriggerClick}
                >
                    <MoreVertical className={iconClassName} />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                onCloseAutoFocus={(e) => {
                    if (handedOff.current) e.preventDefault();

                    handedOff.current = false;
                }}
            >
                {actions.map(
                    ({
                        label: itemLabel,
                        icon: Icon,
                        onSelect,
                        href,
                        destructive,
                        disabled,
                        separatorBefore,
                        takesFocus,
                    }) => {
                        const content = (
                            <>
                                <Icon className="mr-2 h-4 w-4" />
                                {itemLabel}
                            </>
                        );

                        return (
                            <Fragment key={itemLabel}>
                                {separatorBefore && <DropdownMenuSeparator />}
                                {href ? (
                                    <DropdownMenuItem
                                        asChild
                                        variant={
                                            destructive
                                                ? 'destructive'
                                                : undefined
                                        }
                                        disabled={disabled}
                                    >
                                        <Link href={href}>{content}</Link>
                                    </DropdownMenuItem>
                                ) : (
                                    <DropdownMenuItem
                                        variant={
                                            destructive
                                                ? 'destructive'
                                                : undefined
                                        }
                                        disabled={disabled}
                                        onClick={(e) => {
                                            if (stopPropagation)
                                                e.stopPropagation();

                                            handedOff.current = !!takesFocus;
                                            onSelect?.(e);
                                        }}
                                    >
                                        {content}
                                    </DropdownMenuItem>
                                )}
                            </Fragment>
                        );
                    }
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
