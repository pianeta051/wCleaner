import type { ComponentProps } from "react";

import { CustomerForm, CustomerFormValues } from "./CustomerForm";

import {
  getTextInput,
  setTextInput,
  assertTextInputValue,
  assertNumberInputValue,
  assertCalledOnce,
  assertNotCalled,
} from "../../../../cypress/support/ui";

// Form fixtures

const customer: CustomerFormValues = {
  name: "Ada Green",
  address: "1 Green Street",
  postcode: "E1 6AN",
  email: "ada@example.test",
  mainTelephone: "07700900123",
  secondTelephone: "07700900456",
  fileUrls: [],
  cleaningAddresses: [],
};

const homeAddress = {
  name: "Home",
  address: customer.address,
  postcode: customer.postcode,
};

const officeAddress = {
  name: "Office",
  address: "8 River Road",
  postcode: "SW1A 1AA",
};

const emptyCustomer: CustomerFormValues = {
  name: "",
  address: "",
  postcode: "",
  email: "",
  mainTelephone: "",
  secondTelephone: "",
  fileUrls: [],
  cleaningAddresses: [],
};

// Types

type MountComponentOptions = Omit<
  ComponentProps<typeof CustomerForm>,
  "onSubmit" | "onCancel"
> & {
  withCancel?: boolean;
};

// Component mounting

const mountComponent = ({
  withCancel = true,
  ...props
}: MountComponentOptions = {}) => {
  const onSubmit = cy.spy().as("submitHandler");
  const onCancel = cy.spy().as("cancelHandler");

  cy.mountWithProviders(
    <CustomerForm
      {...props}
      onSubmit={onSubmit}
      onCancel={withCancel ? onCancel : undefined}
    />
  );
};

// Element selectors

const findNameField = () => cy.findByLabelText(/^full name\b/i);

const findBillingAddressField = () => cy.findByLabelText(/^billing address\b/i);

const findPostcodeField = () =>
  cy.findByLabelText(/^postcode\b/i, {
    selector: 'input[name="postcode"][required]',
  });

const findEmailField = () => cy.findByLabelText(/^email\b/i);

const findMainTelephoneField = () => cy.findByLabelText(/^main telephone\b/i);

const findSecondTelephoneField = () =>
  cy.findByLabelText(/^second telephone\b/i);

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

const findCopyAddressCheckbox = () =>
  cy.findByRole("checkbox", {
    name: "Use billing address as cleaning address",
  });

const findAddAddressButton = () =>
  cy.findByRole("button", {
    name: /add address/i,
  });

const findAddressAccordions = () => cy.get(".MuiAccordion-root");

// Interaction helpers

const fillCustomerForm = (values: CustomerFormValues = customer) => {
  findNameField().clear().type(values.name);

  findBillingAddressField().clear().type(values.address);

  findPostcodeField().clear().type(values.postcode);

  findEmailField().clear();

  if (values.email) {
    findEmailField().type(values.email);
  }

  findMainTelephoneField().clear();

  if (values.mainTelephone) {
    findMainTelephoneField().type(values.mainTelephone);
  }

  findSecondTelephoneField().clear();

  if (values.secondTelephone) {
    findSecondTelephoneField().type(values.secondTelephone);
  }
};

const expandAddress = (index: number) => {
  findAddressAccordions().eq(index).find(".MuiAccordionSummary-root").click();

  findAddressAccordions()
    .eq(index)
    .find(".MuiAccordionSummary-root")
    .should("have.attr", "aria-expanded", "true");
};

const withinAddress = (index: number, callback: () => void) =>
  findAddressAccordions().eq(index).within(callback);

// Custom assertions

const expectSubmittedValues = (expectedValues: CustomerFormValues) => {
  assertCalledOnce("@submitHandler");

  cy.get("@submitHandler").should((value) => {
    const spy = value as unknown as sinon.SinonSpy;

    expect(spy.firstCall.args[0]).to.deep.equal(expectedValues);
  });
};

