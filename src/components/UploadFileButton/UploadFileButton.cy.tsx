import { UploadFileButton } from "./UploadFileButton";

describe("UploadFileButton", () => {
  it("keeps two upload destinations isolated and ignores an empty selection", () => {
    cy.mountWithProviders(
      <>
        <UploadFileButton onChange={cy.stub().as("general")} />
        <UploadFileButton label="Receipt" onChange={cy.stub().as("receipt")} />
      </>
    );
    cy.findByLabelText("Upload files").trigger("change", { force: true });
    cy.findByLabelText("Receipt").selectFile(
      {
        contents: Cypress.Buffer.from("invoice"),
        fileName: "receipt.txt",
      },
      { force: true }
    );
    cy.get("@receipt")
      .should("have.been.calledOnce")
      .its("firstCall.args.0")
      .should("include", { name: "receipt.txt", size: 7 });
    cy.get("@general").should("not.have.been.called");
  });
});
