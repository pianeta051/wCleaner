import { Link, Route, Routes, useLocation } from "react-router-dom";

import { Customers } from "./Customers";
import { CustomerDetails } from "../CustomerDetails/CustomerDetails";
import { customerToFormValues } from "../../../../helpers/customer";

import type { Customer } from "../../../../types/types";
import type { CustomerFormValues } from "../../../../components/Customer/CustomerForm/CustomerForm";

import { createTestCustomer } from "../../../../../cypress/fixtures";

import {
  TEST_HOSTNAME,
  CORS_HEADERS,
} from "../../../../../cypress/support/constants";

import {
  setupApiMocks,
  mockCustomers as mockCustomersApi,
  mockCreateCustomer,
  mockDeleteCustomer,
  mockOutcodes,
  mockUsers,
  mockJobTypes,
  mockAddresses,
  mockJobs,
  mockInvoices,
  type MockCustomersOptions,
} from "../../../../../cypress/support/api";

import {
  getAutocomplete,
  selectAutocompleteOption,
  assertDialogOpen,
  assertDialogClosed,
  cancelDialog,
  confirmDialog,
  submitDialog,
  assertAlert,
  assertNoRequests,
  assertRequestCount,
  assertRequestBodyIncludes,
} from "../../../../../cypress/support/ui";

// Constants

const path = "/admin/customers";

const listRoute = {
  method: "GET",
  hostname: TEST_HOSTNAME,
  pathname: "/customers",
};

const OUTCODE_LABEL = /search uk postcode/i;

const SEARCH_PLACEHOLDER = "Search customer";

// Customer fixtures

const ada = createTestCustomer({
  id: "ada",
  name: "Ada Green",
  slug: "ada-green",
  address: "1 Green Street",
  postcode: "E1 6AN",
  email: "ada@example.test",
});

const ben = createTestCustomer({
  id: "ben",
  name: "Ben River",
  slug: "ben-river",
  address: "2 Market Street",
  postcode: "SW1A 1AA",
  email: "ben@example.test",
});

const DEFAULT_CUSTOMERS = [ada, ben];

// Navigation destination

const CustomerDestination = () => {
  const { pathname } = useLocation();

  return (
    <>
      <output>{pathname}</output>

      <Link to={path}>Customers</Link>
    </>
  );
};

// Types

type MountComponentOptions = {
  isAdmin?: boolean;
  details?: React.ReactElement;
};

// Component mounting

const mountComponent = ({
  isAdmin = true,
  details = <CustomerDestination />,
}: MountComponentOptions = {}) => {
  const groups = isAdmin ? ["Admin"] : [];

  cy.mountWithProviders(
    <Routes>
      <Route path={path} element={<Customers />} />

      <Route path={`${path}/:slug`} element={details} />
    </Routes>,
    {
      isAdmin,
      initialEntries: [path],
      auth: {
        user: {
          username: "test-user",
          userId: "test-user",
          groups,
        },
      },
    }
  );
};

// API mocks

const mockCustomers = (
  customers: Customer[] = DEFAULT_CUSTOMERS,
  totalCustomers = customers.length,
  nextToken?: string,
  options: MockCustomersOptions = {}
) =>
  mockCustomersApi({
    customers,
    totalCustomers,
    nextToken,
    ...options,
  });

const mockCustomerDetailsDependencies = (customerId: string) => {
  mockUsers({
    users: [],
  });

  mockJobTypes({
    jobTypes: [],
  });

  mockAddresses(customerId, {
    addresses: [],
  });

  mockJobs(customerId, {
    jobs: [],
  });

  mockInvoices(customerId, {
    invoices: [],
  });
};

// Dynamic API mocks

const mockDynamicCustomers = (getCustomers: () => Customer[]) => {
  cy.intercept(listRoute, (request) => {
    const customers = getCustomers();

    request.reply({
      headers: CORS_HEADERS,
      body: {
        customers,
        totalCustomers: customers.length,
      },
    });
  }).as("getCustomers");
};

