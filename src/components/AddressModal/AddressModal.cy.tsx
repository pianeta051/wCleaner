import { AddressModal } from "./AddressModal";
import { CUSTOMER_ID } from "../../../cypress/fixtures/customers";
import {
  FIRST_ADDRESS_ID,
  SECOND_ADDRESS_ID,
} from "../../../cypress/fixtures/addresses";
import { FIRST_JOB } from "../../../cypress/fixtures/jobs";
import {
  mockAddresses,
  mockApi,
  mockEditJob,
  mockJobs,
  setupApiMocks,
} from "../../../cypress/support/api";

const save = () => cy.findByRole("button", { name: "Save" });

describe("Address reassignment", () => {
  beforeEach(() => {
    setupApiMocks();
    cy.clock(new Date(2025, 5, 1).getTime(), ["Date"]);
    mockJobs();
    mockAddresses();
    cy.mountWithProviders(
      <AddressModal
        open
        customerId={CUSTOMER_ID}
        oldAddressId={FIRST_ADDRESS_ID}
        onClose={cy.stub().as("close")}
        onUpdated={cy.stub().as("updated")}
      />
    );
    cy.wait("@getJobs");
    save().should("be.disabled");
    cy.findByRole("combobox", { name: /select address/i }).click();
    cy.findByRole("option", { name: /home/i }).should("not.exist");
    cy.findByRole("option", { name: /office/i }).click();
  });

  it("changes only matching jobs and preserves scheduling before deleting the old address", () => {
    mockEditJob();
    mockApi({
      method: "DELETE",
      alias: "remove",
      body: {},
      pathname: "/customers/" + CUSTOMER_ID + "/address/" + FIRST_ADDRESS_ID,
    });
    save().click();
    cy.wait("@editJob").its("request.body").should("include", {
      addressId: SECOND_ADDRESS_ID,
      startTime: FIRST_JOB.startTime,
      date: FIRST_JOB.date,
      assigned_to: FIRST_JOB.assignedTo?.sub,
    });
    cy.wait("@remove");
    cy.get("@editJob.all").should("have.length", 1);
    cy.get("@updated").should("have.been.calledOnce");
    cy.get("@close").should("have.been.calledOnce");
  });

  it("keeps the original address and dialog when migration fails", () => {
    mockEditJob(CUSTOMER_ID, FIRST_JOB.id, { statusCode: 500 });
    save().click();
    cy.wait("@editJob");
    cy.findByText(/failed to update job address/i).should("exist");
    cy.get("@updated").should("not.have.been.called");
    cy.get("@close").should("not.have.been.called");
    save().should("be.enabled");
  });
});
