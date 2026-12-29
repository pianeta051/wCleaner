import { CustomerSelector } from "./CustomerSelector";
import { createTestCustomer } from "../../../cypress/fixtures/customers";
import { mockCustomers, setupApiMocks } from "../../../cypress/support/api";

describe("CustomerSelector", () => {
  const customer = createTestCustomer();
  const input = () => cy.findByRole("combobox", { name: /customer/i });
  const next = () => cy.findByRole("button", { name: "Continue" });

  beforeEach(() => {
    setupApiMocks();
    mockCustomers({ query: { mode: "search" } });
    cy.mountWithProviders(
      <CustomerSelector onSelectCustomer={cy.stub().as("select")} />
    );
    cy.wait("@getCustomers");
  });

  it("shows both results and waits for explicit confirmation", () => {
    next().should("be.disabled");
    input().click();
    cy.findAllByRole("option").should("have.length", 2);
    cy.findByRole("option", { name: customer.name }).click();
    cy.get("@select").should("not.have.been.called");
    next().click();
    cy.get("@select").should("have.been.calledOnce");
    cy.get("@select").its("firstCall.args.0.id").should("equal", customer.id);
  });

  it("uses the server search and disables continuation after clearing", () => {
    mockCustomers({
      customers: [customer],
      query: { mode: "search", search: "Ada" },
      alias: "search",
    });
    input().type("Ada");
    cy.wait("@search");
    cy.findAllByRole("option").should("have.length", 1);
    cy.findByRole("option", { name: customer.name }).click();
    next().should("be.enabled");
    input().clear();
    next().should("be.disabled");
    cy.get("@select").should("not.have.been.called");
  });
});
