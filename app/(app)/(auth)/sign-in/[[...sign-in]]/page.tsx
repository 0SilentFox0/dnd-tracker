import { authMetadata } from '@/app/(app)/(auth)/auth-metadata';
import { SignInScreen } from '@/components/auth/AuthScreens';

export const generateMetadata = () => authMetadata('signIn', { noindex: true });

export default function SignInPage() {
    return <SignInScreen />;
}
