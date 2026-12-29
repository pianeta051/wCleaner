import { CustomerInvoices } from "./CustomerInvoices";
import type { Invoice } from "../../types/types";

import {
  CUSTOMER_ID,
  CUSTOMER_SLUG,
  FIRST_ADDRESS_ID,
  SECOND_ADDRESS_ID,
  FOURTH_JOB_ID,
  createTestInvoice,
  FIRST_INVOICE as SHARED_FIRST_INVOICE,
  SECOND_INVOICE as SHARED_SECOND_INVOICE,
  THIRD_INVOICE as SHARED_THIRD_INVOICE,
} from "../../../cypress/fixtures";

import {
  setupApiMocks,
  mockInvoices as mockInvoicesApi,
  type MockInvoicesOptions,
} from "../../../cypress/support/api";

import {
  assertLoading,
  assertNotLoading,
  assertResponseStatus,
  assertAlert,
} from "../../../cypress/support/ui";

import { TEST_API_URL } from "../../../cypress/support/constants";

// Constants

const INVOICES_PATH = `/customers/${CUSTOMER_ID}/invoices`;

const INVOICES_URL = `${TEST_API_URL}${INVOICES_PATH}`;

const NEXT_TOKEN = "next-page-token";
const LAST_TOKEN = "last-page-token";

// Invoice fixtures

// Preserve the original test dates and payment states.

const FIRST_INVOICE: Invoice = {
  ...SHARED_FIRST_INVOICE,
  date: new Date(2025, 5, 15, 12).getTime(),
  description: "Window cleaning",
  paid: true,
};

const SECOND_INVOICE: Invoice = {
  ...SHARED_SECOND_INVOICE,
  date: new Date(2025, 6, 20, 12).getTime(),
  description: "Gutter cleaning",
  addressId: FIRST_ADDRESS_ID,
  address: undefined,
  paid: false,
};

const THIRD_INVOICE: Invoice = {
  ...SHARED_THIRD_INVOICE,
  date: new Date(2025, 7, 25, 12).getTime(),
  description: "Conservatory cleaning",
  addressId: SECOND_ADDRESS_ID,
  address: undefined,
  paid: false,
};

const FOURTH_INVOICE = createTestInvoice({
  jobId: FOURTH_JOB_ID,
  invoiceNumber: "INV-004",
  invoiceNumberRaw: 4,
  date: new Date(2025, 8, 10, 12).getTime(),
  description: "Window cleaning",
  addressId: SECOND_ADDRESS_ID,
  address: undefined,
  paid: true,
});

const INVOICES = [FIRST_INVOICE, SECOND_INVOICE, THIRD_INVOICE];

// Types

type MountOptions = {
  customerId?: string;
  customerSlug?: string;
};

type PaginationOptions = {
  secondPageDelay?: number;
  secondPageStatusCode?: number;
  includeThirdPage?: boolean;
};

// HTTP mocks

const mockInvoices = (options: MockInvoicesOptions = {}) =>
  mockInvoicesApi(CUSTOMER_ID, {
    invoices: [],
    ...options,
  });

const mockPaginatedInvoices = ({
  secondPageDelay = 0,
  secondPageStatusCode = 200,
  includeThirdPage = false,
}: PaginationOptions = {}) => {
  // Register the general first-page matcher first.
  mockInvoices({
    invoices: [FIRST_INVOICE, SECOND_INVOICE],
    nextToken: NEXT_TOKEN,
    alias: "getFirstPage",
  });

  // Register specific pagination matchers afterwards.
  mockInvoices({
    invoices: [THIRD_INVOICE],
    nextToken: includeThirdPage ? LAST_TOKEN : undefined,
    query: {
      nextToken: NEXT_TOKEN,
    },
    statusCode: secondPageStatusCode,
    delay: secondPageDelay,
    alias: "getNextPage",
    error: "Unable to load next page",
  });

  mockInvoices({
    invoices: [FOURTH_INVOICE],
    query: {
      nextToken: LAST_TOKEN,
    },
    alias: "getLastPage",
  });
};

