import { Route, Routes } from "react-router-dom";
import { CustomerDetails } from "./CustomerDetails";
import { createTestCustomer } from "../../../../../cypress/fixtures/customers";
import {
  mockAddresses,
  mockCustomer,
  mockInvoices,
  mockJobs,
  mockJobTypes,
  mockUsers,
  setupApiMocks,
} from "../../../../../cypress/support/api";

const mountDetails = (slug?: string) =>
  cy.mountWithProviders(
    <Routes>
      <Route path="/admin/customers/:slug?" element={<CustomerDetails />} />
    </Routes>,
    { initialEntries: [slug ? "/admin/customers/" + slug : "/admin/customers"] }
  );

describe("CustomerDetails", () => {
  beforeEach(() => setupApiMocks());

  it("shows the missing page without requesting a customer when the slug is absent", () => {
    mountDetails();
    cy.findByText("404 Page Not Found").should("exist");
  });

  it("loads the selected customer by slug and populates the form", () => {
    const email = "ada@example.com";
    const customer = createTestCustomer({ email });
    mockCustomer(customer.slug, { customer });
    mockUsers();
    mockJobTypes();
    mockAddresses();
    mockJobs(customer.id, { jobs: [] });
    mockInvoices(customer.id, { invoices: [] });
    mountDetails(customer.slug);
    cy.wait("@getCustomer");
    cy.findByDisplayValue(customer.name).should("exist");
    cy.findByDisplayValue(email).should("exist");
  });

  it("shows the missing page when the customer request returns 404", () => {
    mockCustomer("not-existent", { statusCode: 404 });
    mountDetails("not-existent");
    cy.wait("@getCustomer");
    cy.findByText("404 Page Not Found").should("exist");
    cy.findByText("Back Home")
      .closest("a")
      .should("have.attr", "href", "/log-in");
  });
});
