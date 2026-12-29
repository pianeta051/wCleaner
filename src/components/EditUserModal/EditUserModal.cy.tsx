import { EditUserModal } from "./EditUserModal";
import { SECOND_USER } from "../../../cypress/fixtures/users";
import { mockApi, setupApiMocks } from "../../../cypress/support/api";

describe("EditUserModal", () => {
  it("rejects an excessive commission then saves the corrected percentage to the selected user", () => {
    setupApiMocks();
    mockApi({
      alias: "save",
      method: "PUT",
      pathname: "/user/" + SECOND_USER.id,
      body: {},
    });
    cy.mountWithProviders(
      <EditUserModal
        open
        onClose={cy.stub().as("close")}
        user={{ ...SECOND_USER, isAdmin: false, commissionPercentage: 25 }}
      />
    );
    const commission = () => cy.findByLabelText(/commission/i);
    const save = () => cy.findByRole("button", { name: /save/i }).click();
    commission().should("have.value", "25").clear().type("101");
    save();
    commission().should("have.attr", "aria-invalid", "true");
    cy.get("@close").should("not.have.been.called");
    commission().clear().type("30");
    save();
    cy.wait("@save").its("request.body").should("include", {
      email: SECOND_USER.email,
      name: SECOND_USER.name,
      commissionPercentage: "30",
    });
    cy.get("@close").should("have.been.calledOnce");
  });
});