// Component mounting

const mountComponent = ({
  customerId = CUSTOMER_ID,
  customerSlug = CUSTOMER_SLUG,
}: MountOptions = {}) => {
  cy.mountWithProviders(
    <CustomerInvoices customerId={customerId} customerSlug={customerSlug} />
  );
};

// Element selectors

const findHeading = () =>
  cy.findByRole("heading", {
    name: "Invoices",
    exact: true,
  });

const findInvoiceList = () =>
  cy.findByRole("list", {
    name: "Customer invoices",
  });

const findInvoiceLink = (invoiceNumber: string) =>
  cy.findByRole("link", {
    name: `Open invoice ${invoiceNumber}`,
    exact: true,
  });

const findDownloadLink = (invoiceNumber: string) =>
  cy.findByRole("link", {
    name: `Download invoice ${invoiceNumber}`,
    exact: true,
  });

const findLoadMoreButton = () =>
  cy.findByRole("button", {
    name: "Load more",
    exact: true,
  });

const findEmptyState = () =>
  cy.findByText("No invoices found.", {
    exact: true,
  });

const findErrorMessage = () =>
  cy.findByText("Could not load invoices", {
    exact: true,
  });

// Test helpers

const getInvoiceUrl = (jobId: string, customerSlug = CUSTOMER_SLUG) =>
  `/admin/customers/${customerSlug}/jobs/${jobId}/invoice`;

const expectInvoiceVisible = (invoice: Invoice) => {
  findInvoiceLink(invoice.invoiceNumber).should("be.visible");

  findDownloadLink(invoice.invoiceNumber).should("be.visible");
};

const assertInvoiceCount = (count: number) => {
  findInvoiceList().within(() => {
    cy.findAllByRole("listitem").should("have.length", count);
  });
};

const assertInvoicesLoading = () => assertLoading("Loading invoices");

const assertInvoicesNotLoading = () => assertNotLoading("Loading invoices");

// Component tests

