import { CustomerJobsFilters } from "./CustomerJobsFilters";
import type { JobFilters } from "../../types/types";

import {
  CUSTOMER_ID,
  FIRST_USER_ID,
  SECOND_USER_ID,
  FIRST_JOB_TYPE_ID,
  SECOND_JOB_TYPE_ID,
  FIRST_ADDRESS_ID,
  SECOND_ADDRESS_ID,
} from "../../../cypress/fixtures";

import {
  setupApiMocks,
  mockApi,
  mockUsers,
  mockJobTypes,
  mockAddresses,
} from "../../../cypress/support/api";

import {
  getNumberInput,
  setNumberInput,
  getSelect,
  selectOption,
  getDateField,
  setDate,
  clearDate,
  assertEmptyDate,
  assertCalledOnce,
  assertNotCalled,
  assertCalledWithExactly,
  assertLastCallArgs,
  resetStubHistory,
  assertNoRequests,
} from "../../../cypress/support/ui";

const DEBOUNCE_TIME = 400;

type MountOptions = {
  customerId?: string;
  withoutCustomer?: boolean;
};

const mountComponent = ({
  customerId = CUSTOMER_ID,
  withoutCustomer = false,
}: MountOptions = {}) => {
  const onChange = cy.stub().as("onChange");
  const onClear = cy.stub().as("onClear");

  cy.mountWithProviders(
    <CustomerJobsFilters
      customerId={withoutCustomer ? undefined : customerId}
      onChange={onChange}
      onClear={onClear}
    />
  );
};

const mountReady = (options: MountOptions = {}) => {
  mountComponent(options);

  cy.wait("@getUsers");
  cy.wait("@getJobTypes");

  if (!options.withoutCustomer) {
    cy.wait("@getAddresses");
  }

  getMinPrice().should("be.visible");
  getMaxPrice().should("be.visible");

  // Wait for the initial debounced notification.
  assertCalledWithExactly("@onChange", {});

  // Ignore the initial notification in interaction tests.
  resetStubHistory("@onChange");
};

const getMinPrice = () => getNumberInput(/^min price$/i);
const getMaxPrice = () => getNumberInput(/^max price$/i);
const getAssignedTo = () => getSelect(/^assigned to$/i);
const getJobType = () => getSelect(/^job type$/i);
const getAddress = () => getSelect(/^address$/i);

const getClearButton = () =>
  cy.findByRole("button", { name: /^clear filters$/i });

const selectAssignedTo = (name: string) => selectOption(/^assigned to$/i, name);

const selectJobType = (name: string) => selectOption(/^job type$/i, name);

const selectAddress = (name: string) => selectOption(/^address$/i, name);

const setMinPrice = (value: string) => setNumberInput(/^min price$/i, value);

const setMaxPrice = (value: string) => setNumberInput(/^max price$/i, value);

type FilterDateLabel = "From date" | "To date";

const setFilterDate = (label: FilterDateLabel, value: string) => {
  setDate(label, value);
  getMinPrice().click();
};

const clearFilterDate = (label: FilterDateLabel) => {
  clearDate(label);
  getMinPrice().click();
};

const assertLastFilters = (expectedFilters: JobFilters) =>
  assertLastCallArgs("@onChange", expectedFilters);

