import RequireAuth from '@/components/u/RequireAuth';

/** Profile needs an account (C1). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAuth kind="profile">{children}</RequireAuth>;
}
