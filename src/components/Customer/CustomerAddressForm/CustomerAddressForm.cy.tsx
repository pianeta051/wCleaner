import { useState } from "react";

import {
  CustomerAddressForm,
  CustomerAddressFormValues,
} from "./CustomerAddressForm";

import {
  getTextInput,
  getNumberInput,
  getSelect,
  setTextInput,
  selectOption,
  assertTextInputValue,
  assertNumberInputValue,
  assertSelectValue,
  assertCalledOnce,
  assertNotCalled,
  assertLastCallArgs,
} from "../../../../cypress/support/ui";

// Form fixtures

const address: CustomerAddressFormValues = {
  name: "Home",
  address: "1 Green Street",
  postcode: "E1 6AN",
};

const savedAddress: CustomerAddressFormValues = {
  ...address,
  id: "address-1",
};

const DEFAULT_FREQUENCY = {
  value: 6,
  unit: "weeks" as const,
};

const addressWithFrequency: CustomerAddressFormValues = {
  ...address,
  frequency: {
    ...DEFAULT_FREQUENCY,
  },
};

const DUE_DATE = "2026-12-15";

// Types

type MountComponentOptions = {
  value?: CustomerAddressFormValues;
  disabled?: boolean;
  errors?: {
    name?: string;
    address?: string;
    postcode?: string;
    frequency?: string;
  };
};

// Component mounting

const mountComponent = ({
  value,
  disabled = false,
  errors,
}: MountComponentOptions = {}) => {
  const onChange = cy.spy().as("changeHandler");
  const onBlur = cy.spy().as("blurHandler");

  const TestHarness = () => {
    const [formValues, setFormValues] = useState<
      CustomerAddressFormValues | undefined
    >(value);

    const handleChange = (updatedValues: CustomerAddressFormValues) => {
      setFormValues(updatedValues);
      onChange(updatedValues);
    };

    return (
      <CustomerAddressForm
        value={formValues}
        onChange={handleChange}
        onBlur={onBlur}
        errors={errors}
        disabled={disabled}
      />
    );
  };

  cy.mountWithProviders(<TestHarness />);
};

// Field labels

const NAME_LABEL = /^name$/i;
const ADDRESS_LABEL = /^address$/i;
const POSTCODE_LABEL = /^postcode$/i;

const FREQUENCY_LABEL = "Cleaning frequency";
const FREQUENCY_UNIT_LABEL = "Frequency unit";

// Element selectors

const findNameField = () => getTextInput(NAME_LABEL);

const findAddressField = () => getTextInput(ADDRESS_LABEL);

const findPostcodeField = () => getTextInput(POSTCODE_LABEL);

const findFrequencyField = () => getNumberInput(FREQUENCY_LABEL);

const findFrequencyUnit = () => getSelect(FREQUENCY_UNIT_LABEL);

const findAddFrequencyButton = () =>
  cy.findByRole("button", {
    name: "Add frequency",
  });

const findRemoveFrequencyButton = () =>
  cy.findByRole("button", {
    name: "Remove cleaning frequency",
  });

// Interaction helpers

const setAddressName = (value: string) => setTextInput(NAME_LABEL, value);

const setStreetAddress = (value: string) => setTextInput(ADDRESS_LABEL, value);

const setPostcode = (value: string) => setTextInput(POSTCODE_LABEL, value);

const selectFrequencyUnit = (unit: "Weeks" | "Months") =>
  selectOption(FREQUENCY_UNIT_LABEL, unit);

// Custom assertions

const expectLastChange = (expectedValues: CustomerAddressFormValues) =>
  assertLastCallArgs("@changeHandler", expectedValues);

const expectAddressValues = (values: CustomerAddressFormValues) => {
  assertTextInputValue(NAME_LABEL, values.name);

  assertTextInputValue(ADDRESS_LABEL, values.address);

  assertTextInputValue(POSTCODE_LABEL, values.postcode);
};

const expectFrequencyValues = (value: number, unit: "Weeks" | "Months") => {
  assertNumberInputValue(FREQUENCY_LABEL, value);

  assertSelectValue(FREQUENCY_UNIT_LABEL, unit);
};

const expectDefaultFrequency = () =>
  expectFrequencyValues(DEFAULT_FREQUENCY.value, "Weeks");

// Component tests

