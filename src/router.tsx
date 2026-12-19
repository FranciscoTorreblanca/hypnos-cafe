import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { installPersistence } from "@/offline/persister";
import { bindQueryClient } from "@/offline/enqueue";
import { APP_VERSION } from "@/version";
import { installBudgetRefresh } from "@/lib/budgetRefresh";
import { installTvAutoSync } from "@/hooks/useHypnosTv";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        refetchOnReconnect: "always",
        refetchOnMount: true,
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: 1,
        networkMode: "offlineFirst",
      },
      mutations: {
        networkMode: "offlineFirst",
      },
    },
  });

  // Offline persistence, financial refresh and TV sync need the browser (IndexedDB, window events).
  if (typeof window !== "undefined") {
    installPersistence(queryClient, APP_VERSION);
    installBudgetRefresh(queryClient);
    installTvAutoSync(queryClient);
    bindQueryClient(queryClient);
  }

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
