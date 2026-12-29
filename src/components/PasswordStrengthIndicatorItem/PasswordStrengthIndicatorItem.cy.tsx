import { PasswordStrengthIndicatorItem } from "./PasswordStrengthIndicatorItem ";

describe("PasswordStrengthIndicatorItem", () => {
  it("keeps each validation result attached to its own rule", () => {
    cy.mountWithProviders(
      <ul>
        <PasswordStrengthIndicatorItem text="Digit" />
        <PasswordStrengthIndicatorItem text="Length" isValid />
        <PasswordStrengthIndicatorItem text="Uppercase" isValid={false} />
      </ul>
    );
    ["Digit", "Uppercase"].forEach((rule) => {
      cy.findByText(rule)
        .closest("li")
        .find('[data-testid="CancelIcon"]')
        .should("exist");
    });
    cy.findByText("Length")
      .closest("li")
      .find('[data-testid="CheckIcon"]')
      .should("exist");
  });
});
