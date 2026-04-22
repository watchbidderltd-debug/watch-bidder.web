import RegisterFlow from "./RegisterFlow";

export const metadata = {
  title: "Register — Luvore",
};

interface RegisterPageProps {
  searchParams: Promise<{ role?: string }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const role = params.role;
  const initialRole = role === 'dealer' || role === 'seller' ? role : '';

  return <RegisterFlow initialRole={initialRole} />;
}
