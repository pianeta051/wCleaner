export const getTextInput = (name: string | RegExp) =>
  cy.findByRole("textbox", { name });

export const getNumberInput = (name: string | RegExp) =>
  cy.findByRole("spinbutton", { name });

export const setTextInput = (name: string | RegExp, value: string) => {
  getTextInput(name).clear();

  if (value !== "") {
    getTextInput(name).type(value);
  }
};

export const setNumberInput = (
  name: string | RegExp,
  value: number | string
) => {
  getNumberInput(name).clear();

  if (value !== "") {
    getNumberInput(name).type(String(value));
  }
};

export const clearTextInput = (name: string | RegExp) =>
  getTextInput(name).clear();

export const clearNumberInput = (name: string | RegExp) =>
  getNumberInput(name).clear();

export const assertTextInputValue = (name: string | RegExp, value: string) =>
  getTextInput(name).should("have.value", value);

export const assertNumberInputValue = (
  name: string | RegExp,
  value: number | string
) => getNumberInput(name).should("have.value", String(value));
