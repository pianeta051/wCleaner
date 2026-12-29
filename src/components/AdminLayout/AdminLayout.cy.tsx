import { Route, Routes, useLocation } from "react-router-dom";
import { AdminLayout } from "./AdminLayout";
import { AdminLayoutFullWidth } from "./AdminLayoutFullWidth";
import { setupApiMocks, mockApi } from "../../../cypress/support/api";

const CurrentPage = () => <p>{useLocation().pathname}</p>;

describe("Admin layouts and top bar", () => {
  beforeEach(() => {
    setupApiMocks();
    mockApi({
      pathname: "/jobs/overdue",
      alias: "overdue",
      body: { jobs: [], total: 0 },
    });
  });

  [AdminLayout, AdminLayoutFullWidth].forEach((Layout) => {
    const mountLayout = (isAdmin: boolean) =>
      cy.mountWithProviders(
        <Routes>
          <Route element={<Layout />}>
            <Route path="*" element={<CurrentPage />} />
          </Route>
        </Routes>,
        { isAdmin, initialEntries: ["/admin/profile"] }
      );

    it(Layout.name + " opens Billing in the admin outlet", () => {
      cy.viewport(1440, 900);
      mountLayout(true);
      cy.findByText("/admin/profile").should("exist");
      cy.findByRole("button", { name: "Billing" }).click();
      cy.findByText("/admin/billing").should("exist");
      cy.findByText("/admin/profile").should("not.exist");
    });

    it(
      Layout.name +
        " limits the mobile worker menu and closes it after navigation",
      () => {
        cy.viewport(375, 812);
        mountLayout(false);
        cy.findByRole("button", { name: "open main menu" }).click();
        cy.findByRole("button", { name: "close menu" }).should("be.visible");
        ["Billing", "Users", "Invoices", "Customers"].forEach((text) => {
          cy.findByText(text).should("not.exist");
        });
        cy.findAllByText("Jobs").filter(":visible").click();
        cy.findByText("/admin/jobs").should("exist");
        cy.findByRole("button", { name: "close menu" }).should("not.exist");
      }
    );
  });
});
