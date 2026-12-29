import "./commands";

import { mount } from "cypress/react";

import { API_URL } from "../../src/services/dataApi";
import { ADMIN_QUERIES_URL } from "../../src/services/adminQueries";
import { STORAGE_API_URL } from "../../src/services/files";

import {
  TEST_HOSTNAME,
  TEST_API_URL,
  TEST_ADMIN_QUERIES_URL,
  TEST_STORAGE_API_URL,
} from "./constants";

import { mountWithProviders } from "./mount";

Cypress.Commands.add("mount", mount);

Cypress.Commands.add("mountWithProviders", mountWithProviders);

beforeEach(() => {
  // Ensure that component tests use mocked API endpoints.
  expect(API_URL).to.equal(TEST_API_URL);

  expect(ADMIN_QUERIES_URL).to.equal(TEST_ADMIN_QUERIES_URL);

  // Prevent storage operations from reaching AWS.
  expect(STORAGE_API_URL).to.equal(TEST_STORAGE_API_URL);

  // Fail immediately when a storage request is not mocked.
  cy.intercept(
    {
      hostname: TEST_HOSTNAME,
      pathname: "/files/**",
    },
    (request) => {
      throw new Error(
        `Unexpected storage request: ${request.method} ${request.url}`
      );
    }
  );
});
