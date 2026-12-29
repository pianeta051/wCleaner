import { UserDetails } from "./UserDetails";
import { SECOND_USER } from "../../../cypress/fixtures/users";
import { mockApi, setupApiMocks } from "../../../cypress/support/api";

describe("User details and group membership", () => {
  it("ignores invalid groups and allows cancelling a demotion without a request", () => {
    setupApiMocks();
    mockApi({
      alias: "membership",
      pathname: "/listGroupsForUser",
      query: { username: SECOND_USER.id },
      body: { Groups: [{ GroupName: "Admin" }, { name: "Unknown" }] },
    });
    cy.mountWithProviders(
      <UserDetails user={{ ...SECOND_USER, isAdmin: true }} />
    );
    cy.wait("@membership");
    cy.findByText(SECOND_USER.email).should("exist");
    cy.findByText("Unknown").should("not.exist");
    cy.findByRole("button", { name: "Remove Admin access" }).click();
    cy.findByRole("dialog").findByText("Disagree").click();
    cy.findByRole("dialog").should("not.exist");
    cy.findByText("Admin").should("exist");
    cy.findByRole("button", { name: "Make Admin" }).should("not.exist");
  });
});
