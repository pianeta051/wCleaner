import { Button, Typography } from "@mui/material";
import { useLocation } from "react-router-dom";

import { useAuth } from "../../src/context/AuthContext";

import { setupApiMocks, mockApi } from "./api/intercept";

const TestComponent = () => {
  const { isInGroup, authStatus } = useAuth();

  const { pathname, search } = useLocation();

  return (
    <>
      <Typography>{isInGroup("Admin") ? "Admin" : "Worker"}</Typography>

      <Typography>{authStatus}</Typography>

      <Typography>{pathname}</Typography>

      <Typography>{search}</Typography>

      <Button>Test button</Button>
    </>
  );
};

describe("Component testing infrastructure", () => {
  it("mounts a component with the shared providers", () => {
    cy.mountWithProviders(<TestComponent />);

    cy.findByRole("button", {
      name: "Test button",
    }).should("be.visible");
  });

  it("provides admin permissions by default", () => {
    cy.mountWithProviders(<TestComponent />);

    cy.findByText("Admin").should("be.visible");

    cy.findByText("authenticated").should("be.visible");
  });

  it("supports non-admin users", () => {
    cy.mountWithProviders(<TestComponent />, {
      isAdmin: false,
    });

    cy.findByText("Worker").should("be.visible");
  });

  it("supports custom authentication state", () => {
    cy.mountWithProviders(<TestComponent />, {
      isAdmin: false,
      auth: {
        authStatus: "unauthenticated",
      },
    });

    cy.findByText("unauthenticated").should("be.visible");
  });

  it("supports custom initial routes", () => {
    cy.mountWithProviders(<TestComponent />, {
      initialEntries: ["/admin/customers?jobId=job-001"],
    });

    cy.findByText("/admin/customers").should("be.visible");

    cy.findByText("?jobId=job-001").should("be.visible");
  });

  it("supports shared API mocks", () => {
    setupApiMocks();

    mockApi({
      pathname: "/test",
      body: {
        success: true,
      },
      alias: "getTest",
    });

    cy.mountWithProviders(<TestComponent />);

    cy.window().then((window) => {
      return window
        .fetch("https://wcleaner.test/test")
        .then((response) => response.json())
        .then((body) => {
          expect(body).to.deep.equal({
            success: true,
          });
        });
    });

    cy.wait("@getTest").its("response.statusCode").should("equal", 200);
  });
});
