import { SignInPage } from "@/components/ui/sign-in-flow-1";

export default function SignUpPage() {
  return (
    <div className="flex w-full h-screen justify-center items-center">
      <SignInPage mode="signup" />
    </div>
  );
}
