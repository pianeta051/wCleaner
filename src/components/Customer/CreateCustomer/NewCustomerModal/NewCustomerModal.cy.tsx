import { useState } from "react";

import { NewCustomerModal } from "./NewCustomerModal";
import { customerToFormValues } from "../../../../helpers/customer";
import type { Customer } from "../../../../types/types";
import type { CustomerFormValues } from "../../CustomerForm/CustomerForm";

import { createTestCustomer } from "../../../../../cypress/fixtures";

import {
  getDialog,
  assertDialogOpen,
  assertDialogClosed,
  clickDialogButton,
  cancelDialog,
  submitDialog,
  assertCalledOnce,
  assertNotCalled,
  assertCalledWithExactly,
  assertAlert,
} from "../../../../../cypress/support/ui";

// Constants

const DIALOG_NAME = "New Customer";

const INITIAL_ROUTE = "/customers";

// Customer fixtures

const customer = createTestCustomer({
  id: "customer-1",
  name: "Ada Green",
  slug: "ada-green",
  address: "1 Green Street",
  postcode: "E1 6AN",
  email: "ada@example.test",
});

const formValues = customerToFormValues(customer);

// Types

type MountComponentOptions = {
  open?: boolean;
  loading?: boolean;
  error?: string;
  addCustomer?: (values: CustomerFormValues) => Promise<Customer>;
};

// Component mounting

const mountComponent = ({
  open = true,
  loading = false,
  error,
  addCustomer,
}: MountComponentOptions = {}) => {
  const addCustomerStub = cy.stub().as("addCustomer");

  if (addCustomer) {
    addCustomerStub.callsFake(addCustomer);
  } else {
    addCustomerStub.resolves(customer);
  }

  const onSubmit = cy.spy().as("submitHandler");
  const onClose = cy.spy().as("closeHandler");

  cy.mountWithProviders(
    <NewCustomerModal
      open={open}
      loading={loading}
      error={error}
      addCustomer={addCustomerStub}
      onSubmit={onSubmit}
      onClose={onClose}
    />,
    {
      initialEntries: [INITIAL_ROUTE],
    }
  );
};

// Element selectors

const findDialog = () => getDialog(DIALOG_NAME);

const findNameField = () => cy.findByLabelText(/^full name\b/i);

const findBillingAddressField = () => cy.findByLabelText(/^billing address\b/i);

const findPostcodeField = () =>
  cy.findByLabelText(/^postcode\b/i, {
    selector: 'input[name="postcode"][required]',
  });

const findEmailField = () => cy.findByLabelText(/^email\b/i);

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

// Interaction helpers

const fillCustomerForm = (values: CustomerFormValues = formValues) => {
  findDialog().within(() => {
    findNameField().clear().type(values.name);

    findBillingAddressField().clear().type(values.address);

    findPostcodeField().clear().type(values.postcode);

    findEmailField().clear();

    if (values.email) {
      findEmailField().type(values.email);
    }
  });
};

const submitForm = () => submitDialog(DIALOG_NAME);

// Custom assertions

const expectSubmittedCustomer = (expectedCustomer: Customer = customer) => {
  assertCalledOnce("@submitHandler");

  assertCalledWithExactly("@submitHandler", expectedCustomer);
};

const expectCustomerFormValues = (
  expectedValues: CustomerFormValues = formValues
) => {
  findNameField().should("have.value", expectedValues.name);

  findBillingAddressField().should("have.value", expectedValues.address);
};

const expectAddCustomerValues = (
  expectedValues: CustomerFormValues = formValues
) => {
  assertCalledOnce("@addCustomer");

  cy.get("@addCustomer").should((value) => {
    const stub = value as unknown as sinon.SinonStub;

    expect(stub.firstCall.args[0]).to.deep.include({
      name: expectedValues.name,
      address: expectedValues.address,
      postcode: expectedValues.postcode,
      email: expectedValues.email,
    });
  });
};

// Component tests

