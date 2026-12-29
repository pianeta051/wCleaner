import { ProfilePassword } from "./ProfilePassword";

describe("ProfilePassword", () => {
  const mountPassword = () =>
    cy.mountWithProviders(
      <ProfilePassword onChange={cy.spy().as("changeHandler")} />
    );

  it("calls onChange when clicking on save button", () => {
    mountPassword();
    cy.findByLabelText("Current password").type("password");
    cy.findByLabelText("New password").type("newPassword1?");
    cy.get("button[type=submit]").as("submitBtn").click();
    cy.get("@changeHandler").should("have.been.calledWith", {
      oldPassword: "password",
      newPassword: "newPassword1?",
    });
  });

  it("calls onChange when pressing enter", () => {
    mountPassword();
    cy.findByLabelText("Current password").type("password");
    cy.findByLabelText("New password").type("newPassword1?{enter}");

    cy.get("@changeHandler").should("have.been.called");
  });
});
