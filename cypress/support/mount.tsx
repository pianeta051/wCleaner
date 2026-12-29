import type { ReactNode } from "react";
import { mount } from "cypress/react";

import { TestProviders, type TestProviderOptions } from "./TestProviders";

type MountOptions = Parameters<typeof mount>[1];

export type MountWithProvidersOptions = TestProviderOptions & {
  mountOptions?: MountOptions;
};

export const mountWithProviders = (
  component: ReactNode,
  options: MountWithProvidersOptions = {}
) => {
  const { mountOptions, ...providerOptions } = options;

  return mount(
    <TestProviders {...providerOptions}>{component}</TestProviders>,
    mountOptions
  );
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Cypress custom command type augmentation.
  namespace Cypress {
    interface Chainable {
      mountWithProviders: typeof mountWithProviders;
    }
  }
}
