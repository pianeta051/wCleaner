import { getFileUrl, STORAGE_API_URL } from "../../services/files";
import { CustomerFiles } from "./CustomerFiles";
import type { Customer } from "../../types/types";

import {
  CUSTOMER_ID,
  createTestCustomer,
  FILE_TIMESTAMP as TIMESTAMP,
  IMAGE_KEY,
  SECOND_IMAGE_KEY,
  PDF_KEY,
  DOC_KEY,
  IMAGE_URL,
  DOCUMENT_URL,
  UPLOAD_DATE,
  createUploadDirectory,
  createFileKey,
} from "../../../cypress/fixtures";

import {
  setupApiMocks,
  mockApi,
  mockSignedUrls,
  mockUploadFile,
  mockDeleteFile,
  mockReplaceFiles as mockReplaceFilesApi,
} from "../../../cypress/support/api";

import {
  assertRequestBody,
  assertResponseStatus,
  assertNoRequests,
  assertAlert,
} from "../../../cypress/support/ui";

import { TEST_STORAGE_API_URL as STORAGE_URL } from "../../../cypress/support/constants";

// Constants

const UPLOAD_DIRECTORY = createUploadDirectory(CUSTOMER_ID);

// Types

type MountOptions = {
  fileUrls?: string[];
  jobId?: string;
};

// Customer fixture

const createCustomer = (fileUrls?: string[]): Customer =>
  createTestCustomer({
    cleaningAddresses: [],
    fileUrls,
  });

// HTTP mocks

const mockUpload = (statusCode = 200, delay = 0) =>
  mockUploadFile({
    statusCode,
    delay,
    body: {},
  });

const mockDelete = (statusCode = 204, delay = 0) =>
  mockDeleteFile({
    statusCode,
    delay,
  });

const mockReplaceFiles = (statusCode = 200, delay = 0) =>
  mockReplaceFilesApi(CUSTOMER_ID, {
    statusCode,
    delay,
  });

// Component mounting

const mountComponent = ({ fileUrls, jobId }: MountOptions = {}) => {
  cy.mountWithProviders(
    <CustomerFiles customer={createCustomer(fileUrls)} jobId={jobId} />
  );
};

// Element selectors

const findUploadButton = () =>
  cy.findByRole("button", {
    name: "Upload",
    exact: true,
  });

const findFileInput = () => cy.findByLabelText("Select files");

const findFileCard = (name: string) =>
  cy.findByRole("group", {
    name,
    exact: true,
  });

const findDeleteButton = (name: string) =>
  cy.findByRole("button", {
    name: `Delete ${name}`,
    exact: true,
  });

const findOpenLink = (name: string) =>
  cy.findByRole("link", {
    name: `Open ${name}`,
    exact: true,
  });

const findLoadingFiles = () =>
  cy.findByRole("status", {
    name: "Loading files",
  });

// Test helpers

const selectFiles = (names: string[] = ["new-photo.png"]) => {
  findFileInput().selectFile(
    names.map((fileName) => ({
      contents: Cypress.Buffer.from("test file contents"),
      fileName,
      mimeType: fileName.endsWith(".png") ? "image/png" : "application/pdf",
      lastModified: TIMESTAMP,
    }))
  );
};

const expectReplacedFiles = (expectedKeys: string[]) =>
  assertRequestBody("@replaceFiles", {
    fileUrls: expectedKeys,
  });

// Component tests