describe("CustomerAddressForm", () => {
  beforeEach(() => {
    cy.viewport(1280, 900);
  });

  // RENDERING

  describe("Rendering", () => {
    it("displays empty address fields when no value is provided", () => {
      mountComponent();

      findNameField().should("be.visible").and("have.value", "");

      findAddressField().should("be.visible").and("have.value", "");

      findPostcodeField().should("be.visible").and("have.value", "");
    });

    it("displays the provided address values", () => {
      mountComponent({
        value: address,
      });

      expectAddressValues(address);
    });

    it("displays the Add frequency button when no frequency exists", () => {
      mountComponent({
        value: address,
      });

      findAddFrequencyButton().should("be.visible").and("be.enabled");

      findFrequencyField().should("not.exist");

      findFrequencyUnit().should("not.exist");

      findRemoveFrequencyButton().should("not.exist");
    });

    it("displays the configured cleaning frequency", () => {
      mountComponent({
        value: addressWithFrequency,
      });

      findFrequencyField().should("be.visible");

      findFrequencyUnit().should("be.visible");

      expectDefaultFrequency();

      findRemoveFrequencyButton().should("be.visible");

      findAddFrequencyButton().should("not.exist");
    });
  });

  // ADDRESS EDITING

  describe("Address editing", () => {
    it("updates the address name", () => {
      mountComponent({
        value: address,
      });

      setAddressName("Office");

      assertTextInputValue(NAME_LABEL, "Office");

      expectLastChange({
        ...address,
        name: "Office",
      });
    });

    it("updates the street address", () => {
      mountComponent({
        value: address,
      });

      setStreetAddress("8 River Road");

      assertTextInputValue(ADDRESS_LABEL, "8 River Road");

      expectLastChange({
        ...address,
        address: "8 River Road",
      });
    });

    it("updates the postcode", () => {
      mountComponent({
        value: address,
      });

      setPostcode("SW1A 1AA");

      assertTextInputValue(POSTCODE_LABEL, "SW1A 1AA");

      expectLastChange({
        ...address,
        postcode: "SW1A 1AA",
      });
    });

    it("preserves existing address metadata when editing a field", () => {
      const value: CustomerAddressFormValues = {
        ...savedAddress,
        frequency: {
          value: 4,
          unit: "weeks",
        },
        dueDate: DUE_DATE,
      };

      mountComponent({
        value,
      });

      setAddressName("Second Home");

      expectLastChange({
        ...value,
        name: "Second Home",
      });
    });

    it("calls onBlur when leaving an address field", () => {
      mountComponent({
        value: address,
      });

      findNameField().focus().should("be.focused").blur();

      assertCalledOnce("@blurHandler");
    });
  });

  // CLEANING FREQUENCY

  describe("Cleaning frequency", () => {
    it("adds a default cleaning frequency of six weeks", () => {
      mountComponent({
        value: address,
      });

      findAddFrequencyButton().click();

      expectDefaultFrequency();

      expectLastChange({
        ...address,
        frequency: {
          ...DEFAULT_FREQUENCY,
        },
      });
    });

    it("adds a cleaning frequency when no address value is provided", () => {
      mountComponent();

      findAddFrequencyButton().click();

      expectLastChange({
        name: "",
        address: "",
        postcode: "",
        frequency: {
          ...DEFAULT_FREQUENCY,
        },
      });
    });

    it("updates the cleaning frequency value", () => {
      mountComponent({
        value: addressWithFrequency,
      });

      findFrequencyField().type("{selectall}8");

      assertNumberInputValue(FREQUENCY_LABEL, 8);

      expectLastChange({
        ...address,
        frequency: {
          value: 8,
          unit: "weeks",
        },
      });
    });

    it("changes the cleaning frequency unit from weeks to months", () => {
      mountComponent({
        value: addressWithFrequency,
      });

      selectFrequencyUnit("Months");

      assertSelectValue(FREQUENCY_UNIT_LABEL, "Months");

      expectLastChange({
        ...address,
        frequency: {
          value: 6,
          unit: "months",
        },
      });
    });

    it("changes the cleaning frequency unit from months to weeks", () => {
      mountComponent({
        value: {
          ...address,
          frequency: {
            value: 2,
            unit: "months",
          },
        },
      });

      selectFrequencyUnit("Weeks");

      expectLastChange({
        ...address,
        frequency: {
          value: 2,
          unit: "weeks",
        },
      });
    });

    it("removes the cleaning frequency without removing address details", () => {
      const value: CustomerAddressFormValues = {
        ...savedAddress,
        frequency: {
          ...DEFAULT_FREQUENCY,
        },
        dueDate: DUE_DATE,
      };

      mountComponent({
        value,
      });

      findRemoveFrequencyButton().click();

      findFrequencyField().should("not.exist");

      findFrequencyUnit().should("not.exist");

      findAddFrequencyButton().should("be.visible");

      expectLastChange({
        ...savedAddress,
        dueDate: DUE_DATE,
      });

      expectAddressValues(address);
    });

    it("restores the default frequency when adding it again", () => {
      mountComponent({
        value: {
          ...address,
          frequency: {
            value: 3,
            unit: "months",
          },
        },
      });

      findRemoveFrequencyButton().click();

      findAddFrequencyButton().click();

      expectDefaultFrequency();

      expectLastChange({
        ...address,
        frequency: {
          ...DEFAULT_FREQUENCY,
        },
      });
    });

    it("configures the frequency input with a minimum value and integer step", () => {
      mountComponent({
        value: addressWithFrequency,
      });

      findFrequencyField()
        .should("have.attr", "type", "number")
        .and("have.attr", "min", "1")
        .and("have.attr", "step", "1");
    });
  });

  // DUE DATE

  describe("Due date", () => {
    it("displays the formatted due date for a saved address", () => {
      mountComponent({
        value: {
          ...savedAddress,
          frequency: {
            ...DEFAULT_FREQUENCY,
          },
          dueDate: DUE_DATE,
        },
      });

      cy.findByText("Due date: 15 Dec 2026").should("be.visible");
    });

    it("displays Not scheduled when a saved address has no due date", () => {
      mountComponent({
        value: {
          ...savedAddress,
          frequency: {
            ...DEFAULT_FREQUENCY,
          },
        },
      });

      cy.findByText("Due date: Not scheduled").should("be.visible");
    });

    it("does not display the due date for an unsaved address", () => {
      mountComponent({
        value: {
          ...addressWithFrequency,
          dueDate: DUE_DATE,
        },
      });

      cy.findByText(/^Due date:/).should("not.exist");
    });

    it("does not display the due date when no frequency exists", () => {
      mountComponent({
        value: {
          ...savedAddress,
          dueDate: DUE_DATE,
        },
      });

      cy.findByText(/^Due date:/).should("not.exist");
    });
  });

  // VALIDATION ERRORS

  describe("Validation errors", () => {
    it("displays a name validation error", () => {
      mountComponent({
        value: address,
        errors: {
          name: "Name is required",
        },
      });

      cy.findByText("Name is required").should("be.visible");

      findNameField().should("have.attr", "aria-invalid", "true");
    });

    it("displays an address validation error", () => {
      mountComponent({
        value: address,
        errors: {
          address: "Address is required",
        },
      });

      cy.findByText("Address is required").should("be.visible");

      findAddressField().should("have.attr", "aria-invalid", "true");
    });

    it("displays a postcode validation error", () => {
      mountComponent({
        value: address,
        errors: {
          postcode: "Invalid postcode",
        },
      });

      cy.findByText("Invalid postcode").should("be.visible");

      findPostcodeField().should("have.attr", "aria-invalid", "true");
    });

    it("displays a cleaning frequency validation error", () => {
      mountComponent({
        value: addressWithFrequency,
        errors: {
          frequency: "Frequency must be greater than zero",
        },
      });

      cy.findByText("Frequency must be greater than zero").should("be.visible");

      findFrequencyField().should("have.attr", "aria-invalid", "true");
    });
  });

  // DISABLED STATE

  describe("Disabled state", () => {
    it("disables all address fields when disabled is true", () => {
      mountComponent({
        value: address,
        disabled: true,
      });

      findNameField().should("be.disabled");

      findAddressField().should("be.disabled");

      findPostcodeField().should("be.disabled");

      assertNotCalled("@changeHandler");
    });

    it("disables the Add frequency button when disabled is true", () => {
      mountComponent({
        value: address,
        disabled: true,
      });

      findAddFrequencyButton().should("be.disabled");

      assertNotCalled("@changeHandler");
    });

    it("disables all frequency controls when disabled is true", () => {
      mountComponent({
        value: addressWithFrequency,
        disabled: true,
      });

      findFrequencyField().should("be.disabled");

      findFrequencyUnit().should("have.attr", "aria-disabled", "true");

      findRemoveFrequencyButton().should("be.disabled");

      assertNotCalled("@changeHandler");
    });
  });
});
