import RequireAuth from '@/components/u/RequireAuth';

/** Applying to sell needs an account (C1). The same account buys and sells. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAuth kind="sell" from="Sell on Uplift">{children}</RequireAuth>;
}