describe("CustomerFiles Component", () => {
  beforeEach(() => {
    cy.viewport(1280, 900);

    cy.clock(TIMESTAMP, ["Date"]);

    setupApiMocks();

    mockSignedUrls();
    mockUpload();
    mockDelete();
    mockReplaceFiles();
  });

  // Temporary storage diagnostics

  describe("Storage diagnostics", () => {
    it("intercepts storage HTTP requests", () => {
      mockApi({
        method: "GET",
        pathname: "/diagnostic",
        statusCode: 200,
        body: {
          success: true,
        },
        alias: "storageDiagnostic",
      });

      cy.window().then(async (win) => {
        const response = await win.fetch(`${STORAGE_URL}/diagnostic`);

        expect(response.status).to.equal(200);

        const data = await response.json();

        expect(data).to.deep.equal({
          success: true,
        });
      });

      cy.wait("@storageDiagnostic");
    });

    it("requests a signed URL through the storage adapter", () => {
      expect(STORAGE_API_URL).to.equal(STORAGE_URL);

      mockSignedUrls({
        alias: "storageServiceDiagnostic",
      });

      cy.then(async () => {
        const url = await getFileUrl(IMAGE_KEY);

        expect(url).to.equal(IMAGE_URL);
      });

      cy.wait("@storageServiceDiagnostic").then(({ request }) => {
        expect(request.query.key).to.equal(IMAGE_KEY);
      });
    });
  });

  // Rendering

  describe("Rendering", () => {
    it("renders the upload section", () => {
      mountComponent();

      cy.findByRole("heading", {
        name: "Upload Files",
      }).should("be.visible");

      findFileInput().should("exist");

      findUploadButton().should("be.visible");
    });

    it("disables uploading when no files are selected", () => {
      mountComponent();

      findUploadButton().should("be.disabled");
    });

    it("shows an empty state when fileUrls is undefined", () => {
      mountComponent();

      cy.findByText("No files uploaded").should("be.visible");
    });

    it("shows an empty state when fileUrls is empty", () => {
      mountComponent({
        fileUrls: [],
      });

      cy.findByText("No files uploaded").should("be.visible");

      cy.get('[aria-label="File"]').should("not.exist");
    });

    it("renders multiple file cards", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY, DOC_KEY],
      });

      findFileCard("photo.png").should("be.visible");

      findFileCard("document.pdf").should("be.visible");

      findFileCard("report.doc").should("be.visible");
    });
  });

  // File previews

  describe("File previews", () => {
    it("renders an image preview for PNG files", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY],
      });

      cy.findByRole("img", {
        name: "photo.png",
      })
        .should("be.visible")
        .and("have.attr", "src", IMAGE_URL);
    });

    it("renders an image preview for JPG files", () => {
      mountComponent({
        fileUrls: [SECOND_IMAGE_KEY],
      });

      cy.findByRole("img", {
        name: "office.jpg",
      }).should("be.visible");
    });

    it("recognises uppercase image extensions", () => {
      const key = createFileKey("PHOTO.PNG");

      mountComponent({
        fileUrls: [key],
      });

      cy.findByRole("img", {
        name: "PHOTO.PNG",
      }).should("be.visible");
    });

    it("renders a file icon for PDF documents", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findFileCard("document.pdf").within(() => {
        cy.get('[aria-label="File"]').should("be.visible");

        cy.get("img").should("not.exist");
      });
    });

    it("renders image and document previews together", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY],
      });

      cy.findByRole("img", {
        name: "photo.png",
      }).should("be.visible");

      findFileCard("document.pdf").within(() => {
        cy.get('[aria-label="File"]').should("be.visible");
      });
    });
  });

  // File metadata

  describe("File metadata", () => {
    it("displays the original file name", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findFileCard("document.pdf").within(() => {
        cy.findByText("document.pdf", {
          exact: true,
        }).should("be.visible");
      });
    });

    it("displays the upload date", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      cy.findByText(`Uploaded: ${UPLOAD_DATE}`).should("be.visible");
    });

    it("preserves file names containing multiple hyphens", () => {
      const fileName = "front-window-before-cleaning.jpg";

      const key = createFileKey(fileName);

      mountComponent({
        fileUrls: [key],
      });

      findFileCard(fileName).should("be.visible");

      cy.findByText(fileName, {
        exact: true,
      }).should("be.visible");
    });

    it("supports files without a timestamp", () => {
      mountComponent({
        fileUrls: [`${UPLOAD_DIRECTORY}/document.pdf`],
      });

      findFileCard("document.pdf").should("be.visible");

      cy.contains("Uploaded:").should("not.exist");
    });

    it("handles invalid timestamps without crashing", () => {
      const fileName = "999999999999999999999-document.pdf";

      mountComponent({
        fileUrls: [`${UPLOAD_DIRECTORY}/${fileName}`],
      });

      findFileCard(fileName).should("be.visible");

      cy.contains("Uploaded:").should("not.exist");
    });
  });

  // Signed URLs

  describe("Signed URLs", () => {
    it("requests a signed URL using the original file key", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY],
      });

      cy.wait("@getFileUrl").then(({ request }) => {
        expect(request.query.key).to.equal(IMAGE_KEY);
      });
    });

    it("uses the signed URL when opening a file", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findOpenLink("document.pdf").should("have.attr", "href", DOCUMENT_URL);
    });

    it("opens files in a new tab safely", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findOpenLink("document.pdf")
        .should("have.attr", "target", "_blank")
        .and("have.attr", "rel", "noopener noreferrer");
    });

    it("does not request signed URLs for an empty list", () => {
      mountComponent({
        fileUrls: [],
      });

      cy.findByText("No files uploaded").should("be.visible");

      assertNoRequests("@getFileUrl");
    });

    it("keeps valid files when one signed URL fails", () => {
      mockSignedUrls({
        failedKeys: [PDF_KEY],
      });

      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY, SECOND_IMAGE_KEY],
      });

      cy.findByRole("img", {
        name: "photo.png",
      }).should("be.visible");

      cy.findByRole("img", {
        name: "office.jpg",
      }).should("be.visible");

      findFileCard("document.pdf").within(() => {
        cy.findByText("File unavailable").should("be.visible");

        cy.findByRole("link").should("not.exist");
      });
    });
  });

  // File upload

  describe("File upload", () => {
    it("enables uploading after selecting a file", () => {
      mountComponent();

      selectFiles();

      findUploadButton().should("be.enabled");
    });

    it("uploads a selected file", () => {
      mountComponent();

      selectFiles();

      findUploadButton().click();

      assertResponseStatus("@uploadFile", 200);

      expectReplacedFiles([createFileKey("new-photo.png")]);
    });

    it("preserves existing files when uploading a new file", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY],
      });

      selectFiles();

      findUploadButton().click();

      cy.wait("@uploadFile");

      expectReplacedFiles([IMAGE_KEY, PDF_KEY, createFileKey("new-photo.png")]);
    });

    it("uploads multiple files", () => {
      mountComponent();

      selectFiles(["new-photo.png", "new-document.pdf"]);

      findUploadButton().click();

      cy.wait("@uploadFile");
      cy.wait("@uploadFile");

      expectReplacedFiles([
        createFileKey("new-photo.png"),
        createFileKey("new-document.pdf"),
      ]);
    });

    it("clears the file selection after a successful upload", () => {
      mountComponent();

      selectFiles();

      findUploadButton().click();

      cy.wait("@uploadFile");
      cy.wait("@replaceFiles");

      findFileInput().should(($input) => {
        const input = $input[0] as HTMLInputElement;

        expect(input.files?.length).to.equal(0);
      });

      findUploadButton().should("be.disabled");
    });

    it("supports uploading files when a jobId is provided", () => {
      mountComponent({
        jobId: "job-123",
        fileUrls: [PDF_KEY],
      });

      selectFiles();

      findUploadButton().click();

      cy.wait("@uploadFile");

      expectReplacedFiles([PDF_KEY, createFileKey("new-photo.png")]);
    });
  });

  // File deletion

  describe("File deletion", () => {
    it("renders an accessible delete button for each file", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY],
      });

      findDeleteButton("photo.png").should("be.visible").and("be.enabled");

      findDeleteButton("document.pdf").should("be.visible").and("be.enabled");
    });

    it("deletes the selected file using its original key", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY],
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile").then(({ request }) => {
        expect(request.query.key).to.equal(PDF_KEY);
      });

      expectReplacedFiles([IMAGE_KEY]);
    });

    it("preserves all other files after deletion", () => {
      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY, SECOND_IMAGE_KEY],
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile");

      expectReplacedFiles([IMAGE_KEY, SECOND_IMAGE_KEY]);

      findFileCard("document.pdf").should("not.exist");

      findFileCard("photo.png").should("be.visible");

      findFileCard("office.jpg").should("be.visible");
    });

    it("shows the empty state after deleting the last file", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile");

      expectReplacedFiles([]);

      cy.findByText("No files uploaded").should("be.visible");
    });

    it("deletes an unavailable file using the correct key", () => {
      mockSignedUrls({
        failedKeys: [PDF_KEY],
      });

      mountComponent({
        fileUrls: [IMAGE_KEY, PDF_KEY, SECOND_IMAGE_KEY],
      });

      findFileCard("document.pdf").within(() => {
        cy.findByText("File unavailable").should("be.visible");
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile").then(({ request }) => {
        expect(request.query.key).to.equal(PDF_KEY);
      });

      expectReplacedFiles([IMAGE_KEY, SECOND_IMAGE_KEY]);
    });

    it("keeps the delete button outside the file link", () => {
      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findOpenLink("document.pdf").within(() => {
        cy.findByRole("button").should("not.exist");
      });

      findDeleteButton("document.pdf").should("be.visible");
    });
  });

  // Loading states

  describe("Loading states", () => {
    it("shows a loading state while requesting signed URLs", () => {
      mockSignedUrls({
        delay: 1500,
      });

      mountComponent({
        fileUrls: [IMAGE_KEY],
      });

      findLoadingFiles()
        .should("be.visible")
        .and("have.attr", "aria-busy", "true");

      cy.wait("@getFileUrl");

      findLoadingFiles().should("not.exist");

      findFileCard("photo.png").should("be.visible");
    });

    it("disables file selection while uploading", () => {
      mockUpload(200, 1500);

      mountComponent();

      selectFiles();

      findUploadButton().click();

      findUploadButton().should("be.disabled");

      findFileInput().should("be.disabled");

      cy.wait("@uploadFile");
      cy.wait("@replaceFiles");

      findFileInput().should("be.enabled");
    });

    it("shows a loading state while deleting a file", () => {
      mockDelete(204, 1500);

      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findDeleteButton("document.pdf").click();

      findLoadingFiles().should("be.visible");

      findUploadButton().should("be.disabled");

      findFileInput().should("be.disabled");

      cy.wait("@deleteFile");
      cy.wait("@replaceFiles");

      findLoadingFiles().should("not.exist");
    });
  });

  // Error handling

  describe("Error handling", () => {
    it("does not update the customer when uploading to storage fails", () => {
      mockUpload(500);

      mountComponent();

      selectFiles();

      findUploadButton().click();

      assertResponseStatus("@uploadFile", 500);

      findUploadButton().should("be.enabled");

      assertNoRequests("@replaceFiles");

      findFileInput().should(($input) => {
        const input = $input[0] as HTMLInputElement;

        expect(input.files?.length).to.equal(1);
      });
    });

    it("shows an error when associating uploaded files fails", () => {
      mockReplaceFiles(500);

      mountComponent();

      selectFiles();

      findUploadButton().click();

      cy.wait("@uploadFile");
      cy.wait("@replaceFiles");

      assertAlert("File upload failed");

      findUploadButton().should("be.enabled");
    });

    it("shows an error when deleting a storage file fails", () => {
      mockDelete(500);

      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile");

      assertAlert("File deletion failed");

      assertNoRequests("@replaceFiles");

      findFileCard("document.pdf").should("be.visible");
    });

    it("shows a deletion error when updating the customer fails", () => {
      mockReplaceFiles(500);

      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile");
      cy.wait("@replaceFiles");

      assertAlert("File deletion failed");

      findFileCard("document.pdf").should("be.visible");
    });

    it("allows dismissing an error notification", () => {
      mockDelete(500);

      mountComponent({
        fileUrls: [PDF_KEY],
      });

      findDeleteButton("document.pdf").click();

      cy.wait("@deleteFile");

      cy.findByRole("alert").within(() => {
        cy.findByRole("button", {
          name: "Close",
        }).click();
      });

      cy.findByRole("alert").should("not.exist");
    });
  });
});
