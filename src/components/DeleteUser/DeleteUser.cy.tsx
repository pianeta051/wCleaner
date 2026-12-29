import { DeleteUser } from "./DeleteUser";
import { SECOND_USER_ID } from "../../../cypress/fixtures/users";
import { setupApiMocks, mockApi } from "../../../cypress/support/api";

describe("DeleteUser", () => {
  beforeEach(() => {
    setupApiMocks();
    cy.mountWithProviders(
      <DeleteUser
        openDialog
        id={SECOND_USER_ID}
        onClose={cy.stub().as("close")}
      />
    );
  });

  it("cancels without contacting the API", () => {
    cy.findByRole("button", { name: "Disagree" }).click();
    cy.get("@close").should("have.been.calledOnce");
  });

  it("keeps the dialog open on error and closes after a successful retry", () => {
    const remove = (alias: string, statusCode: number) =>
      mockApi({
        method: "POST",
        pathname: "/removeUser",
        alias,
        statusCode,
        body: {},
      });
    remove("failure", 500);
    cy.findByRole("button", { name: "Agree" }).click();
    cy.wait("@failure");
    cy.get("@close").should("not.have.been.called");
    remove("success", 200);
    cy.findByRole("button", { name: "Agree" }).click();
    cy.wait("@success")
      .its("request.body")
      .should("include", { username: SECOND_USER_ID });
    cy.get("@close").should("have.been.calledOnce");
  });
});
