import { authMetadata } from '@/app/(app)/(auth)/auth-metadata';
import { ForgotPasswordScreen } from '@/components/auth/AuthScreens';

export const generateMetadata = () => authMetadata('forgot');

export default function ForgotPasswordPage() {
    return <ForgotPasswordScreen />;
}
