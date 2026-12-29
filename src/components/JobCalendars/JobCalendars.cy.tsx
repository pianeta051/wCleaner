import "react-big-calendar/lib/css/react-big-calendar.css";
import { Views } from "react-big-calendar";
import { JobCalendars } from "./JobCalendars";
import { FIRST_JOB } from "../../../cypress/fixtures/jobs";
import {
  mockApi,
  mockJobTypes,
  setupApiMocks,
} from "../../../cypress/support/api";

const mountCalendar = (mobile: boolean) => {
  cy.viewport(mobile ? 375 : 1280, 950);
  cy.mountWithProviders(
    <JobCalendars
      date={new Date(2025, 5, 15)}
      view={Views.MONTH}
      jobs={[{ ...FIRST_JOB, address: "Calendar Lane" }]}
      isMobile={mobile}
      colorLegendView="users"
      rangeStart={new Date(2025, 5, 1)}
      rangeEnd={new Date(2025, 5, 30)}
      onJobsChanged={cy.stub().as("refresh")}
      onViewChange={cy.stub().as("view")}
      onNavigate={cy.stub().as("navigate")}
      onDrillDown={cy.stub().as("drill")}
    />
  );
};

describe("JobCalendars and job card status", () => {
  beforeEach(() => {
    setupApiMocks();
    mockJobTypes();
  });

  it("opens an event and persists both status transitions against the correct customer", () => {
    mockApi({
      pathname:
        "/customers/" +
        FIRST_JOB.customerId +
        "/jobs/" +
        FIRST_JOB.id +
        "/status",
      alias: "status",
      method: "PUT",
      body: {},
    });
    mountCalendar(false);
    cy.findByRole("button", { name: /^week$/i }).should("exist");
    cy.findByText(/Calendar Lane/).click();
    cy.findByText("09:00 - 11:00").should("exist");
    cy.findByRole("button", { name: "Mark as completed" }).click();
    cy.wait("@status")
      .its("request.body")
      .should("deep.equal", { status: "completed" });
    cy.findByRole("button", { name: "Mark as pending" }).click();
    cy.wait("@status")
      .its("request.body")
      .should("deep.equal", { status: "pending" });
    cy.get("@refresh").should("have.been.calledTwice");
    cy.findByRole("button", { name: "Mark as completed" }).should("be.enabled");
  });

  it("offers day and month on mobile and forwards month changes to the parent", () => {
    mountCalendar(true);
    cy.findByRole("button", { name: /^week$/i }).should("not.exist");
    cy.findByRole("button", { name: "July 2025" }).click();
    cy.get("@navigate").should(
      "have.been.calledWithExactly",
      new Date(2025, 6, 1)
    );
    cy.findByRole("button", { name: /^day$/i }).click();
    cy.get("@view").should("have.been.calledWithExactly", Views.DAY);
    cy.get("@refresh").should("not.have.been.called");
  });
});
