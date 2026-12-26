import { LocaleScope } from '@/lib/i18n/scopes/locale-scope';

export default function Layout({ children }: { children: React.ReactNode }) {
    return (
        <LocaleScope namespaces={['common', 'validation', 'auth']}>
            {children}
        </LocaleScope>
    );
}