describe("NewCustomerModal", () => {
  beforeEach(() => {
    cy.viewport(1280, 900);
  });

  // RENDERING

  describe("Rendering", () => {
    it("displays the modal when open is true", () => {
      mountComponent();

      assertDialogOpen(DIALOG_NAME);

      findDialog().within(() => {
        cy.findByText("New Customer").should("be.visible");

        cy.findByText("Create a new customer").should("be.visible");

        findSaveButton().should("be.visible");

        findCancelButton().should("be.visible");
      });
    });

    it("does not display the modal when open is false", () => {
      mountComponent({
        open: false,
      });

      assertDialogClosed(DIALOG_NAME);

      findSaveButton().should("not.exist");
    });

    it("displays the required customer form fields", () => {
      mountComponent();

      findDialog().within(() => {
        findNameField().should("be.visible").and("be.enabled");

        findBillingAddressField().should("be.visible").and("be.enabled");

        findPostcodeField().should("be.visible").and("be.enabled");

        findEmailField().should("be.visible").and("be.enabled");
      });
    });
  });

  // CLOSING THE MODAL

  describe("Closing the modal", () => {
    it("calls onClose when clicking the Cancel button", () => {
      mountComponent();

      cancelDialog(DIALOG_NAME);

      assertCalledOnce("@closeHandler");

      assertNotCalled("@addCustomer");

      assertNotCalled("@submitHandler");
    });

    it("calls onClose when clicking the close icon", () => {
      mountComponent();

      clickDialogButton(/^close$/, DIALOG_NAME);

      assertCalledOnce("@closeHandler");
    });

    it("calls onClose when pressing Escape", () => {
      mountComponent();

      findDialog().within(() => {
        findNameField().click().should("be.focused").type("{esc}");
      });

      assertCalledOnce("@closeHandler");
    });

    it("calls onClose when clicking outside the modal", () => {
      mountComponent();

      assertDialogOpen(DIALOG_NAME);

      cy.get("body").click(5, 5);

      assertCalledOnce("@closeHandler");
    });
  });

  // FORM SUBMISSION

  describe("Form submission", () => {
    it("does not submit the form when required fields are empty", () => {
      mountComponent();

      submitForm();

      assertNotCalled("@addCustomer");

      assertNotCalled("@submitHandler");

      assertDialogOpen(DIALOG_NAME);
    });

    it("passes the entered customer details to addCustomer", () => {
      mountComponent();

      fillCustomerForm();

      submitForm();

      expectAddCustomerValues();
    });

    it("calls onSubmit with the customer returned by addCustomer", () => {
      mountComponent();

      fillCustomerForm();

      submitForm();

      expectSubmittedCustomer();
    });

    it("does not call onSubmit before addCustomer resolves", () => {
      let resolveCustomer!: (value: Customer) => void;

      const pendingCustomer = new Promise<Customer>((resolve) => {
        resolveCustomer = resolve;
      });

      mountComponent({
        addCustomer: () => pendingCustomer,
      });

      fillCustomerForm();

      submitForm();

      assertCalledOnce("@addCustomer");

      assertNotCalled("@submitHandler");

      cy.then(() => {
        resolveCustomer(customer);
      });

      expectSubmittedCustomer();
    });
  });

  // LOADING STATE

  describe("Loading state", () => {
    it("enables the Save button when loading is false", () => {
      mountComponent();

      findDialog().within(() => {
        findSaveButton().should("be.enabled");
      });
    });

    it("disables the Save button while creating a customer", () => {
      mountComponent({
        loading: true,
      });

      findDialog().within(() => {
        findSaveButton().should("be.disabled");

        cy.findByRole("progressbar").should("be.visible");
      });

      assertNotCalled("@addCustomer");
    });
  });

  // ERROR HANDLING

  describe("Error handling", () => {
    it("does not display an error alert by default", () => {
      mountComponent();

      findDialog().within(() => {
        cy.findByRole("alert").should("not.exist");
      });
    });

    it("displays an internal error message", () => {
      mountComponent({
        error: "Internal error",
      });

      findDialog().within(() => {
        assertAlert("Internal error");
      });
    });

    it("displays an error when the customer email already exists", () => {
      const error =
        "There is an existing customer with this email. Please try with other email.";

      mountComponent({
        error,
      });

      findDialog().within(() => {
        assertAlert(error);
      });
    });

    it("does not call onSubmit when addCustomer rejects", () => {
      let rejectCustomer!: (reason: unknown) => void;

      const pendingCustomer = new Promise<Customer>((_resolve, reject) => {
        rejectCustomer = reject;
      });

      mountComponent({
        addCustomer: () => pendingCustomer,
      });

      fillCustomerForm();

      submitForm();

      assertCalledOnce("@addCustomer");

      cy.then(async () => {
        rejectCustomer(new Error("Internal error"));

        await pendingCustomer.catch(() => undefined);
      });

      assertNotCalled("@submitHandler");

      assertNotCalled("@closeHandler");

      assertDialogOpen(DIALOG_NAME);
    });

    it("displays an error after a failed submission and allows retrying", () => {
      const addCustomerStub = cy.stub().as("addCustomer");

      addCustomerStub.onFirstCall().rejects(new Error("Internal error"));

      addCustomerStub.onSecondCall().resolves(customer);

      const onSubmit = cy.spy().as("submitHandler");

      const onClose = cy.spy().as("closeHandler");

      const TestHarness = () => {
        const [error, setError] = useState<string | undefined>();

        const [loading, setLoading] = useState(false);

        const addCustomer = async (
          values: CustomerFormValues
        ): Promise<Customer> => {
          setLoading(true);
          setError(undefined);

          try {
            return await addCustomerStub(values);
          } catch (error) {
            setError("Internal error");
            throw error;
          } finally {
            setLoading(false);
          }
        };

        return (
          <NewCustomerModal
            open={true}
            loading={loading}
            error={error}
            addCustomer={addCustomer}
            onSubmit={onSubmit}
            onClose={onClose}
          />
        );
      };

      cy.mountWithProviders(<TestHarness />, {
        initialEntries: [INITIAL_ROUTE],
      });

      fillCustomerForm();

      submitForm();

      findDialog().within(() => {
        assertAlert("Internal error");

        expectCustomerFormValues();

        findSaveButton().should("be.enabled");
      });

      assertNotCalled("@submitHandler");

      submitForm();

      cy.get("@addCustomer").should("have.been.calledTwice");

      expectSubmittedCustomer();

      findDialog().within(() => {
        cy.findByRole("alert").should("not.exist");
      });
    });
  });
});
