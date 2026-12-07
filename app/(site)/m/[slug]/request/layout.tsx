import RequireAuth from '@/components/u/RequireAuth';

/** A custom request needs an account (C1). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAuth kind="request">{children}</RequireAuth>;
}
