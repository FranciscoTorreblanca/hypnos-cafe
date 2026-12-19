import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/hooks/AuthProvider";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";

const auth = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      getSession: async () => ({ data: { session: auth.signedIn ? { user: { id: "test-user" } } : null } }),
    },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: null }),
        then: (resolve: (value: { data: unknown[] }) => unknown) => Promise.resolve({ data: [] }).then(resolve),
      };
      return query;
    },
  },
}));

afterEach(() => { cleanup(); auth.signedIn = false; });

function SessionProbe() {
  const { user, loading } = useAuth();
  return <output data-testid="session">{loading ? "loading" : user?.id ?? "signed-out"}</output>;
}

describe("shared authentication context", () => {
  it("initializes the consumer hook inside the separate provider", async () => {
    render(<QueryClientProvider client={new QueryClient()}><AuthProvider><SessionProbe /></AuthProvider></QueryClientProvider>);
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
  });

  // A signed-in user never reaches the redirect branch, so no router is needed here.
  it("renders an authenticated protected page with the separate provider", async () => {
    auth.signedIn = true;
    const tree = <QueryClientProvider client={new QueryClient()}><AuthProvider><ProtectedRoute><SessionProbe /></ProtectedRoute></AuthProvider></QueryClientProvider>;
    const { rerender } = render(tree);
    expect(await screen.findByText("test-user")).toBeInTheDocument();
    rerender(tree);
    expect(screen.getByTestId("session")).toHaveTextContent("test-user");
  });
});