const expectCustomerFormValues = (values: CustomerFormValues) => {
  findNameField().should("have.value", values.name);

  findBillingAddressField().should("have.value", values.address);

  findPostcodeField().should("have.value", values.postcode);

  findEmailField().should("have.value", values.email ?? "");

  findMainTelephoneField().should("have.value", values.mainTelephone ?? "");

  findSecondTelephoneField().should("have.value", values.secondTelephone ?? "");
};

// Component tests

describe("CustomerForm", () => {
  beforeEach(() => {
    cy.viewport(1280, 900);
  });

  // RENDERING

  describe("Rendering", () => {
    it("displays an empty form by default", () => {
      mountComponent();

      expectCustomerFormValues(emptyCustomer);
    });

    it("displays the provided initial customer values", () => {
      mountComponent({
        initialValues: customer,
        enableCopyAddress: false,
      });

      expectCustomerFormValues(customer);
    });

    it("displays an empty form when initialValues contains empty values", () => {
      mountComponent({
        initialValues: emptyCustomer,
      });

      expectCustomerFormValues(emptyCustomer);
    });

    it("marks only the required customer fields as required", () => {
      mountComponent();

      findNameField().should("have.attr", "required");

      findBillingAddressField().should("have.attr", "required");

      findPostcodeField().should("have.attr", "required");

      findEmailField().should("not.have.attr", "required");

      findMainTelephoneField().should("not.have.attr", "required");

      findSecondTelephoneField().should("not.have.attr", "required");
    });

    it("does not display an alert on initial render", () => {
      mountComponent();

      cy.findByRole("alert").should("not.exist");
    });

    it("uses the provided form identifier", () => {
      mountComponent({
        formId: "custom-customer-form",
      });

      cy.get("form#custom-customer-form").should("exist");

      cy.get("form#customer-form").should("not.exist");
    });
  });

  // FORM SUBMISSION

  describe("Form submission", () => {
    it("submits all customer details when Save is clicked", () => {
      mountComponent({
        enableCopyAddress: false,
      });

      fillCustomerForm();

      findSaveButton().click();

      expectSubmittedValues(customer);
    });

    it("submits the form when pressing Enter in a text field", () => {
      mountComponent({
        enableCopyAddress: false,
      });

      fillCustomerForm();

      findSecondTelephoneField().type("{enter}");

      expectSubmittedValues(customer);
    });

    it("submits the form with only the required fields", () => {
      mountComponent({
        enableCopyAddress: false,
      });

      const values: CustomerFormValues = {
        ...customer,
        email: "",
        mainTelephone: "",
        secondTelephone: "",
      };

      fillCustomerForm(values);

      findSaveButton().click();

      expectSubmittedValues(values);
    });

    it("submits updated customer details", () => {
      mountComponent({
        initialValues: customer,
        enableCopyAddress: false,
      });

      findNameField().clear().type("Ada Smith");

      findBillingAddressField().clear().type("12 Market Street");

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        name: "Ada Smith",
        address: "12 Market Street",
      });
    });

    it("preserves existing file URLs when submitting the form", () => {
      const values: CustomerFormValues = {
        ...customer,
        fileUrls: ["https://example.test/customer-document.pdf"],
      };

      mountComponent({
        initialValues: values,
        enableCopyAddress: false,
      });

      findSaveButton().click();

      expectSubmittedValues(values);
    });
  });

  // VALIDATION

  describe("Validation", () => {
    it("does not submit an empty form", () => {
      mountComponent({
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("Name is required").should("be.visible");

      cy.findByText("Address is required").should("be.visible");

      cy.findByText("Postcode is required").should("be.visible");

      assertNotCalled("@submitHandler");
    });

    it("requires the customer name", () => {
      mountComponent({
        initialValues: {
          ...customer,
          name: "",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("Name is required").should("be.visible");

      findNameField().should("have.attr", "aria-invalid", "true");

      assertNotCalled("@submitHandler");
    });

    it("requires the billing address", () => {
      mountComponent({
        initialValues: {
          ...customer,
          address: "",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("Address is required").should("be.visible");

      findBillingAddressField().should("have.attr", "aria-invalid", "true");

      assertNotCalled("@submitHandler");
    });

    it("requires the billing postcode", () => {
      mountComponent({
        initialValues: {
          ...customer,
          postcode: "",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("Postcode is required").should("be.visible");

      assertNotCalled("@submitHandler");
    });

    it("rejects an invalid UK postcode", () => {
      mountComponent({
        initialValues: {
          ...customer,
          postcode: "INVALID",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("It must be a valid UK postcode").should("be.visible");

      assertNotCalled("@submitHandler");
    });

    it("rejects an incomplete UK postcode", () => {
      mountComponent({
        initialValues: {
          ...customer,
          postcode: "ABC",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("It must be a valid UK postcode").should("be.visible");

      assertNotCalled("@submitHandler");
    });

    it("rejects an invalid email address", () => {
      mountComponent({
        initialValues: {
          ...customer,
          email: "invalid-email",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("Invalid email").should("be.visible");

      findEmailField().should("have.attr", "aria-invalid", "true");

      assertNotCalled("@submitHandler");
    });

    it("allows submission after correcting a validation error", () => {
      mountComponent({
        initialValues: {
          ...customer,
          email: "invalid-email",
        },
        enableCopyAddress: false,
      });

      findSaveButton().click();

      cy.findByText("Invalid email").should("be.visible");

      assertNotCalled("@submitHandler");

      findEmailField().clear().type(customer.email).blur();

      cy.findByText("Invalid email").should("not.exist");

      findSaveButton().click();

      expectSubmittedValues(customer);
    });
  });

  // FORM ACTIONS

  describe("Form actions", () => {
    it("calls onCancel when clicking Cancel", () => {
      mountComponent();

      findCancelButton().click();

      assertCalledOnce("@cancelHandler");

      assertNotCalled("@submitHandler");
    });

    it("does not display Cancel when onCancel is not provided", () => {
      mountComponent({
        withCancel: false,
      });

      findCancelButton().should("not.exist");

      findSaveButton().should("be.visible");
    });

    it("displays an enabled Save button by default", () => {
      mountComponent();

      findSaveButton().should("be.visible").and("be.enabled");

      cy.findByRole("progressbar").should("not.exist");
    });

    it("displays an enabled Save button when loading is false", () => {
      mountComponent({
        loading: false,
      });

      findSaveButton().should("be.visible").and("be.enabled");
    });

    it("disables Save and displays a spinner while loading", () => {
      mountComponent({
        loading: true,
        initialValues: customer,
        enableCopyAddress: false,
      });

      findSaveButton().should("be.disabled");

      findSaveButton().within(() => {
        cy.findByRole("progressbar").should("be.visible");
      });

      assertNotCalled("@submitHandler");
    });

    it("hides the form actions when showActions is false", () => {
      mountComponent({
        showActions: false,
      });

      findSaveButton().should("not.exist");

      findCancelButton().should("not.exist");

      findNameField().should("be.visible");
    });
  });

  // COPY BILLING ADDRESS

  describe("Copy billing address", () => {
    it("enables copying the billing address by default", () => {
      mountComponent();

      cy.findByText("Use billing address as cleaning address", {
        exact: true,
      }).should("be.visible");

      findCopyAddressCheckbox()
        .should("exist")
        .and("be.checked")
        .and("be.enabled");

      findAddAddressButton().should("be.disabled");

      findAddressAccordions().should("not.exist");

      assertNotCalled("@submitHandler");
    });

    it("copies the billing address into a Home cleaning address", () => {
      mountComponent();

      fillCustomerForm();

      findAddressAccordions().should("have.length", 1);

      findAddressAccordions()
        .first()
        .should("contain.text", customer.address)
        .and("contain.text", "Home");

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        cleaningAddresses: [homeAddress],
      });
    });

    it("updates the copied address when the billing address changes", () => {
      mountComponent({
        initialValues: customer,
      });

      findBillingAddressField().clear().type("12 Market Street");

      findPostcodeField().clear().type("SW1A 1AA");

      findAddressAccordions().should("have.length", 1);

      findAddressAccordions()
        .first()
        .should("contain.text", "12 Market Street");

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        address: "12 Market Street",
        postcode: "SW1A 1AA",
        cleaningAddresses: [
          {
            name: "Home",
            address: "12 Market Street",
            postcode: "SW1A 1AA",
          },
        ],
      });
    });

    it("allows adding cleaning addresses when copying is unchecked", () => {
      mountComponent({
        initialValues: customer,
      });

      findCopyAddressCheckbox().uncheck();

      findCopyAddressCheckbox().should("not.be.checked");

      findAddAddressButton().should("be.enabled");
    });

    it("hides the copy address checkbox when enableCopyAddress is false", () => {
      mountComponent({
        enableCopyAddress: false,
      });

      findCopyAddressCheckbox().should("not.exist");

      findAddAddressButton().should("be.enabled");
    });
  });

  // CLEANING ADDRESSES

  describe("Cleaning addresses", () => {
    it("displays existing cleaning addresses", () => {
      mountComponent({
        enableCopyAddress: false,
        initialValues: {
          ...customer,
          cleaningAddresses: [homeAddress, officeAddress],
        },
      });

      findAddressAccordions().should("have.length", 2);

      findAddressAccordions()
        .eq(0)
        .should("contain.text", homeAddress.address)
        .and("contain.text", homeAddress.name);

      findAddressAccordions()
        .eq(1)
        .should("contain.text", officeAddress.address)
        .and("contain.text", officeAddress.name);
    });

    it("expands a cleaning address and displays its details", () => {
      mountComponent({
        enableCopyAddress: false,
        initialValues: {
          ...customer,
          cleaningAddresses: [homeAddress],
        },
      });

      expandAddress(0);

      withinAddress(0, () => {
        assertTextInputValue(/^name$/i, homeAddress.name);

        assertTextInputValue(/^address$/i, homeAddress.address);

        assertTextInputValue(/^postcode$/i, homeAddress.postcode);
      });
    });

    it("adds and submits a new cleaning address", () => {
      mountComponent({
        initialValues: customer,
        enableCopyAddress: false,
      });

      findAddAddressButton().click();

      findAddressAccordions().should("have.length", 1);

      expandAddress(0);

      withinAddress(0, () => {
        getTextInput(/^name$/i).type(officeAddress.name);

        getTextInput(/^address$/i).type(officeAddress.address);

        getTextInput(/^postcode$/i).type(officeAddress.postcode);
      });

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        cleaningAddresses: [officeAddress],
      });
    });

    it("updates an existing cleaning address without changing the billing address", () => {
      mountComponent({
        enableCopyAddress: false,
        initialValues: {
          ...customer,
          cleaningAddresses: [homeAddress],
        },
      });

      expandAddress(0);

      withinAddress(0, () => {
        setTextInput(/^address$/i, "25 Park Road");
      });

      findBillingAddressField().should("have.value", customer.address);

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        cleaningAddresses: [
          {
            ...homeAddress,
            address: "25 Park Road",
          },
        ],
      });
    });

    it("removes an unsaved cleaning address", () => {
      mountComponent({
        enableCopyAddress: false,
        initialValues: {
          ...customer,
          cleaningAddresses: [homeAddress, officeAddress],
        },
      });

      cy.findByRole("button", {
        name: "Remove cleaning address 2",
        exact: true,
      }).click();

      findAddressAccordions().should("have.length", 1);

      findAddressAccordions()
        .first()
        .should("contain.text", homeAddress.address);

      cy.findByText(officeAddress.address).should("not.exist");

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        cleaningAddresses: [homeAddress],
      });
    });

    it("submits the configured cleaning frequency", () => {
      mountComponent({
        enableCopyAddress: false,
        initialValues: {
          ...customer,
          cleaningAddresses: [homeAddress],
        },
      });

      expandAddress(0);

      withinAddress(0, () => {
        cy.findByRole("button", {
          name: "Add frequency",
        }).click();

        assertNumberInputValue("Cleaning frequency", 6);
      });

      findSaveButton().click();

      expectSubmittedValues({
        ...customer,
        cleaningAddresses: [
          {
            ...homeAddress,
            frequency: {
              value: 6,
              unit: "weeks",
            },
          },
        ],
      });
    });
  });
});
