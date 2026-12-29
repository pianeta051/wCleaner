import { JobCalendarColorLegend } from "./JobCalendarColorLegend";
import {
  FIRST_JOB,
  SECOND_JOB,
  THIRD_JOB,
} from "../../../cypress/fixtures/jobs";
import { FIRST_JOB_TYPE } from "../../../cypress/fixtures/jobTypes";
import { FIRST_USER, SECOND_USER } from "../../../cypress/fixtures/users";
import {
  mockApi,
  mockJobTypes,
  setupApiMocks,
} from "../../../cypress/support/api";

const button = (name: string) => cy.findByRole("button", { name });
const mountTypes = () => {
  cy.mountWithProviders(
    <JobCalendarColorLegend
      jobs={[]}
      view="jobTypes"
      onChangeView={cy.stub().as("view")}
    />
  );
  cy.wait("@getJobTypes");
};

describe("Calendar legend, job types and performance", () => {
  beforeEach(() => {
    setupApiMocks();
    mockJobTypes({ jobTypes: [FIRST_JOB_TYPE] });
  });

  it("separates completed payments from pending and cancelled work without leaking other workers", () => {
    cy.mountWithProviders(
      <JobCalendarColorLegend
        jobs={[
          FIRST_JOB,
          SECOND_JOB,
          THIRD_JOB,
          {
            ...FIRST_JOB,
            id: "paid",
            status: "completed",
            paymentMethod: "cash",
            price: 12.34,
          },
          {
            ...FIRST_JOB,
            id: "unpaid",
            assignedTo: undefined,
            status: "completed",
            price: 7.66,
          },
        ]}
        myEarningsPence={321}
        onChangeView={cy.stub()}
      />,
      {
        isAdmin: false,
        auth: {
          user: {
            userId: FIRST_USER.id,
            username: FIRST_USER.email,
            attributes: { name: FIRST_USER.name },
          },
        },
      }
    );
    cy.findByText("My Performance").should("exist");
    cy.findByText(FIRST_USER.name).should("exist");
    cy.findByText(SECOND_USER.name).should("not.exist");
    cy.findByText("Generated Revenue")
      .parent()
      .should("contain.text", "£20.00");
    cy.findByText("Paid").parent().should("contain.text", "£12.34");
    cy.findByText("Unpaid").parent().should("contain.text", "£7.66");
    cy.findByText("My Earnings").parent().should("contain.text", "£3.21");
    cy.findByText("Completed").parent().should("contain.text", "2");
    button("Job Types").should("not.exist");
  });

  it("retains earned commission after all jobs have been reassigned", () => {
    cy.mountWithProviders(
      <JobCalendarColorLegend
        jobs={[SECOND_JOB]}
        myEarningsPence={2500}
        onChangeView={cy.stub()}
      />,
      {
        isAdmin: false,
        auth: { user: { userId: FIRST_USER.id, username: FIRST_USER.email } },
      }
    );
    cy.findByText("My Earnings").parent().should("contain.text", "£25.00");
    cy.findByText("Generated Revenue").parent().should("contain.text", "£0.00");
    cy.findByText(SECOND_USER.name).should("not.exist");
  });

  it("groups repeated assignments once for admins and keeps personal commission private", () => {
    cy.mountWithProviders(
      <JobCalendarColorLegend
        jobs={[FIRST_JOB, SECOND_JOB, THIRD_JOB]}
        myEarningsPence={999}
        onChangeView={cy.stub().as("view")}
      />
    );
    cy.findAllByText(FIRST_USER.name).should("have.length", 1);
    cy.findByText(SECOND_USER.name).should("exist");
    cy.findByText("My Earnings").should("not.exist");
    button("Job Types").click();
    cy.get("@view").should("have.been.calledWithExactly", "jobTypes");
  });

  it("opens the selected job type for editing and discards changes on escape", () => {
    mountTypes();
    button("edit").click();
    cy.findByText("Edit Job Type").should("exist");
    cy.findByLabelText("Name")
      .should("have.value", FIRST_JOB_TYPE.name)
      .clear()
      .type("Discarded{esc}");
    cy.findByText("Edit Job Type").should("not.exist");
    cy.findByText(FIRST_JOB_TYPE.name).should("exist");
    button("New Job Type").click();
    cy.findByLabelText("Name").should("have.value", "");
  });

  it("preserves a job type when deletion fails and prevents a second confirmation", () => {
    mockApi({
      alias: "remove",
      method: "DELETE",
      pathname: "/job-type/" + FIRST_JOB_TYPE.id,
      statusCode: 500,
      body: {},
    });
    mountTypes();
    button("delete").click();
    button("Cancel").click();
    cy.findByRole("dialog").should("not.exist");
    button("delete").click();
    button("Agree").click();
    cy.wait("@remove");
    cy.findByText("The JobType could not be deleted").should("exist");
    button("Agree").should("not.exist");
    button("Cancel").click();
    cy.findByText(FIRST_JOB_TYPE.name).should("exist");
    cy.get("@remove.all").should("have.length", 1);
  });
});
