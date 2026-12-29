import dayjs from "dayjs";

import { CustomerJobModal } from "./CustomerJobModal";
import type { JobFormValues } from "../JobForm/JobForm";

import {
  CUSTOMER_ID,
  FIRST_JOB_ID,
  FIRST_USER_ID,
  FIRST_JOB_TYPE_ID,
  FIRST_ADDRESS_ID,
  FIRST_JOB,
  createTestCustomer,
} from "../../../cypress/fixtures";

import {
  setupApiMocks,
  mockAddresses,
  mockJobTypes,
  mockUsers,
  mockCreateJob as mockCreateJobApi,
  mockEditJob as mockEditJobApi,
  type MockJobOptions,
} from "../../../cypress/support/api";

import {
  getDialog,
  assertDialogOpen,
  assertDialogClosed,
  getNumberInput,
  setNumberInput,
  assertNumberInputValue,
  getSelect,
  assertSelectValue,
  getAutocomplete,
  assertAutocompleteValue,
  assertDateInputValue,
  assertCalledOnce,
  assertNotCalled,
  assertNoRequests,
  assertRequestBodyIncludes,
  assertAlert,
} from "../../../cypress/support/ui";

// Constants

const CREATE_JOB_PATH = `/customers/${CUSTOMER_ID}/job`;

const EDIT_JOB_PATH = `/customers/${CUSTOMER_ID}/jobs/${FIRST_JOB_ID}`;

const CUSTOMER = createTestCustomer();

const BASE_DATE = dayjs("2025-06-15");

// Form fixtures

const DEFAULT_INITIAL_VALUES: JobFormValues = {
  date: BASE_DATE,
  startTime: BASE_DATE.hour(9).minute(0),
  endTime: BASE_DATE.hour(11).minute(0),
  price: 100,
  assignedTo: FIRST_USER_ID,
  jobTypeId: FIRST_JOB_TYPE_ID,
  addressId: FIRST_ADDRESS_ID,
  status: "pending",
  paymentMethod: "none",
};

// HTTP mock helpers

const mockCreateJob = (options: MockJobOptions = {}) =>
  mockCreateJobApi(CUSTOMER_ID, {
    job: FIRST_JOB,
    ...options,
  });

const mockEditJob = (options: MockJobOptions = {}) =>
  mockEditJobApi(CUSTOMER_ID, FIRST_JOB_ID, {
    job: FIRST_JOB,
    ...options,
  });

// Mount helpers

type ModalProps = React.ComponentProps<typeof CustomerJobModal>;

type MountOptions = Partial<ModalProps> & {
  isAdmin?: boolean;
};

const mountComponent = (options: MountOptions = {}) => {
  const { isAdmin = true, ...props } = options;

  const onClose = cy.stub().as("onClose");

  cy.mountWithProviders(
    <CustomerJobModal
      open={true}
      customer={CUSTOMER}
      onClose={onClose}
      {...props}
    />,
    {
      isAdmin,
    }
  );
};

const waitForForm = (isAdmin = true) => {
  cy.wait("@getAddresses");
  cy.wait("@getJobTypes");

  if (isAdmin) {
    cy.wait("@getUsers");
  }

  findAddressSelector().should("be.visible");
  findJobTypeSelector().should("be.enabled");

  if (isAdmin) {
    findUserSelector().should("be.enabled");
  }
};

const mountCreateForm = () => {
  mountComponent({
    initialValues: DEFAULT_INITIAL_VALUES,
  });

  waitForForm();
};

const mountEditForm = () => {
  mountComponent({
    jobId: FIRST_JOB_ID,
    initialValues: DEFAULT_INITIAL_VALUES,
  });

  waitForForm();
};

// Selectors

const findNewJobHeading = () =>
  cy.findByRole("heading", {
    name: "New Job",
    exact: true,
  });

const findEditJobHeading = () =>
  cy.findByRole("heading", {
    name: "Edit Job",
    exact: true,
  });

const findSaveButton = () =>
  cy.findByRole("button", {
    name: "Save",
    exact: true,
  });

const findCancelButton = () =>
  cy.findByRole("button", {
    name: "Cancel",
    exact: true,
  });

const findPriceInput = () => getNumberInput(/^price$/i);

const findAddressSelector = () => getSelect("Select Address");

const findJobTypeSelector = () => getAutocomplete("Job Type");

const findUserSelector = () => getAutocomplete("Assign to");

// Interaction helpers

