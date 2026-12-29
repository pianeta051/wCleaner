import { AdminRoute } from "./AdminRoute";

describe("AdminRoute", () => {
  const mountRoute = (isAdmin: boolean) =>
    cy.mountWithProviders(
      <AdminRoute>
        <div>Admin access</div>
      </AdminRoute>,
      {
        isAdmin,
        auth: {
          user: {
            username: "test",
            userId: "test",
            groups: isAdmin ? ["Admin"] : [],
          },
        },
      }
    );

  it("renders protected content for administrators", () => {
    mountRoute(true);
    cy.findByText("Admin access").should("be.visible");
    cy.findByRole("alert").should("not.exist");
  });

  it("denies access without rendering protected content for workers", () => {
    mountRoute(false);
    cy.findByRole("alert").should("contain.text", "Access denied");
    cy.findByText("Admin access").should("not.exist");
  });
});
