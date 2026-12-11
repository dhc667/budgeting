import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import "./i18n/i18n";
import { RouterProvider } from "react-router/dom";
import { InstanceProvider } from "./instance/InstanceProvider";
import { createQueryClient } from "./query-client";
import { createAppRouter } from "./router";

export function App() {
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(createAppRouter);

  return (
    <QueryClientProvider client={queryClient}>
      <InstanceProvider>
        {/* As a transition, a screen opened after a save could wait up to 5 seconds on a slow
            device: each update from the save's pull restarted its render, while the form behind
            it called its own new name taken. */}
        <RouterProvider router={router} useTransitions={false} />
      </InstanceProvider>
    </QueryClientProvider>
  );
}
