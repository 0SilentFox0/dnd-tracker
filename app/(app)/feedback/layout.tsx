import { LocaleScope } from '@/lib/i18n/scopes/locale-scope';

export default function FeedbackLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <LocaleScope namespaces={['common', 'feedback']}>
            {children}
        </LocaleScope>
    );
}