describe("CustomerInvoices Component", () => {
  beforeEach(() => {
    cy.viewport(1280, 900);

    setupApiMocks();

    mockInvoices();
  });

  // Rendering

  describe("Rendering", () => {
    it("renders the invoices heading", () => {
      mountComponent();

      cy.wait("@getInvoices");

      findHeading().should("be.visible");
    });

    it("shows an empty state when no invoices exist", () => {
      mountComponent();

      cy.wait("@getInvoices");

      findEmptyState().should("be.visible");

      findInvoiceList().should("not.exist");
    });

    it("renders a single invoice", () => {
      mockInvoices({
        invoices: [FIRST_INVOICE],
      });

      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceList().should("be.visible");

      assertInvoiceCount(1);

      expectInvoiceVisible(FIRST_INVOICE);
    });

    it("renders multiple invoices", () => {
      mockInvoices({
        invoices: INVOICES,
      });

      mountComponent();

      cy.wait("@getInvoices");

      assertInvoiceCount(3);

      INVOICES.forEach(expectInvoiceVisible);
    });
  });

  // Loading states

  describe("Loading states", () => {
    it("shows a loading indicator while fetching invoices", () => {
      mockInvoices({
        invoices: INVOICES,
        delay: 1500,
      });

      mountComponent();

      assertInvoicesLoading();

      cy.wait("@getInvoices");
    });

    it("hides the loading indicator after fetching invoices", () => {
      mockInvoices({
        invoices: INVOICES,
        delay: 1500,
      });

      mountComponent();

      assertInvoicesLoading();

      cy.wait("@getInvoices");

      assertInvoicesNotLoading();

      findInvoiceList().should("be.visible");
    });

    it("does not show the empty state while loading", () => {
      mockInvoices({
        invoices: INVOICES,
        delay: 1500,
      });

      mountComponent();

      assertInvoicesLoading();

      findEmptyState().should("not.exist");

      cy.wait("@getInvoices");

      findEmptyState().should("not.exist");
    });
  });

  // Invoice data

  describe("Invoice data", () => {
    it("displays the correct invoice number", () => {
      mockInvoices({
        invoices: [FIRST_INVOICE],
      });

      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceLink("INV-001").should("contain.text", "INV-001");
    });

    it("displays the invoice date in the expected format", () => {
      mockInvoices({
        invoices: [FIRST_INVOICE],
      });

      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceLink("INV-001").should("contain.text", "15 Jun 2025");
    });

    it("displays the correct information for multiple invoices", () => {
      mockInvoices({
        invoices: INVOICES,
      });

      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceLink("INV-001").should("contain.text", "15 Jun 2025");

      findInvoiceLink("INV-002").should("contain.text", "20 Jul 2025");

      findInvoiceLink("INV-003").should("contain.text", "25 Aug 2025");
    });

    it("requests invoices using the correct customer ID", () => {
      mountComponent();

      cy.wait("@getInvoices").then(({ request }) => {
        expect(request.method).to.equal("GET");

        expect(new URL(request.url).pathname).to.equal(INVOICES_PATH);

        expect(request.url).to.include(INVOICES_URL);
      });
    });

    it("enables pagination in the initial request", () => {
      mountComponent();

      cy.wait("@getInvoices").then(({ request }) => {
        expect(request.query.paginationDisabled).to.equal("false");

        expect(request.query.nextToken ?? "").to.equal("");
      });
    });
  });

  // Invoice navigation

  describe("Invoice navigation", () => {
    beforeEach(() => {
      mockInvoices({
        invoices: INVOICES,
      });
    });

    it("generates the correct invoice link", () => {
      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceLink("INV-001").should(
        "have.attr",
        "href",
        getInvoiceUrl(FIRST_INVOICE.jobId)
      );
    });

    it("opens the invoice securely in a new tab", () => {
      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceLink("INV-001")
        .should("have.attr", "target", "_blank")
        .and("have.attr", "rel", "noopener noreferrer");
    });

    it("renders a download action for each invoice", () => {
      mountComponent();

      cy.wait("@getInvoices");

      INVOICES.forEach((invoice) => {
        findDownloadLink(invoice.invoiceNumber).should("be.visible");
      });
    });

    it("generates the correct download link", () => {
      mountComponent();

      cy.wait("@getInvoices");

      INVOICES.forEach((invoice) => {
        findDownloadLink(invoice.invoiceNumber).should(
          "have.attr",
          "href",
          getInvoiceUrl(invoice.jobId)
        );
      });
    });

    it("opens the download link securely in a new tab", () => {
      mountComponent();

      cy.wait("@getInvoices");

      findDownloadLink("INV-001")
        .should("have.attr", "target", "_blank")
        .and("have.attr", "rel", "noopener noreferrer");
    });

    it("uses the customer slug provided through props", () => {
      const customSlug = "another-customer";

      mountComponent({
        customerSlug: customSlug,
      });

      cy.wait("@getInvoices");

      const expectedUrl = getInvoiceUrl(FIRST_INVOICE.jobId, customSlug);

      findInvoiceLink("INV-001").should("have.attr", "href", expectedUrl);

      findDownloadLink("INV-001").should("have.attr", "href", expectedUrl);
    });
  });

  // Pagination

  describe("Pagination", () => {
    it("shows the Load more button when more invoices exist", () => {
      mockPaginatedInvoices();

      mountComponent();

      cy.wait("@getFirstPage");

      findLoadMoreButton().should("be.visible").and("be.enabled");
    });

    it("hides the Load more button when no more invoices exist", () => {
      mockInvoices({
        invoices: INVOICES,
      });

      mountComponent();

      cy.wait("@getInvoices");

      findInvoiceList().should("be.visible");

      findLoadMoreButton().should("not.exist");
    });

    it("requests the next page when clicking Load more", () => {
      mockPaginatedInvoices();

      mountComponent();

      cy.wait("@getFirstPage");

      findLoadMoreButton().click();

      cy.wait("@getNextPage").then(({ request }) => {
        expect(request.query.nextToken).to.equal(NEXT_TOKEN);

        expect(request.query.paginationDisabled).to.equal("false");
      });

      expectInvoiceVisible(THIRD_INVOICE);
    });

    it("preserves existing invoices when loading another page", () => {
      mockPaginatedInvoices();

      mountComponent();

      cy.wait("@getFirstPage");

      expectInvoiceVisible(FIRST_INVOICE);
      expectInvoiceVisible(SECOND_INVOICE);

      findLoadMoreButton().click();

      cy.wait("@getNextPage");

      expectInvoiceVisible(FIRST_INVOICE);
      expectInvoiceVisible(SECOND_INVOICE);
      expectInvoiceVisible(THIRD_INVOICE);

      assertInvoiceCount(3);
    });

    it("disables the Load more button while loading", () => {
      mockPaginatedInvoices({
        secondPageDelay: 1500,
        includeThirdPage: true,
      });

      mountComponent();

      cy.wait("@getFirstPage");

      findLoadMoreButton().click();

      findLoadMoreButton().should("be.disabled");

      cy.wait("@getNextPage");

      expectInvoiceVisible(THIRD_INVOICE);

      findLoadMoreButton().should("be.enabled");
    });

    it("hides the Load more button after loading the last page", () => {
      mockPaginatedInvoices();

      mountComponent();

      cy.wait("@getFirstPage");

      findLoadMoreButton().click();

      cy.wait("@getNextPage");

      expectInvoiceVisible(THIRD_INVOICE);

      findLoadMoreButton().should("not.exist");
    });

    it("supports loading multiple additional pages", () => {
      mockPaginatedInvoices({
        includeThirdPage: true,
      });

      mountComponent();

      cy.wait("@getFirstPage");

      findLoadMoreButton().click();

      cy.wait("@getNextPage").then(({ request }) => {
        expect(request.query.nextToken).to.equal(NEXT_TOKEN);
      });

      expectInvoiceVisible(THIRD_INVOICE);

      findLoadMoreButton().should("be.enabled").click();

      cy.wait("@getLastPage").then(({ request }) => {
        expect(request.query.nextToken).to.equal(LAST_TOKEN);
      });

      expectInvoiceVisible(FOURTH_INVOICE);

      assertInvoiceCount(4);

      findLoadMoreButton().should("not.exist");
    });
  });

  // Error handling

  describe("Error handling", () => {
    it("shows an error message when the initial request fails", () => {
      mockInvoices({
        statusCode: 500,
      });

      mountComponent();

      assertResponseStatus("@getInvoices", 500);

      findErrorMessage().should("be.visible");

      assertAlert("Could not load invoices");
    });

    it("does not show the empty state when the request fails", () => {
      mockInvoices({
        statusCode: 500,
      });

      mountComponent();

      cy.wait("@getInvoices");

      findErrorMessage().should("be.visible");

      findEmptyState().should("not.exist");

      findInvoiceList().should("not.exist");
    });

    it("handles unauthorized requests", () => {
      mockInvoices({
        statusCode: 403,
      });

      mountComponent();

      assertResponseStatus("@getInvoices", 403);

      findErrorMessage().should("be.visible");
    });

    it("handles a customer that does not exist", () => {
      mockInvoices({
        statusCode: 404,
      });

      mountComponent();

      assertResponseStatus("@getInvoices", 404);

      findErrorMessage().should("be.visible");
    });

    it("handles an error when loading additional invoices", () => {
      mockPaginatedInvoices({
        secondPageStatusCode: 500,
      });

      mountComponent();

      cy.wait("@getFirstPage");

      expectInvoiceVisible(FIRST_INVOICE);

      findLoadMoreButton().click();

      assertResponseStatus("@getNextPage", 500);

      findErrorMessage().should("be.visible");

      assertInvoicesNotLoading();
    });
  });
});
