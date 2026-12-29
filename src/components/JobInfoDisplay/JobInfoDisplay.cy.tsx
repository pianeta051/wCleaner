import { JobInfoDisplay } from "./JobInfoDisplay";
import { FIRST_JOB } from "../../../cypress/fixtures/jobs";
import { FIRST_INVOICE } from "../../../cypress/fixtures/invoices";
import { createTestCustomer } from "../../../cypress/fixtures/customers";
import {
  mockAddresses,
  mockApi,
  setupApiMocks,
} from "../../../cypress/support/api";

const job = { ...FIRST_JOB, customer: createTestCustomer() };
const pathname =
  "/customers/" + job.customerId + "/jobs/" + job.id + "/invoice";
const button = (name: string) => cy.findByRole("button", { name });
const mountJob = (isAdmin = true) =>
  cy.mountWithProviders(
    <JobInfoDisplay job={job} onEdit={cy.stub().as("changed")} />,
    { isAdmin }
  );

describe("Job details and invoice lifecycle", () => {
  beforeEach(() => {
    setupApiMocks();
    mockApi({ alias: "invoice", pathname, body: { invoice: FIRST_INVOICE } });
  });

  it("keeps status controls available to workers without invoice or edit actions", () => {
    mountJob(false);
    cy.wait("@invoice");
    button("Mark as completed").should("exist");
    button("Edit Job").should("not.exist");
    button("Delete invoice").should("not.exist");
    button("Generate Invoice").should("not.exist");
    cy.findByRole("link", { name: /download invoice/i }).should("not.exist");
  });

  it("targets the right invoice and changes actions only after confirmed deletion", () => {
    mountJob();
    cy.wait("@invoice");
    cy.findByRole("link", { name: /download invoice/i }).should(
      "have.attr",
      "href",
      "/admin/customers/" + job.customer.slug + "/jobs/" + job.id + "/invoice"
    );
    cy.findByText(FIRST_INVOICE.invoiceNumber).should("exist");
    button("Delete invoice").click();
    button("Cancel").click();
    cy.findByRole("dialog").should("not.exist");
    cy.get("@changed").should("not.have.been.called");
    mockApi({ method: "DELETE", alias: "remove", pathname, body: {} });
    mockApi({
      alias: "missing",
      pathname,
      statusCode: 404,
      body: { error: "INVOICE_NOT_FOUND" },
    });
    button("Delete invoice").click();
    button("Delete").click();
    cy.wait("@remove");
    cy.wait("@missing");
    button("Generate Invoice").should("exist");
    button("Delete invoice").should("not.exist");
    cy.findByText(FIRST_INVOICE.invoiceNumber).should("not.exist");
    cy.get("@changed").should("have.been.calledOnce");
  });

  it("retains invoice data while requesting a valid first number and refreshes after creation", () => {
    mockAddresses();
    mockApi({
      alias: "missing",
      pathname,
      statusCode: 404,
      body: { error: "INVOICE_NOT_FOUND" },
    });
    mockApi({
      method: "POST",
      pathname,
      alias: "needsNumber",
      statusCode: 400,
      body: { error: "FIRST_INVOICE_NUMBER_REQUIRED" },
    });
    mountJob();
    cy.wait("@missing");
    button("Generate Invoice").click();
    cy.wait("@getAddresses");
    button("Save Invoice").click();
    cy.findByText("Description is required").should("exist");
    cy.findByLabelText("Description").type("  First cleaning  ");
    button("Save Invoice").click();
    cy.wait("@needsNumber")
      .its("request.body")
      .should("deep.equal", {
        date: new Date(2025, 5, 15).getTime(),
        description: "First cleaning",
        addressId: job.addressId,
      });
    const number = () =>
      cy.findByRole("spinbutton", { name: "First invoice number" });
    number().type("0");
    button("Generate invoice").click();
    cy.findByText("Enter a valid invoice number greater than zero.").should(
      "exist"
    );
    cy.get("@changed").should("not.have.been.called");
    mockApi({
      alias: "created",
      method: "POST",
      pathname,
      body: { invoice: FIRST_INVOICE },
    });
    mockApi({ alias: "refresh", pathname, body: { invoice: FIRST_INVOICE } });
    number().clear().type("1");
    button("Generate invoice").click();
    cy.wait("@created")
      .its("request.body")
      .should("deep.equal", {
        date: new Date(2025, 5, 15).getTime(),
        description: "First cleaning",
        addressId: job.addressId,
        firstInvoiceNumber: 1,
      });
    cy.wait("@refresh");
    cy.findByRole("dialog").should("not.exist");
    button("Delete invoice").should("exist");
    cy.get("@changed").should("have.been.calledOnce");
  });
});
