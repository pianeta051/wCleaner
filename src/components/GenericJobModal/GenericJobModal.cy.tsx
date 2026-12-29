import { GenericJobModal } from "./GenericJobModal";
import {
  mockAddresses,
  mockCustomers,
  mockJobTypes,
  mockUsers,
  setupApiMocks,
} from "../../../cypress/support/api";
import { createTestCustomer } from "../../../cypress/fixtures/customers";

describe("GenericJobModal", () => {
  it("requires an explicit customer, resets a cleared choice and cancels without creating a job", () => {
    setupApiMocks();
    mockCustomers({ customers: [createTestCustomer()] });
    mockJobTypes();
    mockUsers();
    mockAddresses();
    cy.mountWithProviders(
      <GenericJobModal
        open
        onClose={cy.stub().as("close")}
        onSubmit={cy.stub().as("submit")}
      />
    );
    const next = () => cy.findByRole("button", { name: "Continue" });
    const customer = () => cy.findByRole("combobox", { name: /customer/i });
    const choose = () => {
      customer().click();
      cy.findByRole("option", { name: /Ada Green/ }).click();
    };
    next().should("be.disabled");
    choose();
    next().should("be.enabled");
    customer().clear();
    next().should("be.disabled");
    customer().blur();
    cy.get("@close").should("not.have.been.called");
    choose();
    next().click();
    cy.wait("@getAddresses");
    cy.findByRole("button", { name: "Continue" }).should("not.exist");
    cy.findByRole("button", { name: /cancel/i }).click();
    cy.get("@close").should("have.been.calledOnce");
    cy.get("@submit").should("not.have.been.called");
  });
});
