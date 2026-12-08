import RegisterFlow from "./RegisterFlow";

export const metadata = {
  title: "Register — Watch Bidder",
};

interface RegisterPageProps {
  searchParams: Promise<{ role?: string; handle?: string }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const role = params.role;
  const initialRole = role === 'dealer' || role === 'seller' ? role : '';

  // Landing funnel handoff: carries through to SellerReviewStep, which lands
  // the seller on the wizard's auction-setup step instead of the dashboard.
  return <RegisterFlow initialRole={initialRole} handle={params.handle} />;
}
