import {
    HELP_ICONS,
    type HelpIconKey,
} from '@/lib/constants/platform/help-icons';

export function HelpIcon({
    name,
    className,
}: {
    name: HelpIconKey;
    className?: string;
}) {
    const Icon = HELP_ICONS[name];

    return <Icon aria-hidden data-icon={name} className={className} />;
}

export function HelpMedallion({ name }: { name: HelpIconKey }) {
    return (
        <span aria-hidden className="help-medallion">
            <HelpIcon name={name} />
        </span>
    );
}
