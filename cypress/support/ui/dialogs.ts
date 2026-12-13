export const getDialog = (name?: string | RegExp) =>
  name === undefined
    ? cy.findByRole("dialog")
    : cy.findByRole("dialog", { name });

export const assertDialogOpen = (name?: string | RegExp) =>
  getDialog(name).should("be.visible");

export const assertDialogClosed = (name?: string | RegExp) =>
  getDialog(name).should("not.exist");

export const clickDialogButton = (
  buttonName: string | RegExp,
  dialogName?: string | RegExp
) =>
  getDialog(dialogName).within(() => {
    cy.findByRole("button", {
      name: buttonName,
    }).click();
  });

export const cancelDialog = (dialogName?: string | RegExp) =>
  clickDialogButton(/^cancel$/i, dialogName);

export const submitDialog = (dialogName?: string | RegExp) =>
  clickDialogButton(/^save$/i, dialogName);

export const confirmDialog = (dialogName?: string | RegExp) =>
  clickDialogButton(/^agree$/i, dialogName);

export const closeDialogWithEscape = (dialogName?: string | RegExp) =>
  getDialog(dialogName).type("{esc}");

export const clickModalBackdrop = () =>
  cy
    .get(".MuiModal-root > .MuiBackdrop-root")
    .filter(":visible")
    .should("have.length", 1)
    .click(10, 10, { force: true });
