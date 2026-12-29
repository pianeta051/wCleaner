import { InvoicesList } from "../../pages/admin/invoices/InvoicesList/InvoicesList";
import { FIRST_INVOICE } from "../../../cypress/fixtures/invoices";
import { createTestCustomer } from "../../../cypress/fixtures/customers";
import {
  mockAddresses,
  mockApi,
  setupApiMocks,
} from "../../../cypress/support/api";
import { selectOption, assertSelectValue } from "../../../cypress/support/ui";

const invoice = { ...FIRST_INVOICE, customer: createTestCustomer() };
const pathname =
  "/customers/" + invoice.customerId + "/jobs/" + invoice.jobId + "/invoice";
const mockList = (alias: string, row = invoice) =>
  mockApi({ alias, pathname: "/invoices", body: { invoices: [row] } });

describe("Invoices table, filters and actions", () => {
  beforeEach(() => {
    setupApiMocks();
    mockList("list");
  });

  it("keeps the payment filter while changing mobile sorting and resets only the filters", () => {
    cy.viewport(375, 812);
    cy.mountWithProviders(<InvoicesList />);
    cy.wait("@list");
    selectOption(/^paid/i, "Unpaid");
    cy.wait("@list").its("request.query").should("include", { paid: "false" });
    selectOption(/^sort by/i, "Oldest");
    cy.wait("@list").its("request.query").should("include", {
      paid: "false",
      sortBy: "invoiceDate",
      sortDirection: "asc",
    });
    cy.findByRole("button", { name: /clear filters/i }).click();
    cy.wait("@list").its("request.query").should("not.have.property", "paid");
    assertSelectValue(/^paid/i, "All");
    assertSelectValue(/^sort by/i, "Oldest");
  });

  it("updates payment on the selected job and reflects the reloaded server state", () => {
    cy.viewport(1280, 900);
    cy.mountWithProviders(<InvoicesList />);
    cy.wait("@list");
    const paid = { ...invoice, paid: true };
    mockApi({
      method: "PUT",
      alias: "toggle",
      pathname: pathname + "/paid",
      body: { invoice: paid },
    });
    mockList("refresh", paid);
    cy.findByRole("button", { name: "Unpaid" }).click();
    cy.wait("@toggle").its("request.body").should("deep.equal", { paid: true });
    cy.wait("@refresh");
    cy.findByRole("table")
      .findByRole("button", { name: "Paid" })
      .should("exist");
    cy.findByRole("link", { name: /see job/i }).should(
      "have.attr",
      "href",
      "/admin/customers/" + invoice.customer.slug + "/jobs/" + invoice.jobId
    );
  });

  it("discards a draft and preserves the original address and date on the next edit", () => {
    cy.viewport(1280, 900);
    mockAddresses();
    cy.mountWithProviders(<InvoicesList />);
    cy.wait("@list");
    const edit = () =>
      cy.findByRole("button", { name: "Edit invoice" }).click();
    const description = () => cy.findByRole("textbox", { name: "Description" });
    edit();
    description().clear().type("Discarded");
    cy.findByRole("button", { name: "Cancel" }).click();
    cy.findByRole("dialog").should("not.exist");
    edit();
    description()
      .should("have.value", invoice.description)
      .clear()
      .type("Updated service");
    const updated = { ...invoice, description: "Updated service" };
    mockApi({
      method: "PUT",
      alias: "update",
      pathname: pathname + "/",
      body: { invoice: updated },
    });
    mockList("refresh", updated);
    cy.findByRole("button", { name: "Save Invoice" }).click();
    cy.wait("@update").its("request.body").should("include", {
      description: updated.description,
      date: invoice.date,
      addressId: invoice.addressId,
    });
    cy.wait("@refresh");
    cy.findByRole("table").should("contain.text", updated.description);
  });
});
