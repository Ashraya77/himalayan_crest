"use client";
import { QueryClientProvider } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useState, useEffect, type ReactNode } from "react";
import { createScope } from "../operations/query/client";

const Tools =
  process.env.NODE_ENV === "development"
    ? dynamic(
        () =>
          import("@tanstack/react-query-devtools").then(
            (m) => m.ReactQueryDevtools,
          ),
        { ssr: false },
      )
    : null;

// The layout owns only session state. A keyed provider owns each authenticated workspace.
export default function QueryProvider({
  children,
  onDenied,
}: {
  children: ReactNode;
  onDenied?: (status: number) => void;
}) {
  const [{ client, mount }] = useState(createScope);
  useEffect(() => mount(onDenied), [mount, onDenied]);
  return (
    <QueryClientProvider client={client}>
      {children}
      {Tools && onDenied && <Tools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
