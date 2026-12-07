import RequireAuth from '@/components/u/RequireAuth';

/** Messages need an account (C1). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAuth kind="message">{children}</RequireAuth>;
}
