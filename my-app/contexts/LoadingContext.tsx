"use client";

import * as React from "react";

type LoadingContextValue = {
  isLoading: boolean;
  loadingText?: string;
  setLoading?: (isLoading: boolean, loadingText?: string) => void;
};

const LoadingContext = React.createContext<LoadingContextValue>({
  isLoading: false,
  loadingText: "",
});

export function LoadingProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value?: LoadingContextValue;
}) {
  return (
    <LoadingContext.Provider
      value={
        value ?? {
          isLoading: false,
          loadingText: "",
        }
      }
    >
      {children}
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  return React.useContext(LoadingContext);
}

export { LoadingContext };
