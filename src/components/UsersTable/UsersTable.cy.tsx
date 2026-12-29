import { UsersTable } from "./UsersTable";
import { FIRST_USER, SECOND_USER } from "../../../cypress/fixtures/users";
import {
  mockApi,
  mockUsers,
  setupApiMocks,
} from "../../../cypress/support/api";

const admin = { ...FIRST_USER, isAdmin: true };
const worker = { ...SECOND_USER, isAdmin: false, commissionPercentage: 25 };
const button = (name: string) => cy.findByRole("button", { name });

describe("UsersTable and role actions", () => {
  beforeEach(() => {
    setupApiMocks();
    mockUsers();
    cy.viewport(375, 812);
    cy.mountWithProviders(
      <UsersTable
        users={[admin, worker]}
        onUserEditClick={cy.stub().as("edit")}
        onUserDeleteClick={cy.stub().as("delete")}
      />
    );
    cy.wait("@getUsers");
  });

  it("keeps mobile color, commission and row actions associated with the right user", () => {
    cy.findByText("Commission: 25%").should("exist");
    cy.findByText("Commission: 0%").should("exist");
    cy.get('[style*="background-color: rgb(56, 142, 60)"]').should("exist");
    cy.findAllByRole("button", { name: "edit" }).last().click();
    cy.get("@edit").should("have.been.calledWithExactly", worker.id);
    cy.findAllByRole("button", { name: "delete" }).first().click();
    cy.get("@delete").should("have.been.calledWithExactly", admin.id);
  });

  it("promotes only the worker and reloads the user list on success", () => {
    mockApi({
      method: "POST",
      pathname: "/addUserToGroup",
      alias: "promote",
      body: {},
    });
    button("Make Admin").click();
    cy.wait("@promote").its("request.body").should("deep.equal", {
      username: worker.id,
      groupname: "Admin",
    });
    cy.wait("@getUsers");
    button("Make Admin").should("be.enabled");
  });

  it("blocks removal of the last administrator without a mutation", () => {
    button("Remove Admin").click();
    cy.wait("@getUsers");
    cy.findByText(/last one/i).should("be.visible");
    button("Remove Admin").should("be.enabled");
  });

  it("preserves user identity and commission when switching to the desktop grid", () => {
    cy.viewport(1600, 950);
    cy.findByRole("grid").within(() => {
      cy.findByRole("row", { name: /Jane Smith/ }).should(
        "contain.text",
        "25%"
      );
      cy.findByRole("row", { name: /John Smith/ }).should(
        "contain.text",
        admin.email
      );
    });
  });
});
