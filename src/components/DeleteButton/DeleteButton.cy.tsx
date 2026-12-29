import { DeleteButton } from "./DeleteButton";

describe("DeleteButton", () => {
  const button = () => cy.findByRole("button", { name: "Delete" });

  beforeEach(() => {
    cy.mountWithProviders(
      <>
        <button type="button">Previous control</button>
        <DeleteButton onDelete={cy.stub().as("remove")} />
      </>
    );
  });

  it("does not delete on focus or blur", () => {
    button().focus().should("have.focus");
    cy.get("@remove").should("not.have.been.called");
    button().blur().should("not.have.focus");
    cy.get("@remove").should("not.have.been.called");
  });

  it("calls onDelete exactly once per click", () => {
    button().click();
    cy.get("@remove").should("have.been.calledOnce");
    button().click();
    cy.get("@remove").should("have.been.calledTwice");
  });

  it("deletes once when Space is pressed after tabbing to Delete", () => {
    cy.findByRole("button", { name: "Previous control" }).click();
    cy.press(Cypress.Keyboard.Keys.TAB);
    button().should("have.focus");
    cy.get("@remove").should("not.have.been.called");
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.get("@remove").should("have.been.calledOnce");
  });
});
