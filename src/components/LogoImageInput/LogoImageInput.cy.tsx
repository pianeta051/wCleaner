import { LogoImageInput } from "./LogoImageInput";
import {
  setupApiMocks,
  mockSignedUrls,
  mockUploadFile,
} from "../../../cypress/support/api";

describe("LogoImageInput", () => {
  beforeEach(() => setupApiMocks());

  it("allows a retry with the same file and returns a sanitized key only on success", () => {
    cy.clock(1700000000000, ["Date"]);
    mockUploadFile({ statusCode: 500, alias: "failed" });
    cy.mountWithProviders(
      <LogoImageInput name="logo" onChange={cy.stub().as("change")} />
    );
    const upload = () =>
      cy.get('input[type="file"]').selectFile(
        {
          contents: Cypress.Buffer.from("logo"),
          fileName: "My logo #1.png",
        },
        { force: true }
      );
    upload();
    cy.wait("@failed");
    cy.findByRole("alert").should("contain.text", "Could not upload");
    cy.get("@change").should("not.have.been.called");
    mockUploadFile();
    upload();
    cy.wait("@uploadFile");
    cy.get("@change")
      .should("have.been.calledOnce")
      .and("have.been.calledWithExactly", {
        target: {
          name: "logo",
          value: "uploads/settings/invoice/logo-1700000000000-My-logo--1.png",
        },
      });
    cy.findByRole("alert").should("not.exist");
    cy.get('input[type="file"]').should("have.value", "");
  });

  it("reports a failed preview without emitting a replacement", () => {
    mockSignedUrls({ failedKeys: ["broken.png"] });
    cy.mountWithProviders(
      <LogoImageInput value="broken.png" onChange={cy.stub().as("change")} />
    );
    cy.findByRole("alert").should(
      "contain.text",
      "Could not load image preview"
    );
    cy.findByRole("img").should("not.exist");
    cy.get("@change").should("not.have.been.called");
  });
});
