import { JobCustomer } from "./JobCustomer";
import { FIRST_JOB } from "../../../cypress/fixtures/jobs";
import { createTestCustomer } from "../../../cypress/fixtures/customers";
import { setupApiMocks } from "../../../cypress/support/api";

describe("JobCustomer", () => {
  beforeEach(() => setupApiMocks());

  [true, false].forEach((isAdmin) => {
    it(
      "applies contact visibility for " + (isAdmin ? "admins" : "workers"),
      () => {
        const customer = createTestCustomer({
          email: "private@example.com",
          mainTelephone: "0123456789",
          secondTelephone: "0987654321",
          notes: [],
          fileUrls: [],
        });
        cy.mountWithProviders(
          <JobCustomer job={{ ...FIRST_JOB, customer }} />,
          { isAdmin }
        );
        cy.findByText(customer.name).should("exist");
        cy.findByText("No notes yet.").should("exist");
        ["private@example.com", "0123456789", "0987654321"].forEach(
          (contact) => {
            cy.findByText(contact).should(isAdmin ? "exist" : "not.exist");
          }
        );
      }
    );
  });

  it("renders no customer panels when the association is missing", () => {
    cy.mountWithProviders(
      <JobCustomer job={{ ...FIRST_JOB, customer: undefined }} />
    );
    cy.findByText("Customer Details").should("not.exist");
    cy.findByText("Notes").should("not.exist");
  });
});