const changePrice = (price: number) => setNumberInput(/^price$/i, price);

const pressEscape = () => findPriceInput().focus().type("{esc}");

// Tests

describe("CustomerJobModal Component", () => {
  beforeEach(() => {
    cy.viewport(1280, 1000);

    setupApiMocks();

    mockAddresses();
    mockJobTypes();
    mockUsers();

    mockCreateJob();
    mockEditJob();
  });

  // Rendering

  describe("Rendering", () => {
    it("renders the New Job heading when creating", () => {
      mountCreateForm();

      findNewJobHeading().should("be.visible");
    });

    it("renders the Edit Job heading when editing", () => {
      mountEditForm();

      findEditJobHeading().should("be.visible");
    });

    it("renders an accessible dialog", () => {
      mountCreateForm();

      assertDialogOpen("New Job");

      getDialog().should("have.attr", "aria-modal", "true");
    });

    it("does not render the dialog when closed", () => {
      mountComponent({
        open: false,
      });

      assertDialogClosed();

      findNewJobHeading().should("not.exist");
    });

    it("renders the Save and Cancel buttons", () => {
      mountCreateForm();

      findSaveButton().should("be.visible").and("be.enabled");

      findCancelButton().should("be.visible").and("be.enabled");
    });
  });

  // Initial values

  describe("Initial values", () => {
    it("displays the initial price", () => {
      mountCreateForm();

      assertNumberInputValue(/^price$/i, 100);
    });

    it("displays the initial date and times", () => {
      mountCreateForm();

      assertDateInputValue("date", "15/06/2025");

      assertDateInputValue("startTime", "09:00");

      assertDateInputValue("endTime", "11:00");
    });

    it("displays the selected customer address", () => {
      mountCreateForm();

      assertSelectValue("Select Address", "Home");
    });

    it("displays the selected job type", () => {
      mountCreateForm();

      assertAutocompleteValue("Job Type", "Window Cleaning");
    });

    it("displays the selected assigned user", () => {
      mountCreateForm();

      assertAutocompleteValue("Assign to", "John Smith");
    });
  });

  // Job creation

  describe("Job creation", () => {
    it("creates a job using the correct endpoint", () => {
      mountCreateForm();

      findSaveButton().click();

      cy.wait("@createJob").then(({ request }) => {
        expect(request.method).to.equal("POST");

        expect(new URL(request.url).pathname).to.equal(CREATE_JOB_PATH);
      });
    });

    it("sends the correct job payload", () => {
      mountCreateForm();

      findSaveButton().click();

      assertRequestBodyIncludes("@createJob", {
        date: "2025-06-15",
        startTime: "09:00",
        endTime: "11:00",
        price: 100,
        assignedTo: FIRST_USER_ID,
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
        status: "pending",
        paymentMethod: "none",
      });
    });

    it("creates a job with a modified price", () => {
      mountCreateForm();

      changePrice(250);

      findSaveButton().click();

      assertRequestBodyIncludes("@createJob", {
        price: 250,
      });
    });

    it("allows creating a job with a zero price", () => {
      mountCreateForm();

      changePrice(0);

      findSaveButton().click();

      assertRequestBodyIncludes("@createJob", {
        price: 0,
      });
    });

    it("calls onClose after successfully creating a job", () => {
      mountCreateForm();

      findSaveButton().click();

      cy.wait("@createJob");

      assertCalledOnce("@onClose");
    });
  });

  // Job editing

  describe("Job editing", () => {
    it("edits a job using the correct endpoint", () => {
      mountEditForm();

      findSaveButton().click();

      cy.wait("@editJob").then(({ request }) => {
        expect(request.method).to.equal("PUT");

        expect(new URL(request.url).pathname).to.equal(EDIT_JOB_PATH);
      });
    });

    it("sends the correct edit payload", () => {
      mountEditForm();

      findSaveButton().click();

      assertRequestBodyIncludes("@editJob", {
        date: "2025-06-15",
        startTime: "09:00",
        endTime: "11:00",
        price: 100,
        assignedTo: FIRST_USER_ID,
        assigned_to: FIRST_USER_ID,
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
        status: "pending",
        paymentMethod: "none",
        invoiceDescription: "",
      });
    });

    it("sends the modified price when editing", () => {
      mountEditForm();

      changePrice(175);

      findSaveButton().click();

      assertRequestBodyIncludes("@editJob", {
        price: 175,
      });
    });

    it("calls onClose after successfully editing a job", () => {
      mountEditForm();

      findSaveButton().click();

      cy.wait("@editJob");

      assertCalledOnce("@onClose");
    });
  });

  // Modal behaviour

  describe("Modal behaviour", () => {
    it("calls onClose when Cancel is clicked", () => {
      mountCreateForm();

      findCancelButton().click();

      assertCalledOnce("@onClose");

      assertNoRequests("@createJob");
    });

    it("calls onClose when Escape is pressed", () => {
      mountCreateForm();

      pressEscape();

      assertCalledOnce("@onClose");
    });

    it("calls onClose when the backdrop is clicked", () => {
      mountCreateForm();

      cy.get(".MuiModal-root > .MuiBackdrop-root")
        .should("exist")
        .click(10, 10, { force: true });

      assertCalledOnce("@onClose");
    });

    it("does not close when clicking inside the dialog", () => {
      mountCreateForm();

      findNewJobHeading().click();

      assertNotCalled("@onClose");

      assertDialogOpen();
    });
  });

  // Loading states

  describe("Loading states", () => {
    it("disables Save while creating a job", () => {
      mockCreateJob({
        delay: 1500,
      });

      mountCreateForm();

      findSaveButton().click();

      findSaveButton().should("be.disabled");

      getDialog().should("have.attr", "aria-busy", "true");

      cy.wait("@createJob");

      findSaveButton().should("be.enabled");
    });

    it("disables Save while editing a job", () => {
      mockEditJob({
        delay: 1500,
      });

      mountEditForm();

      findSaveButton().click();

      findSaveButton().should("be.disabled");

      cy.wait("@editJob");

      findSaveButton().should("be.enabled");
    });

    it("disables Cancel while saving a job", () => {
      mockCreateJob({
        delay: 1500,
      });

      mountCreateForm();

      findSaveButton().click();

      findCancelButton().should("be.disabled");

      assertNotCalled("@onClose");

      cy.wait("@createJob");

      findCancelButton().should("be.enabled");
    });

    it("does not close on Escape while saving", () => {
      mockCreateJob({
        delay: 1500,
      });

      mountCreateForm();

      findSaveButton().click();

      findSaveButton().should("be.disabled");

      pressEscape();

      assertNotCalled("@onClose");

      cy.wait("@createJob");

      assertCalledOnce("@onClose");
    });
  });

  // Error handling

  describe("Error handling", () => {
    it("shows an error when job creation fails", () => {
      mockCreateJob({
        statusCode: 500,
      });

      mountCreateForm();

      findSaveButton().click();

      cy.wait("@createJob");

      assertAlert("Internal error");

      assertNotCalled("@onClose");

      assertDialogOpen();

      findSaveButton().should("be.enabled");
    });

    it("shows an error when job editing fails", () => {
      mockEditJob({
        statusCode: 500,
      });

      mountEditForm();

      findSaveButton().click();

      cy.wait("@editJob");

      assertAlert("Internal error");

      assertNotCalled("@onClose");

      assertDialogOpen();

      findSaveButton().should("be.enabled");
    });

    it("shows an error when the customer does not exist", () => {
      mockCreateJob({
        statusCode: 404,
      });

      mountCreateForm();

      findSaveButton().click();

      cy.wait("@createJob");

      assertAlert("This customer does not exist");

      assertNotCalled("@onClose");
    });

    it("shows an unauthorized error when editing", () => {
      mockEditJob({
        statusCode: 401,
      });

      mountEditForm();

      findSaveButton().click();

      cy.wait("@editJob");

      assertAlert("Access denied. You are not authorized on this page");

      assertNotCalled("@onClose");
    });

    it("preserves form values and allows retrying after an error", () => {
      mockCreateJob({
        statusCode: 500,
      });

      mountCreateForm();

      changePrice(275);

      findSaveButton().click();

      cy.wait("@createJob");

      assertAlert("Internal error");

      assertNotCalled("@onClose");

      assertNumberInputValue(/^price$/i, 275);

      assertSelectValue("Select Address", "Home");

      assertAutocompleteValue("Job Type", "Window Cleaning");

      assertAutocompleteValue("Assign to", "John Smith");

      findSaveButton().should("be.enabled");

      // Replace the failed response with a successful one.
      mockCreateJob();

      findSaveButton().click();

      assertRequestBodyIncludes("@createJob", {
        price: 275,
      });

      assertCalledOnce("@onClose");

      cy.findByRole("alert").should("not.exist");
    });
  });
});
