import { FC, ReactNode, useState } from "react";
import { ThemeProvider } from "@mui/material";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { MemoryRouter, MemoryRouterProps } from "react-router-dom";
import { SWRConfig, SWRConfiguration } from "swr";

import { theme } from "../../src/theme";

import { AuthContext, AuthContextData } from "../../src/context/AuthContext";

export type TestProviderOptions = {
  isAdmin?: boolean;
  auth?: Partial<AuthContextData>;
  initialEntries?: MemoryRouterProps["initialEntries"];
  initialIndex?: number;
  swrConfig?: SWRConfiguration;
};

type TestProvidersProps = TestProviderOptions & {
  children: ReactNode;
};

export const TestProviders: FC<TestProvidersProps> = ({
  children,
  isAdmin = true,
  auth,
  initialEntries = ["/"],
  initialIndex,
  swrConfig,
}) => {
  const [cache] = useState(() => new Map());

  const authContextValue: AuthContextData = {
    user: null,
    authStatus: "authenticated",
    isInGroup: (group) => isAdmin && group === "Admin",
    ...auth,
  };

  return (
    <ThemeProvider theme={theme}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <SWRConfig
          value={{
            provider: () => cache,
            shouldRetryOnError: false,
            revalidateOnFocus: false,
            revalidateOnReconnect: false,
            dedupingInterval: 0,
            ...swrConfig,
          }}
        >
          <MemoryRouter
            initialEntries={initialEntries}
            initialIndex={initialIndex}
          >
            <AuthContext.Provider value={authContextValue}>
              {children}
            </AuthContext.Provider>
          </MemoryRouter>
        </SWRConfig>
      </LocalizationProvider>
    </ThemeProvider>
  );
};
