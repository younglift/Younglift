/** Saved works without an account: a signed-out visitor's saves stay in this browser and join the account on
    sign-in (Justinas 2026-12-28, site audit; was RequireAuth, C1). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