const mockPaginatedCustomers = (nextPageToken: string, delay = 0) => {
  cy.intercept(listRoute, (request) => {
    const nextToken = new URL(request.url).searchParams.get("nextToken");

    if (nextToken === null) {
      request.reply({
        headers: CORS_HEADERS,
        body: {
          customers: [ada],
          totalCustomers: 2,
          nextToken: nextPageToken,
        },
      });

      return;
    }

    expect(nextToken).to.equal(nextPageToken);

    request.alias = "nextPage";

    request.reply({
      delay,
      headers: CORS_HEADERS,
      body: {
        customers: [ben],
        totalCustomers: 2,
      },
    });
  });
};

type MockCustomerFilterOptions = {
  parameter: "search" | "outcodeFilter";
  expectedValue?: string;
  customers?: Customer[];
  filteredCustomers?: Customer[];
  alias: string;
  statusCode?: number;
};

const mockCustomerFilter = ({
  parameter,
  expectedValue,
  customers = DEFAULT_CUSTOMERS,
  filteredCustomers = [ben],
  alias,
  statusCode = 200,
}: MockCustomerFilterOptions) => {
  cy.intercept(listRoute, (request) => {
    const value = new URL(request.url).searchParams.get(parameter);

    if (value) {
      if (expectedValue !== undefined) {
        expect(value).to.equal(expectedValue);
      }

      request.alias = alias;

      request.reply({
        statusCode,
        headers: CORS_HEADERS,
        body:
          statusCode >= 200 && statusCode < 300
            ? {
                customers: filteredCustomers,
                totalCustomers: filteredCustomers.length,
              }
            : {
                error: "INTERNAL_ERROR",
              },
      });

      return;
    }

    request.reply({
      headers: CORS_HEADERS,
      body: {
        customers,
        totalCustomers: customers.length,
      },
    });
  });
};

// Element selectors

const findCustomerLink = (customer: Customer) =>
  cy.findByRole("link", {
    name: customer.name,
  });

const findCustomerRow = (customer: Customer) =>
  findCustomerLink(customer).closest("tr");

const findSearchField = () => cy.findByPlaceholderText(SEARCH_PLACEHOLDER);

const findOutcodeSelector = () => getAutocomplete(OUTCODE_LABEL);

const findOutcodeAccordion = () =>
  cy.findByRole("button", {
    name: OUTCODE_LABEL,
  });

const findNewCustomerButton = () =>
  cy.findByRole("button", {
    name: "New customer",
  });

const findFirstCustomerButton = () =>
  cy.findByRole("button", {
    name: "Create your first customer",
  });

const findLoadMoreButton = () =>
  cy.findByRole("button", {
    name: "Load more",
  });

const findSaveButton = () =>
  cy.findByRole("button", {
    name: "Save",
  });

const findCancelButton = () =>
  cy.findByRole("button", {
    name: "Cancel",
  });

const findCustomersTable = () => cy.findByRole("table");

const findBillingAddressField = () => cy.findByLabelText(/^billing address\b/i);

// Interaction helpers

const fillCustomerForm = (formValues: CustomerFormValues) => {
  cy.findByLabelText(/^full name\b/i).type(formValues.name);

  findBillingAddressField().type(formValues.address);

  cy.findByLabelText(/^postcode\b/i, {
    selector: 'input[name="postcode"][required]',
  }).type(formValues.postcode);

  if (formValues.email) {
    cy.findByLabelText(/^email\b/i).type(formValues.email);
  }
};

const searchCustomers = (value: string) => {
  findSearchField().clear().type(`${value}{enter}`);
};

const selectOutcode = (outcode: string) =>
  selectAutocompleteOption(OUTCODE_LABEL, outcode);

const openDeleteConfirmation = (customer: Customer) => {
  findCustomerRow(customer).within(() => {
    cy.get('[data-testid="DeleteOutlinedIcon"]').click();
  });
};

