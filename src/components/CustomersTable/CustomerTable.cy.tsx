import { Route, Routes } from "react-router-dom";
import { createTestCustomer } from "../../../cypress/fixtures/customers";
import { CustomersTable } from "./CustomersTable";

describe("CustomersTable", () => {
  it("opens the selected customer details without duplicating slashes", () => {
    const customer = createTestCustomer({ slug: "/ada-green" });
    cy.viewport(1280, 900);
    cy.mountWithProviders(
      <Routes>
        <Route path="/" element={<CustomersTable customers={[customer]} />} />
        <Route
          path="/admin/customers/ada-green"
          element={<p>Customer details</p>}
        />
      </Routes>
    );
    cy.findByRole("link", { name: customer.name }).should(
      "have.attr",
      "href",
      "/admin/customers/ada-green"
    );
    cy.findByRole("link", { name: customer.name }).click();
    cy.findByText("Customer details").should("exist");
  });

  it("displays the empty state when no customers match", () => {
    cy.mountWithProviders(<CustomersTable customers={[]} />);
    cy.findByRole("alert").should("have.text", "No customers found");
    cy.findByRole("table").should("not.exist");
  });
});
