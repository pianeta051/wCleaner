export const getAutocomplete = (name: string | RegExp) =>
  cy.findByRole("combobox", { name });

export const selectAutocompleteOption = (
  name: string | RegExp,
  option: string,
  search?: string
) => {
  getAutocomplete(name).click();

  if (search !== undefined) {
    getAutocomplete(name).clear();

    if (search !== "") {
      getAutocomplete(name).type(search);
    }
  }

  return cy
    .findByRole("option", {
      name: option,
      exact: true,
    })
    .click();
};

export const clearAutocomplete = (name: string | RegExp) =>
  getAutocomplete(name).clear().blur();

export const assertAutocompleteValue = (name: string | RegExp, value: string) =>
  getAutocomplete(name).should("have.value", value);