describe("CustomerJobsFilters", () => {
  beforeEach(() => {
    cy.viewport(1440, 1000);

    setupApiMocks();

    mockUsers();
    mockJobTypes();
    mockAddresses();
  });

  describe("Rendering and initial state", () => {
    it("renders all available filter controls", () => {
      mountReady();

      getDateField("From date").should("be.visible");

      getDateField("To date").should("be.visible");

      getMinPrice().should("be.visible");

      getMaxPrice().should("be.visible");

      getAssignedTo().should("be.visible");

      getJobType().should("be.visible");

      getAddress().should("be.visible");

      getClearButton().should("be.enabled");
    });

    it("renders empty price inputs initially", () => {
      mountReady();

      getMinPrice().should("have.value", "");

      getMaxPrice().should("have.value", "");
    });

    it("renders empty date inputs initially", () => {
      mountReady();

      assertEmptyDate("From date");
      assertEmptyDate("To date");
    });

    it("notifies the parent with empty filters initially", () => {
      mountComponent();

      cy.get("@onChange")
        .should("have.been.calledOnce")
        .and("have.been.calledWithExactly", {});

      assertNotCalled("@onClear");
    });

    it("renders all controls on mobile", () => {
      cy.viewport(390, 844);

      mountReady();

      getDateField("From date").should("be.visible");

      getDateField("To date").should("be.visible");

      getMinPrice().should("be.visible");

      getMaxPrice().should("be.visible");

      getAssignedTo().should("be.visible");

      getJobType().should("be.visible");

      getAddress().should("be.visible");

      getClearButton().should("be.visible");
    });
  });

  describe("Price filters", () => {
    it("notifies the parent when minimum price changes", () => {
      mountReady();

      setMinPrice("100");

      assertLastFilters({
        minPrice: 100,
      });
    });

    it("notifies the parent when maximum price changes", () => {
      mountReady();

      setMaxPrice("250");

      assertLastFilters({
        maxPrice: 250,
      });
    });

    it("accepts zero as a minimum price", () => {
      mountReady();

      setMinPrice("0");

      getMinPrice().should("have.value", "0");

      assertLastFilters({
        minPrice: 0,
      });
    });

    it("accepts zero as a maximum price", () => {
      mountReady();

      setMaxPrice("0");

      getMaxPrice().should("have.value", "0");

      assertLastFilters({
        maxPrice: 0,
      });
    });

    it("accepts decimal prices", () => {
      mountReady();

      setMinPrice("125.50");

      assertLastFilters({
        minPrice: 125.5,
      });
    });

    it("does not emit a negative price", () => {
      mountReady();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("-25", {
        delay: 0,
      });

      cy.tick(DEBOUNCE_TIME);

      cy.get("@onChange").should((value) => {
        const stub = value as unknown as sinon.SinonStub;

        stub.getCalls().forEach((call) => {
          const filters = call.args[0] as JobFilters;

          if (filters.minPrice !== undefined) {
            expect(filters.minPrice).to.be.at.least(0);
          }
        });
      });

      getMinPrice().should(($input) => {
        const value = String($input.val() ?? "");

        if (value !== "") {
          expect(Number(value)).to.be.at.least(0);
        }
      });
    });

    it("removes minimum price when the input is cleared", () => {
      mountReady();

      setMinPrice("100");

      assertLastFilters({
        minPrice: 100,
      });

      getMinPrice().clear();

      assertLastFilters({});

      getMinPrice().should("have.value", "");
    });

    it("removes maximum price when the input is cleared", () => {
      mountReady();

      setMaxPrice("250");

      assertLastFilters({
        maxPrice: 250,
      });

      getMaxPrice().clear();

      assertLastFilters({});

      getMaxPrice().should("have.value", "");
    });
  });

  describe("Date filters", () => {
    it("formats the start date as YYYY-MM-DD", () => {
      mountReady();

      setFilterDate("From date", "15/06/2025");

      assertLastFilters({
        start: "2025-06-15",
      });
    });

    it("formats the end date as YYYY-MM-DD", () => {
      mountReady();

      setFilterDate("To date", "30/06/2025");

      assertLastFilters({
        end: "2025-06-30",
      });
    });

    it("combines start and end dates", () => {
      mountReady();

      setFilterDate("From date", "15/06/2025");

      assertLastFilters({
        start: "2025-06-15",
      });

      setFilterDate("To date", "30/06/2025");

      assertLastFilters({
        start: "2025-06-15",
        end: "2025-06-30",
      });
    });

    it("removes the start date when it is cleared", () => {
      mountReady();

      setFilterDate("From date", "15/06/2025");

      assertLastFilters({
        start: "2025-06-15",
      });

      clearFilterDate("From date");

      assertLastFilters({});
    });
  });

  describe("Assigned user", () => {
    it("displays the available users", () => {
      mountReady();

      getAssignedTo().click();

      cy.findByRole("option", {
        name: "All users",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "John Smith",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "Jane Smith",
      }).should("be.visible");
    });

    it("notifies the parent with the selected user ID", () => {
      mountReady();

      selectAssignedTo("John Smith");

      assertLastFilters({
        assignedTo: FIRST_USER_ID,
      });
    });

    it("updates the filter when another user is selected", () => {
      mountReady();

      selectAssignedTo("John Smith");

      assertLastFilters({
        assignedTo: FIRST_USER_ID,
      });

      selectAssignedTo("Jane Smith");

      assertLastFilters({
        assignedTo: SECOND_USER_ID,
      });
    });

    it("removes the user filter when All users is selected", () => {
      mountReady();

      selectAssignedTo("John Smith");

      assertLastFilters({
        assignedTo: FIRST_USER_ID,
      });

      selectAssignedTo("All users");

      assertLastFilters({});
    });
  });

  describe("Job type", () => {
    it("displays the available job types", () => {
      mountReady();

      getJobType().click();

      cy.findByRole("option", {
        name: "All job types",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "Window Cleaning",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "Gutter Cleaning",
      }).should("be.visible");
    });

    it("notifies the parent with the selected job type ID", () => {
      mountReady();

      selectJobType("Window Cleaning");

      assertLastFilters({
        jobTypeId: FIRST_JOB_TYPE_ID,
      });

      selectJobType("Gutter Cleaning");

      assertLastFilters({
        jobTypeId: SECOND_JOB_TYPE_ID,
      });
    });

    it("removes the job type filter when All job types is selected", () => {
      mountReady();

      selectJobType("Window Cleaning");

      assertLastFilters({
        jobTypeId: FIRST_JOB_TYPE_ID,
      });

      selectJobType("All job types");

      assertLastFilters({});
    });
  });

  describe("Customer address", () => {
    it("displays the available customer addresses", () => {
      mountReady();

      getAddress().click();

      cy.findByRole("option", {
        name: "All addresses",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "Home",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "Office",
      }).should("be.visible");
    });

    it("notifies the parent with the selected address ID", () => {
      mountReady();

      selectAddress("Home");

      assertLastFilters({
        addressId: FIRST_ADDRESS_ID,
      });

      selectAddress("Office");

      assertLastFilters({
        addressId: SECOND_ADDRESS_ID,
      });
    });

    it("removes the address filter when All addresses is selected", () => {
      mountReady();

      selectAddress("Home");

      assertLastFilters({
        addressId: FIRST_ADDRESS_ID,
      });

      selectAddress("All addresses");

      assertLastFilters({});
    });

    it("does not request customer addresses without a customer ID", () => {
      mockApi({
        method: "GET",
        pathname: "/customers/*/addresses",
        body: { addresses: [] },
        alias: "unexpectedAddresses",
      });

      mountReady({
        withoutCustomer: true,
      });

      getAddress().click();

      cy.findByRole("option", {
        name: "All addresses",
      }).should("be.visible");

      cy.findByRole("option", {
        name: "Home",
      }).should("not.exist");

      cy.findByRole("option", {
        name: "Office",
      }).should("not.exist");

      assertNoRequests("@unexpectedAddresses");
    });
  });

  describe("Combined filters", () => {
    it("combines minimum and maximum prices", () => {
      mountReady();

      setMinPrice("100");

      assertLastFilters({
        minPrice: 100,
      });

      setMaxPrice("250");

      assertLastFilters({
        minPrice: 100,
        maxPrice: 250,
      });

      getMaxPrice().should("have.attr", "min", "100");
    });

    it("combines all available filters", () => {
      mountReady();

      setFilterDate("From date", "15/06/2025");

      setFilterDate("To date", "30/06/2025");

      setMinPrice("100");

      setMaxPrice("250");

      selectAssignedTo("John Smith");

      selectJobType("Window Cleaning");

      selectAddress("Home");

      assertLastFilters({
        start: "2025-06-15",
        end: "2025-06-30",
        minPrice: 100,
        maxPrice: 250,
        assignedTo: FIRST_USER_ID,
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
      });
    });

    it("preserves other filters when one filter is removed", () => {
      mountReady();

      setMinPrice("100");

      selectAssignedTo("John Smith");

      selectJobType("Window Cleaning");

      selectAddress("Home");

      assertLastFilters({
        minPrice: 100,
        assignedTo: FIRST_USER_ID,
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
      });

      selectAssignedTo("All users");

      assertLastFilters({
        minPrice: 100,
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
      });

      getMinPrice().clear();

      assertLastFilters({
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
      });
    });
  });

  describe("Clear filters", () => {
    it("calls onClear when Clear filters is clicked", () => {
      mountReady();

      getClearButton().click();

      cy.get("@onClear")
        .should("have.been.calledOnce")
        .and("have.been.calledWithExactly");
    });

    it("resets all active filter controls", () => {
      mountReady();

      setFilterDate("From date", "15/06/2025");

      setFilterDate("To date", "30/06/2025");

      setMinPrice("100");

      setMaxPrice("250");

      selectAssignedTo("John Smith");

      selectJobType("Window Cleaning");

      selectAddress("Home");

      assertLastFilters({
        start: "2025-06-15",
        end: "2025-06-30",
        minPrice: 100,
        maxPrice: 250,
        assignedTo: FIRST_USER_ID,
        jobTypeId: FIRST_JOB_TYPE_ID,
        addressId: FIRST_ADDRESS_ID,
      });

      getClearButton().click();

      assertCalledOnce("@onClear");

      getMinPrice().should("have.value", "");

      getMaxPrice().should("have.value", "");

      getAssignedTo().should("not.contain.text", "John Smith");

      getJobType().should("not.contain.text", "Window Cleaning");

      getAddress().should("not.contain.text", "Home");

      assertEmptyDate("From date");
      assertEmptyDate("To date");

      assertLastFilters({});
    });

    it("allows applying new filters after clearing", () => {
      mountReady();

      setMinPrice("100");

      selectAssignedTo("John Smith");

      assertLastFilters({
        minPrice: 100,
        assignedTo: FIRST_USER_ID,
      });

      getClearButton().click();

      assertCalledOnce("@onClear");

      setMaxPrice("500");

      selectAddress("Office");

      assertLastFilters({
        maxPrice: 500,
        addressId: SECOND_ADDRESS_ID,
      });
    });
  });

  describe("Debounce", () => {
    it("does not notify the parent before 400 milliseconds", () => {
      mountReady();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("100", {
        delay: 0,
      });

      cy.tick(399);

      assertNotCalled("@onChange");

      cy.tick(1);

      cy.get("@onChange")
        .should("have.been.calledOnce")
        .and("have.been.calledWithExactly", {
          minPrice: 100,
        });
    });

    it("emits only the final value after consecutive changes", () => {
      mountReady();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("1", {
        delay: 0,
      });

      cy.tick(150);

      getMinPrice().type("2", {
        delay: 0,
      });

      cy.tick(150);

      getMinPrice().type("5", {
        delay: 0,
      });

      cy.tick(399);

      assertNotCalled("@onChange");

      cy.tick(1);

      cy.get("@onChange")
        .should("have.been.calledOnce")
        .and("have.been.calledWithExactly", {
          minPrice: 125,
        });
    });

    it("combines consecutive changes across different filters", () => {
      mountReady();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("100", {
        delay: 0,
      });

      cy.tick(200);

      getMaxPrice().type("250", {
        delay: 0,
      });

      cy.tick(399);

      assertNotCalled("@onChange");

      cy.tick(1);

      cy.get("@onChange")
        .should("have.been.calledOnce")
        .and("have.been.calledWithExactly", {
          minPrice: 100,
          maxPrice: 250,
        });
    });

    it("cancels pending filter values when Clear filters is clicked", () => {
      mountReady();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("999", {
        delay: 0,
      });

      cy.tick(200);

      getClearButton().click();

      assertCalledOnce("@onClear");

      cy.tick(1000);

      getMinPrice().should("have.value", "");

      cy.get("@onChange").should((value) => {
        const stub = value as unknown as sinon.SinonStub;

        // Clearing may schedule an empty filter notification,
        // but the cancelled price must never be emitted.
        stub.getCalls().forEach((call) => {
          expect(call.args).to.deep.equal([{}]);
        });
      });
    });
  });
});
