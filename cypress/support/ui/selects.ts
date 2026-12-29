export const getSelect = (name: string | RegExp) =>
  cy.findByRole("combobox", { name });

export const openSelect = (name: string | RegExp) => getSelect(name).click();

export const selectOption = (name: string | RegExp, option: string) => {
  openSelect(name);

  return cy
    .findByRole("option", {
      name: option,
      exact: true,
    })
    .click();
};

export const assertSelectValue = (name: string | RegExp, value: string) =>
  getSelect(name).should("contain.text", value);

export const assertSelectOptions = (
  name: string | RegExp,
  options: string[]
) => {
  openSelect(name);

  options.forEach((option) => {
    cy.findByRole("option", {
      name: option,
      exact: true,
    }).should("be.visible");
  });

  cy.findByRole("listbox").type("{esc}");
};
