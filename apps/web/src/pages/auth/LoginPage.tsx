import { SignInPage } from '@/components/ui/sign-in-flow-1';

export default function LoginPage() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <SignInPage mode="login" />
    </div>
  );
}