const navigateToCustomers = () =>
  cy
    .findByRole("link", {
      name: "Customers",
      exact: true,
    })
    .click();

// Custom assertions

const expectTotalCustomers = (total: number) =>
  cy.contains(`Total customers: ${total}`).should("be.visible");

const expectCustomerVisible = (customer: Customer) =>
  findCustomerLink(customer).should("be.visible");

const expectCustomerNotVisible = (customer: Customer) =>
  findCustomerLink(customer).should("not.exist");

const expectCustomerDestination = (customer: Customer) =>
  cy.findByRole("status").should("have.text", `${path}/${customer.slug}`);

const expectCustomerRows = (total: number) => {
  findCustomersTable().within(() => {
    cy.findAllByRole("row").should("have.length", total + 1);
  });
};

const expectFilteredCustomers = () => {
  expectCustomerVisible(ben);

  expectCustomerNotVisible(ada);

  expectTotalCustomers(1);
};

// Component tests

describe("CustomersPage", () => {
  beforeEach(() => {
    cy.viewport(1280, 900);

    setupApiMocks();

    mockOutcodes({
      outcodes: ["E1", "SW1A"],
    });
  });

  // CUSTOMERS LIST

  describe("Customers list", () => {
    it("displays a list of existing customers", () => {
      mockCustomers();

      mountComponent();

      cy.wait("@getCustomers");

      cy.findByText("Customers").should("be.visible");

      findCustomersTable().within(() => {
        cy.findAllByRole("row").should("have.length", 3);

        findCustomerLink(ada)
          .should("be.visible")
          .and("have.attr", "href", `${path}/${ada.slug}`);

        findCustomerLink(ben)
          .should("be.visible")
          .and("have.attr", "href", `${path}/${ben.slug}`);
      });

      expectTotalCustomers(2);
    });

    it("displays the total number of customers returned by the API", () => {
      mockCustomers([ada, ben], 25, "next-page");

      mountComponent();

      cy.wait("@getCustomers");

      expectTotalCustomers(25);

      expectCustomerRows(2);
    });

    it("displays the empty state when there are no customers", () => {
      mockCustomers([]);

      mountComponent();

      cy.wait("@getCustomers");

      assertAlert("No customers found");

      findFirstCustomerButton().should("be.visible");

      findCustomersTable().should("not.exist");
    });

    it("displays a loading indicator while loading customers", () => {
      mockCustomers(DEFAULT_CUSTOMERS, 2, undefined, {
        delay: 1000,
      });

      mountComponent();

      cy.wait("@getOutcodes");

      cy.findByRole("progressbar").should("be.visible");

      findCustomersTable().should("not.exist");

      cy.wait("@getCustomers");

      findCustomersTable().should("be.visible");

      cy.findByRole("progressbar").should("not.exist");
    });

    it("navigates to the customer details page when clicking a customer", () => {
      mockCustomers();

      mountComponent();

      findCustomerLink(ada).click();

      expectCustomerDestination(ada);
    });
  });

  // ERROR HANDLING

  describe("Error handling", () => {
    it("displays an error message when the API returns an error", () => {
      mockCustomersApi({
        statusCode: 500,
        error: "INTERNAL_ERROR",
      });

      mountComponent();

      cy.wait("@getCustomers");

      cy.findByText("Internal error").should("be.visible");

      findCustomersTable().should("not.exist");

      findFirstCustomerButton().should("not.exist");
    });

    it("displays an error message when a customer returned by the API is invalid", () => {
      mockCustomersApi({
        body: {
          customers: [
            ada,
            {
              id: "invalid-customer",
            },
          ],
          totalCustomers: 2,
        },
      });

      mountComponent();

      cy.wait("@getCustomers");

      cy.findByText("Internal error").should("be.visible");

      findCustomersTable().should("not.exist");
    });

    it("displays an error message when a search request fails", () => {
      mockCustomerFilter({
        parameter: "search",
        expectedValue: "Ben",
        alias: "searchCustomers",
        statusCode: 500,
      });

      mountComponent();

      expectCustomerVisible(ada);

      searchCustomers("Ben");

      cy.wait("@searchCustomers");

      cy.findByText("Internal error").should("be.visible");

      findSearchField().should("be.visible").and("be.enabled");
    });
  });

  // PAGINATION

  describe("Pagination", () => {
    it("displays the Load more button when a nextToken is available", () => {
      mockCustomers([ada], 2, "page +2");

      mountComponent();

      cy.wait("@getCustomers");

      findLoadMoreButton().should("be.visible").and("be.enabled");
    });

    it("does not display the Load more button when there are no more customers", () => {
      mockCustomers();

      mountComponent();

      cy.wait("@getCustomers");

      findCustomersTable().should("be.visible");

      findLoadMoreButton().should("not.exist");
    });

    it("loads the next page without removing existing customers", () => {
      mockPaginatedCustomers("page +2");

      mountComponent();

      expectCustomerVisible(ada);

      expectCustomerNotVisible(ben);

      findLoadMoreButton().click();

      cy.wait("@nextPage");

      findCustomersTable().within(() => {
        cy.findAllByRole("row").should("have.length", 3);

        expectCustomerVisible(ada);

        expectCustomerVisible(ben);
      });

      expectTotalCustomers(2);

      findLoadMoreButton().should("not.exist");
    });

    it("disables the Load more button while loading the next page", () => {
      mockPaginatedCustomers("page-2", 1000);

      mountComponent();

      findLoadMoreButton().click();

      cy.findByRole("button", {
        name: "Loading...",
      }).should("be.disabled");

      expectCustomerVisible(ada);

      cy.wait("@nextPage");

      expectCustomerVisible(ben);

      findLoadMoreButton().should("not.exist");
    });
  });

  // CREATE CUSTOMER

  describe("Create customer", () => {
    it("opens the new customer modal when clicking New customer", () => {
      mockCustomers();

      mountComponent();

      findNewCustomerButton().click();

      assertDialogOpen();

      findSaveButton().should("be.visible");

      findCancelButton().should("be.visible");
    });

    it("opens the new customer modal from the empty state", () => {
      mockCustomers([]);

      mountComponent();

      findFirstCustomerButton().click();

      assertDialogOpen();

      findSaveButton().should("be.visible");
    });

    it("closes the new customer modal without creating a customer", () => {
      mockCustomers();

      mockCreateCustomer({
        customer: ben,
        statusCode: 201,
      });

      mountComponent();

      findNewCustomerButton().click();

      cancelDialog();

      assertDialogClosed();

      assertNoRequests("@createCustomer");

      findCustomersTable().should("be.visible");
    });

    it("creates a customer and navigates to the customer details page", () => {
      const formValues = customerToFormValues(ben);

      let customers = [ada];

      mockDynamicCustomers(() => customers);

      cy.intercept(
        {
          method: "POST",
          hostname: TEST_HOSTNAME,
          pathname: "/customers",
        },
        (request) => {
          customers = [ada, ben];

          request.reply({
            statusCode: 201,
            headers: CORS_HEADERS,
            body: {
              customer: ben,
            },
          });
        }
      ).as("createCustomer");

      mountComponent();

      expectCustomerVisible(ada);

      findNewCustomerButton().click();

      fillCustomerForm(formValues);

      submitDialog();

      assertRequestBodyIncludes("@createCustomer", {
        name: formValues.name,
        address: formValues.address,
        postcode: formValues.postcode,
        email: formValues.email,
      });

      expectCustomerDestination(ben);

      assertRequestCount("@createCustomer", 1);

      navigateToCustomers();

      expectCustomerVisible(ada);

      expectCustomerVisible(ben);

      expectTotalCustomers(2);
    });
  });

  // UPDATE CUSTOMER

  describe("Update customer", () => {
    it("updates the customer address in the list after editing the customer", () => {
      mockCustomerDetailsDependencies(ben.id);

      const newAddress = "8 River Road";

      let customer = ben;

      mockDynamicCustomers(() => [ada, customer]);

      cy.intercept(
        {
          method: "GET",
          hostname: TEST_HOSTNAME,
          pathname: `/customers/${ben.slug}`,
        },
        (request) => {
          request.reply({
            headers: CORS_HEADERS,
            body: {
              customer,
            },
          });
        }
      ).as("getCustomer");

      cy.intercept(
        {
          method: "PUT",
          hostname: TEST_HOSTNAME,
          pathname: `/customers/${ben.id}`,
        },
        (request) => {
          expect(request.body.address).to.equal(newAddress);

          customer = {
            ...ben,
            address: newAddress,
          };

          request.reply({
            headers: CORS_HEADERS,
            body: {
              customer,
            },
          });
        }
      ).as("editCustomer");

      mountComponent({
        details: <CustomerDetails />,
      });

      findCustomerLink(ben).click();

      cy.get("section#details").within(() => {
        findBillingAddressField().should("have.value", ben.address);

        findBillingAddressField().clear().type(newAddress);

        findSaveButton().click();
      });

      cy.wait("@editCustomer");

      cy.findByText("Customer updated!").should("be.visible");

      navigateToCustomers();

      findCustomerRow(ben).within(() => {
        cy.findByText(newAddress).should("be.visible");

        cy.findByText(ben.address).should("not.exist");
      });

      expectTotalCustomers(2);
    });
  });

  // DELETE CUSTOMER

  describe("Delete customer", () => {
    it("does not delete a customer when the confirmation is cancelled", () => {
      mockCustomers();

      mockDeleteCustomer(ben.id, {
        statusCode: 200,
        body: {},
      });

      mountComponent();

      openDeleteConfirmation(ben);

      cancelDialog();

      assertDialogClosed();

      assertNoRequests("@deleteCustomer");

      expectCustomerVisible(ben);

      expectTotalCustomers(2);
    });

    it("removes a customer from the list after confirming the deletion", () => {
      let customers = [ada, ben];

      mockDynamicCustomers(() => customers);

      cy.intercept(
        {
          method: "DELETE",
          hostname: TEST_HOSTNAME,
          pathname: `/customers/${ben.id}`,
        },
        (request) => {
          customers = [ada];

          request.reply({
            headers: CORS_HEADERS,
            body: {},
          });
        }
      ).as("deleteCustomer");

      mountComponent();

      openDeleteConfirmation(ben);

      confirmDialog();

      cy.wait("@deleteCustomer");

      assertDialogClosed();

      expectCustomerNotVisible(ben);

      expectCustomerVisible(ada);

      expectTotalCustomers(1);

      assertRequestCount("@deleteCustomer", 1);
    });
  });

  // SEARCH AND FILTERS

  describe("Search and filters", () => {
    it("filters customers by search term", () => {
      mockCustomerFilter({
        parameter: "search",
        expectedValue: "Ben",
        alias: "searchCustomers",
      });

      mountComponent();

      expectCustomerVisible(ada);

      searchCustomers("  Ben  ");

      cy.wait("@searchCustomers");

      expectFilteredCustomers();
    });

    it("filters customers by outcode", () => {
      mockCustomerFilter({
        parameter: "outcodeFilter",
        expectedValue: "SW1A",
        alias: "filterCustomers",
      });

      mountComponent();

      expectCustomerVisible(ada);

      selectOutcode("SW1A");

      cy.wait("@filterCustomers");

      expectFilteredCustomers();
    });

    it("filters customers by search term and outcode", () => {
      cy.intercept(listRoute, (request) => {
        const query = new URL(request.url).searchParams;

        const search = query.get("search");

        const outcode = query.get("outcodeFilter");

        if (search) {
          expect(search).to.equal("Ben");
        }

        if (outcode) {
          expect(outcode).to.equal("SW1A");
        }

        if (search && outcode) {
          request.alias = "combinedFilters";
        } else if (search) {
          request.alias = "searchCustomers";
        }

        const customers = search || outcode ? [ben] : DEFAULT_CUSTOMERS;

        request.reply({
          headers: CORS_HEADERS,
          body: {
            customers,
            totalCustomers: customers.length,
          },
        });
      });

      mountComponent();

      expectCustomerVisible(ada);

      searchCustomers("Ben");

      cy.wait("@searchCustomers");

      selectOutcode("SW1A");

      cy.wait("@combinedFilters");

      expectFilteredCustomers();
    });

    it("keeps the search controls visible when no customers match the search", () => {
      mockCustomerFilter({
        parameter: "search",
        filteredCustomers: [],
        alias: "emptySearch",
      });

      mountComponent();

      expectCustomerVisible(ada);

      searchCustomers("Unknown customer");

      cy.wait("@emptySearch");

      expectCustomerNotVisible(ada);

      expectCustomerNotVisible(ben);

      findSearchField().should("be.visible").and("be.enabled");

      findNewCustomerButton().should("be.visible");

      expectTotalCustomers(0);

      findFirstCustomerButton().should("not.exist");
    });

    it("keeps the outcode selector visible when no customers match the selected outcode", () => {
      mockCustomerFilter({
        parameter: "outcodeFilter",
        customers: [ada],
        filteredCustomers: [],
        alias: "emptyOutcode",
      });

      mountComponent();

      expectCustomerVisible(ada);

      selectOutcode("SW1A");

      cy.wait("@emptyOutcode");

      expectCustomerNotVisible(ada);

      findOutcodeSelector().should("be.visible");

      findSearchField().should("be.visible");

      expectTotalCustomers(0);

      findFirstCustomerButton().should("not.exist");
    });
  });

  // RESPONSIVE DESIGN

  describe("Responsive design", () => {
    it("displays the outcode selector directly on desktop", () => {
      mockCustomers();

      mountComponent();

      cy.wait("@getOutcodes");

      findOutcodeSelector().should("be.visible");

      findOutcodeAccordion().should("not.exist");
    });

    it("displays the postcode accordion on mobile devices", () => {
      cy.viewport(390, 844);

      mockCustomers();

      mountComponent();

      cy.wait("@getCustomers");
      cy.wait("@getOutcodes");

      findOutcodeAccordion()
        .should("be.visible")
        .and("have.attr", "aria-expanded", "false");

      findOutcodeAccordion().click();

      findOutcodeAccordion().should("have.attr", "aria-expanded", "true");

      findOutcodeSelector().should("be.visible");

      findOutcodeAccordion().click();

      findOutcodeAccordion().should("have.attr", "aria-expanded", "false");

      findNewCustomerButton().should("be.visible");

      expectTotalCustomers(2);
    });

    it("allows filtering customers by outcode on mobile devices", () => {
      cy.viewport(390, 844);

      mockCustomerFilter({
        parameter: "outcodeFilter",
        expectedValue: "SW1A",
        alias: "mobileFilter",
      });

      mountComponent();

      findOutcodeAccordion().click();

      selectOutcode("SW1A");

      cy.wait("@mobileFilter");

      expectTotalCustomers(1);
    });
  });

  // PERMISSIONS

  describe("Permissions", () => {
    it("does not display the customers management interface to non-admin users", () => {
      mockCustomers();

      mountComponent({
        isAdmin: false,
      });

      cy.get("body").should("not.contain.text", "Customers");

      findCustomersTable().should("not.exist");

      findNewCustomerButton().should("not.exist");

      findSearchField().should("not.exist");

      assertDialogClosed();
    });
  });
});
