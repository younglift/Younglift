import RequireAuth from '@/components/u/RequireAuth';

/** Following needs an account (C1). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAuth kind="follow">{children}</RequireAuth>;
}
