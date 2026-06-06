import { Suspense } from "react";
import SignInForm from "./SignInForm";

export const metadata = {
  title: "Sign In — Luvore",
};

export default function SignInPage() {
  // SignInForm reads `next` via useSearchParams, which must sit under Suspense.
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
