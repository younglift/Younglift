import RequireAuth from '@/components/u/RequireAuth';

/** Checkout needs an account (C1). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAuth kind="checkout" from="Bag">{children}</RequireAuth>;
}
