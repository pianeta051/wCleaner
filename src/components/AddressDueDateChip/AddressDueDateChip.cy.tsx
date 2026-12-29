import { AddressDueDateChip } from "./AddressDueDateChip";

describe("Cleaning deadlines", () => {
  it("uses calendar days through leap day and changes urgency after seven days", () => {
    cy.clock(new Date(2024, 1, 29, 23, 59).getTime(), ["Date"]);
    cy.mountWithProviders(
      <>
        <AddressDueDateChip />
        <AddressDueDateChip dueDate="2024-02-27" />
        <AddressDueDateChip dueDate="2024-02-28" />
        <AddressDueDateChip dueDate="2024-02-29" />
        <AddressDueDateChip dueDate="2024-03-01" />
        <AddressDueDateChip dueDate="2024-03-07" />
        <AddressDueDateChip dueDate="2024-03-08" />
      </>
    );
    cy.get(".MuiChip-root").should("have.length", 6);
    ["Overdue by 2 days", "Overdue by 1 day"].forEach((text) => {
      cy.findByText(text).parent().should("have.class", "MuiChip-colorError");
    });
    ["Due today", "Due tomorrow", "Due in 7 days"].forEach((text) => {
      cy.findByText(text).parent().should("have.class", "MuiChip-colorWarning");
    });
    cy.findByText("Due in 8 days")
      .parent()
      .should("have.class", "MuiChip-outlined");
  });
});
