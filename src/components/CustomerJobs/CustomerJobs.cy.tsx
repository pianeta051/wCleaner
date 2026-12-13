import { CustomerJobs } from "./CustomerJobs";
import type { Job } from "../../types/types";

import {
  CUSTOMER_ID,
  CUSTOMER_SLUG,
  FIRST_USER_ID as USER_ID,
  FIRST_JOB_TYPE_ID as JOB_TYPE_ID,
  FIRST_ADDRESS_ID as ADDRESS_ID,
  FIRST_JOB,
  SECOND_JOB as SHARED_SECOND_JOB,
  THIRD_JOB,
  FOURTH_JOB,
  CREATED_JOB,
  UPDATED_JOB,
  createTestCustomer,
} from "../../../cypress/fixtures";

import {
  setupApiMocks,
  mockAddresses,
  mockJobTypes,
  mockUsers,
  mockJobs as mockJobsApi,
  mockCreateJob as mockCreateJobApi,
  mockEditJob as mockEditJobApi,
  mockDeleteJob as mockDeleteJobApi,
  type MockJobsOptions,
  type MockOptions,
} from "../../../cypress/support/api";

import {
  getDialog,
  getNumberInput,
  assertDialogClosed,
  assertRequestBodyIncludes,
  assertNoRequests,
  assertRequestCount,
  assertLoading,
  assertNotLoading,
} from "../../../cypress/support/ui";

// Constants and fixtures

const NEXT_TOKEN = "next-page-token";
const LAST_TOKEN = "last-page-token";

const customer = createTestCustomer();

// Preserve the original suite's assignment for the second job.
const SECOND_JOB: Job = {
  ...SHARED_SECOND_JOB,
  assignedTo: FIRST_JOB.assignedTo,
};

const DEFAULT_JOBS = [FIRST_JOB, SECOND_JOB];

type MountOptions = {
  isAdmin?: boolean;
  selectedJobId?: string;
};

// HTTP mock helpers

const mockJobs = (options: MockJobsOptions = {}) =>
  mockJobsApi(CUSTOMER_ID, {
    jobs: DEFAULT_JOBS,
    ...options,
  });

const mockFilteredJobs = (
  query: Record<string, string>,
  jobs: Job[],
  nextToken?: string
) =>
  mockJobs({
    query,
    jobs,
    nextToken,
    alias: "getFilteredJobs",
  });

const mockNextPage = (
  jobs: Job[] = [THIRD_JOB],
  options: MockJobsOptions = {}
) =>
  mockJobs({
    jobs,
    query: {
      nextToken: NEXT_TOKEN,
    },
    alias: "getNextPage",
    error: "Unable to load next page",
    ...options,
  });

const mockLastPage = () =>
  mockJobs({
    jobs: [FOURTH_JOB],
    query: {
      nextToken: LAST_TOKEN,
    },
    alias: "getLastPage",
  });

const mockCreateJob = (options: MockOptions = {}) =>
  mockCreateJobApi(CUSTOMER_ID, {
    job: CREATED_JOB,
    ...options,
  });

const mockEditJob = (options: MockOptions = {}) =>
  mockEditJobApi(CUSTOMER_ID, FIRST_JOB.id, {
    job: UPDATED_JOB,
    ...options,
  });

const mockDeleteJob = (jobId = FIRST_JOB.id, options: MockOptions = {}) =>
  mockDeleteJobApi(CUSTOMER_ID, jobId, {
    statusCode: 200,
    ...options,
    body:
      (options.statusCode ?? 200) < 300
        ? {}
        : { error: "Unable to delete job" },
  });

// Mount helpers

const mountComponent = ({
  isAdmin = true,
  selectedJobId,
}: MountOptions = {}) => {
  const initialEntry =
    `/admin/customers/${CUSTOMER_SLUG}` +
    (selectedJobId ? `?jobId=${selectedJobId}` : "");

  cy.mountWithProviders(<CustomerJobs customer={customer} />, {
    isAdmin,
    initialEntries: [initialEntry],
  });
};

const mountWithJobs = (options: MountOptions = {}) => {
  mountComponent(options);

  cy.wait("@getJobs");

  getJob(FIRST_JOB.id).should("be.visible");
  getJob(SECOND_JOB.id).should("be.visible");
};

const mountPaginatedJobs = () => {
  mockJobs({
    nextToken: NEXT_TOKEN,
  });

  mockNextPage();

  mountWithJobs();

  getLoadMoreButton().should("be.enabled");
};

// Selectors

const getJobs = () => cy.get("[data-job-id]");

const getJob = (id: string) => cy.get(`[data-job-id="${id}"]`);

const getNewJobButton = () =>
  cy.findByRole("button", {
    name: /^new job$/i,
  });

const getLoadMoreButton = () =>
  cy.findByRole("button", {
    name: /^load more$/i,
  });

const getSaveButton = () =>
  getDialog().findByRole("button", {
    name: /^save$/i,
  });

const getCancelButton = () =>
  getDialog().findByRole("button", {
    name: /^cancel$/i,
  });

const getAgreeButton = () =>
  getDialog().findByRole("button", {
    name: /^agree$/i,
  });

const getMinPrice = () => getNumberInput(/^min price$/i);

const getMaxPrice = () => getNumberInput(/^max price$/i);

// Interaction helpers

const openFilters = () => {
  cy.findByRole("button", {
    name: /^filters/i,
  }).click();

  getMinPrice().should("be.visible");
};

const openEditDialog = (jobId = FIRST_JOB.id) => {
  getJob(jobId)
    .findByRole("button", {
      name: /^edit job$/i,
    })
    .click();

  getDialog()
    .findByRole("heading", {
      name: /^edit job$/i,
    })
    .should("be.visible");
};

const openDeleteDialog = (jobId = FIRST_JOB.id) => {
  getJob(jobId)
    .findByRole("button", {
      name: /^delete job$/i,
    })
    .click();

  getDialog()
    .findByRole("heading", {
      name: "Are you sure?",
    })
    .should("be.visible");
};

const openCreateDialog = () => {
  getNewJobButton().click();

  getDialog()
    .findByRole("heading", {
      name: /^new job$/i,
    })
    .should("be.visible");
};

const changeJobPrice = (price: number) => {
  getDialog()
    .findByRole("spinbutton", {
      name: /^price$/i,
    })
    .clear()
    .type(String(price));
};

const selectJobAddress = () => {
  getDialog()
    .findByRole("combobox", {
      name: /^select address$/i,
    })
    .click();

  cy.findByRole("option", {
    name: /home/i,
  }).click();
};

// Custom assertions

const assertJobOrder = (expectedIds: string[]) => {
  getJobs().should(($jobs) => {
    const ids = Array.from($jobs).map((element) =>
      element.getAttribute("data-job-id")
    );

    expect(ids).to.deep.equal(expectedIds);
  });
};

// Tests

describe("CustomerJobs", () => {
  beforeEach(() => {
    cy.viewport(1440, 1000);

    setupApiMocks();

    mockAddresses();
    mockJobTypes();
    mockUsers();
    mockJobs();
  });

  // Rendering

  describe("Rendering", () => {
    it("renders the Jobs heading", () => {
      mountWithJobs();

      cy.findByRole("heading", {
        name: /^jobs$/i,
      }).should("be.visible");
    });

    it("renders the New Job button", () => {
      mountWithJobs();

      getNewJobButton().should("be.enabled");
    });

    it("renders a table on desktop", () => {
      mountWithJobs();

      cy.findByRole("table").should("be.visible");

      getJobs().should("have.length", 2);
    });

    it("renders job cards on mobile", () => {
      cy.viewport(390, 844);

      mountWithJobs();

      cy.findByRole("table").should("not.exist");

      getJobs().should("have.length", 2);

      getJob(FIRST_JOB.id)
        .findByRole("link", {
          name: /^open$/i,
        })
        .should("exist");
    });

    it("hides the assigned-to column for non-admin users", () => {
      mountWithJobs({
        isAdmin: false,
      });

      cy.findByRole("columnheader", {
        name: /^assigned to$/i,
      }).should("not.exist");
    });
  });

  // Empty states

  describe("Empty states", () => {
    it("shows an empty state when the customer has no jobs", () => {
      mockJobs({
        jobs: [],
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByText("No jobs found").should("be.visible");

      cy.findByText("Create your first job in the following button").should(
        "be.visible"
      );
    });

    it("does not render the jobs table when there are no jobs", () => {
      mockJobs({
        jobs: [],
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByText("No jobs found").should("be.visible");

      cy.findByRole("table").should("not.exist");
    });

    it("opens the creation modal from the empty state", () => {
      mockJobs({
        jobs: [],
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByRole("button", {
        name: /^create your first job$/i,
      }).click();

      getDialog()
        .findByRole("heading", {
          name: /^new job$/i,
        })
        .should("be.visible");
    });

    it("shows a different empty state for filtered results", () => {
      mockFilteredJobs(
        {
          minPrice: "999",
        },
        []
      );

      mountWithJobs();

      openFilters();

      getMinPrice().type("999");

      cy.wait("@getFilteredJobs");

      cy.findByText("No jobs match the selected filters.").should("be.visible");

      cy.findByText("Create your first job in the following button").should(
        "not.exist"
      );
    });
  });

  // Job data and sorting

  describe("Job data and sorting", () => {
    it("sorts jobs by date in descending order", () => {
      mountWithJobs();

      assertJobOrder([SECOND_JOB.id, FIRST_JOB.id]);
    });

    it("sorts jobs on the same day by start time", () => {
      const laterJob = {
        ...SECOND_JOB,
        date: FIRST_JOB.date,
        startTime: "16:00",
        endTime: "17:00",
      };

      mockJobs({
        jobs: [FIRST_JOB, laterJob],
      });

      mountWithJobs();

      assertJobOrder([laterJob.id, FIRST_JOB.id]);
    });

    it("displays job dates and times", () => {
      mountWithJobs();

      getJob(FIRST_JOB.id).within(() => {
        cy.findByText("Sun Jun 15, 2025").should("be.visible");

        cy.findByText("09:00").should("be.visible");

        cy.findByText("11:00").should("be.visible");
      });
    });

    it("formats prices in GBP", () => {
      mountWithJobs();

      getJob(FIRST_JOB.id).should("contain.text", "£100");

      getJob(SECOND_JOB.id).should("contain.text", "£150");
    });

    it("displays zero-price jobs", () => {
      mockJobs({
        jobs: [
          {
            ...FIRST_JOB,
            price: 0,
          },
        ],
      });

      mountComponent();

      cy.wait("@getJobs");

      getJob(FIRST_JOB.id).should("contain.text", "£0");
    });

    it("displays job types and assigned users", () => {
      mountWithJobs();

      getJob(FIRST_JOB.id)
        .should("contain.text", "Window Cleaning")
        .and("contain.text", "John Smith");

      getJob(SECOND_JOB.id).should("contain.text", "Gutter Cleaning");
    });

    it("displays job statuses and payment methods", () => {
      mountWithJobs();

      getJob(FIRST_JOB.id)
        .should("contain.text", "Pending")
        .and("contain.text", "No payment");

      getJob(SECOND_JOB.id)
        .should("contain.text", "Completed")
        .and("contain.text", "Cash");
    });
  });

  // Job creation

  describe("Job creation", () => {
    it("opens the New Job modal", () => {
      mountWithJobs();

      openCreateDialog();
    });

    it("closes the creation modal when Cancel is clicked", () => {
      mountWithJobs();

      openCreateDialog();

      getCancelButton().click();

      assertDialogClosed();

      getJobs().should("have.length", 2);
    });

    it("creates a job and refreshes the jobs list", () => {
      mockCreateJob();

      mountWithJobs();

      openCreateDialog();

      selectJobAddress();

      changeJobPrice(250);

      // Simulate the updated server response.
      mockJobs({
        jobs: [FIRST_JOB, SECOND_JOB, CREATED_JOB],
      });

      getSaveButton().click();

      assertRequestBodyIncludes("@createJob", {
        price: 250,
        addressId: ADDRESS_ID,
      });

      assertDialogClosed();

      getJob(CREATED_JOB.id).should("be.visible").and("contain.text", "£250");

      getJobs().should("have.length", 3);
    });

    it("keeps the modal open when creation fails", () => {
      mockCreateJob({
        statusCode: 500,
      });

      mountWithJobs();

      openCreateDialog();

      selectJobAddress();

      changeJobPrice(250);

      getSaveButton().click();

      cy.wait("@createJob");

      getDialog().findByRole("alert").should("contain.text", "Internal error");

      getJobs().should("have.length", 2);
    });

    it("creates the first job for an empty customer", () => {
      mockJobs({
        jobs: [],
      });

      mockCreateJob();

      mountComponent();

      cy.wait("@getJobs");

      cy.findByRole("button", {
        name: /^create your first job$/i,
      }).click();

      selectJobAddress();

      changeJobPrice(250);

      mockJobs({
        jobs: [CREATED_JOB],
      });

      getSaveButton().click();

      cy.wait("@createJob");

      assertDialogClosed();

      getJob(CREATED_JOB.id).should("be.visible");

      cy.findByText("No jobs found").should("not.exist");
    });
  });

  // Job editing

  describe("Job editing", () => {
    it("opens the Edit Job modal", () => {
      mountWithJobs();

      openEditDialog();
    });

    it("populates the form with the selected job price", () => {
      mountWithJobs();

      openEditDialog(SECOND_JOB.id);

      getDialog()
        .findByRole("spinbutton", {
          name: /^price$/i,
        })
        .should("have.value", "150");
    });

    it("populates the selected job date and times", () => {
      mountWithJobs();

      openEditDialog();

      getDialog().find('input[name="date"]').should("have.value", "15/06/2025");

      getDialog().find('input[name="startTime"]').should("have.value", "09:00");

      getDialog().find('input[name="endTime"]').should("have.value", "11:00");
    });

    it("updates the correct job and refreshes the table", () => {
      mockEditJob();

      mountWithJobs();

      openEditDialog();

      changeJobPrice(275);

      mockJobs({
        jobs: [UPDATED_JOB, SECOND_JOB],
      });

      getSaveButton().click();

      assertRequestBodyIncludes("@editJob", {
        price: 275,
      });

      assertDialogClosed();

      getJob(FIRST_JOB.id).should("contain.text", "£275");

      getJob(SECOND_JOB.id).should("contain.text", "£150");

      getJobs().should("have.length", 2);
    });

    it("does not update the job when editing is cancelled", () => {
      mountWithJobs();

      openEditDialog();

      changeJobPrice(275);

      getCancelButton().click();

      assertDialogClosed();

      getJob(FIRST_JOB.id)
        .should("contain.text", "£100")
        .and("not.contain.text", "£275");
    });

    it("keeps the edit modal open when updating fails", () => {
      mockEditJob({
        statusCode: 500,
      });

      mountWithJobs();

      openEditDialog();

      changeJobPrice(275);

      getSaveButton().click();

      cy.wait("@editJob");

      getDialog().findByRole("alert").should("contain.text", "Internal error");

      getJob(FIRST_JOB.id).should("contain.text", "£100");
    });
  });

  // Job deletion

  describe("Job deletion", () => {
    it("opens the delete confirmation dialog", () => {
      mountWithJobs();

      openDeleteDialog();

      getAgreeButton().should("be.enabled");

      getCancelButton().should("be.enabled");
    });

    it("cancels deletion without removing the job", () => {
      mountWithJobs();

      openDeleteDialog();

      getCancelButton().click();

      assertDialogClosed();

      getJob(FIRST_JOB.id).should("be.visible");

      getJobs().should("have.length", 2);
    });

    it("deletes the selected job and refreshes the table", () => {
      mockDeleteJob();

      mountWithJobs();

      openDeleteDialog();

      mockJobs({
        jobs: [SECOND_JOB],
      });

      getAgreeButton().click();

      cy.wait("@deleteJob");

      assertDialogClosed();

      getJob(FIRST_JOB.id).should("not.exist");

      getJob(SECOND_JOB.id).should("be.visible");
    });

    it("shows the empty state after deleting the last job", () => {
      mockJobs({
        jobs: [FIRST_JOB],
      });

      mockDeleteJob();

      mountComponent();

      cy.wait("@getJobs");

      openDeleteDialog();

      mockJobs({
        jobs: [],
      });

      getAgreeButton().click();

      cy.wait("@deleteJob");

      assertDialogClosed();

      cy.findByText("No jobs found").should("be.visible");
    });

    it("disables confirmation actions during deletion", () => {
      mockDeleteJob(FIRST_JOB.id, {
        delay: 1500,
      });

      mountWithJobs();

      openDeleteDialog();

      mockJobs({
        jobs: [SECOND_JOB],
      });

      getAgreeButton().click();

      getAgreeButton().should("be.disabled");

      getCancelButton().should("be.disabled");

      cy.wait("@deleteJob");

      assertDialogClosed();
    });

    it("does not close the dialog with Escape during deletion", () => {
      mockDeleteJob(FIRST_JOB.id, {
        delay: 1500,
      });

      mountWithJobs();

      openDeleteDialog();

      mockJobs({
        jobs: [SECOND_JOB],
      });

      getAgreeButton().click();

      getCancelButton().should("be.disabled");

      cy.get("body").type("{esc}");

      getDialog().should("be.visible");

      cy.wait("@deleteJob");

      assertDialogClosed();
    });

    it("shows an error when deletion fails", () => {
      mockDeleteJob(FIRST_JOB.id, {
        statusCode: 500,
      });

      mountWithJobs();

      openDeleteDialog();

      getAgreeButton().click();

      cy.wait("@deleteJob");

      getDialog()
        .findByRole("alert")
        .should("contain.text", "The Job could not be deleted");

      getJob(FIRST_JOB.id).should("exist");
    });

    it("allows retrying a failed deletion", () => {
      mockDeleteJob(FIRST_JOB.id, {
        statusCode: 500,
      });

      mountWithJobs();

      openDeleteDialog();

      getAgreeButton().click();

      cy.wait("@deleteJob");

      getDialog().findByRole("alert").should("be.visible");

      mockDeleteJob();

      mockJobs({
        jobs: [SECOND_JOB],
      });

      getDialog()
        .findByRole("button", {
          name: /^retry$/i,
        })
        .click();

      cy.wait("@deleteJob");

      assertDialogClosed();

      getJob(FIRST_JOB.id).should("not.exist");
    });

    it("clears a previous deletion error when reopening the dialog", () => {
      mockDeleteJob(FIRST_JOB.id, {
        statusCode: 500,
      });

      mountWithJobs();

      openDeleteDialog();

      getAgreeButton().click();

      cy.wait("@deleteJob");

      getDialog().findByRole("alert").should("be.visible");

      getCancelButton().click();

      assertDialogClosed();

      openDeleteDialog();

      getDialog().findByRole("alert").should("not.exist");

      getAgreeButton().should("be.enabled");
    });
  });

  // Filters

  describe("Filters", () => {
    it("renders the available filter controls", () => {
      mountWithJobs();

      openFilters();

      getMinPrice().should("be.visible");

      getMaxPrice().should("be.visible");

      cy.findByRole("combobox", {
        name: /^assigned to$/i,
      }).should("be.visible");

      cy.findByRole("combobox", {
        name: /^job type$/i,
      }).should("be.visible");

      cy.findByRole("combobox", {
        name: /^address$/i,
      }).should("be.visible");

      cy.findByRole("button", {
        name: /^clear filters$/i,
      }).should("be.visible");
    });

    it("filters jobs by minimum price", () => {
      mockFilteredJobs(
        {
          minPrice: "125",
        },
        [SECOND_JOB]
      );

      mountWithJobs();

      openFilters();

      getMinPrice().type("125");

      cy.wait("@getFilteredJobs");

      getJob(FIRST_JOB.id).should("not.exist");

      getJob(SECOND_JOB.id).should("be.visible");
    });

    it("filters jobs by maximum price", () => {
      mockFilteredJobs(
        {
          maxPrice: "125",
        },
        [FIRST_JOB]
      );

      mountWithJobs();

      openFilters();

      getMaxPrice().type("125");

      cy.wait("@getFilteredJobs");

      getJob(FIRST_JOB.id).should("be.visible");

      getJob(SECOND_JOB.id).should("not.exist");
    });

    it("accepts zero as an active price filter", () => {
      mockFilteredJobs(
        {
          maxPrice: "0",
        },
        [
          {
            ...FIRST_JOB,
            price: 0,
          },
        ]
      );

      mountWithJobs();

      openFilters();

      getMaxPrice().type("0");

      cy.wait("@getFilteredJobs");

      cy.get('[aria-label="1 active filters"]').should("exist");

      getJob(FIRST_JOB.id).should("contain.text", "£0");
    });

    it("removes a price filter when its input is cleared", () => {
      mockFilteredJobs(
        {
          minPrice: "125",
        },
        [SECOND_JOB]
      );

      mountWithJobs();

      openFilters();

      getMinPrice().type("125");

      cy.wait("@getFilteredJobs");

      getJob(FIRST_JOB.id).should("not.exist");

      getMinPrice().clear();

      getJobs().should("have.length", 2);

      getMinPrice().should("have.value", "");

      cy.get('[aria-label="1 active filters"]').should("not.exist");
    });

    it("filters jobs by assigned user", () => {
      mockFilteredJobs(
        {
          assignedTo: USER_ID,
        },
        [FIRST_JOB]
      );

      mountWithJobs();

      openFilters();

      cy.findByRole("combobox", {
        name: /^assigned to$/i,
      }).click();

      cy.findByRole("option", {
        name: "John Smith",
      }).click();

      cy.wait("@getFilteredJobs");

      getJobs().should("have.length", 1);

      getJob(FIRST_JOB.id).should("be.visible");
    });

    it("filters jobs by job type", () => {
      mockFilteredJobs(
        {
          jobTypeId: JOB_TYPE_ID,
        },
        [FIRST_JOB]
      );

      mountWithJobs();

      openFilters();

      cy.findByRole("combobox", {
        name: /^job type$/i,
      }).click();

      cy.findByRole("option", {
        name: "Window Cleaning",
      }).click();

      cy.wait("@getFilteredJobs");

      getJobs().should("have.length", 1);

      getJob(FIRST_JOB.id).should("be.visible");
    });

    it("filters jobs by customer address", () => {
      mockFilteredJobs(
        {
          addressId: ADDRESS_ID,
        },
        [FIRST_JOB]
      );

      mountWithJobs();

      openFilters();

      cy.findByRole("combobox", {
        name: /^address$/i,
      }).click();

      cy.findByRole("option", {
        name: "Home",
      }).click();

      cy.wait("@getFilteredJobs");

      getJobs().should("have.length", 1);

      getJob(FIRST_JOB.id).should("be.visible");
    });

    it("clears all active filters", () => {
      mockFilteredJobs(
        {
          minPrice: "125",
        },
        [SECOND_JOB]
      );

      mountWithJobs();

      openFilters();

      getMinPrice().type("125");

      cy.wait("@getFilteredJobs");

      getJobs().should("have.length", 1);

      cy.findByRole("button", {
        name: /^clear filters$/i,
      }).click();

      getMinPrice().should("have.value", "");

      getMaxPrice().should("have.value", "");

      getJobs().should("have.length", 2);

      cy.get('[aria-label="1 active filters"]').should("not.exist");
    });

    it("resets filters from the no-results state", () => {
      mockFilteredJobs(
        {
          minPrice: "999",
        },
        []
      );

      mountWithJobs();

      openFilters();

      getMinPrice().type("999");

      cy.wait("@getFilteredJobs");

      cy.findByRole("button", {
        name: /^reset filters$/i,
      }).click();

      getJobs().should("have.length", 2);

      getMinPrice().should("have.value", "");
    });

    it("debounces consecutive price changes", () => {
      mockFilteredJobs(
        {
          minPrice: "125",
        },
        [SECOND_JOB]
      );

      mountWithJobs();

      openFilters();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("125", {
        delay: 0,
      });

      cy.tick(399);

      assertNoRequests("@getFilteredJobs");

      cy.tick(1);

      cy.wait("@getFilteredJobs").then(({ request }) => {
        expect(request.query.minPrice).to.equal("125");
      });

      assertRequestCount("@getFilteredJobs", 1);
    });

    it("cancels pending filter changes when Clear filters is clicked", () => {
      mockFilteredJobs(
        {
          minPrice: "999",
        },
        []
      );

      mountWithJobs();

      openFilters();

      cy.clock(Date.now(), ["setTimeout", "clearTimeout"]);

      getMinPrice().type("999", {
        delay: 0,
      });

      cy.tick(200);

      cy.findByRole("button", {
        name: /^clear filters$/i,
      }).click();

      cy.tick(500);

      getMinPrice().should("have.value", "");

      getJobs().should("have.length", 2);

      assertNoRequests("@getFilteredJobs");
    });
  });

  // Pagination

  describe("Pagination", () => {
    it("shows Load more when a next token exists", () => {
      mountPaginatedJobs();

      getLoadMoreButton().should("be.visible");
    });

    it("hides Load more when there are no additional pages", () => {
      mountWithJobs();

      getLoadMoreButton().should("not.exist");
    });

    it("loads the next page and preserves existing jobs", () => {
      mountPaginatedJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage");

      getJobs().should("have.length", 3);

      assertJobOrder([SECOND_JOB.id, FIRST_JOB.id, THIRD_JOB.id]);

      getLoadMoreButton().should("not.exist");
    });

    it("sends the correct pagination token and order", () => {
      mountPaginatedJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage").then(({ request }) => {
        expect(request.query.nextToken).to.equal(NEXT_TOKEN);

        expect(request.query.order).to.equal("desc");
      });
    });

    it("disables Load more while another page is loading", () => {
      mockJobs({
        nextToken: NEXT_TOKEN,
      });

      mockNextPage([THIRD_JOB], {
        delay: 1500,
      });

      mountWithJobs();

      getLoadMoreButton().click();

      cy.findByRole("button", {
        name: /^loading\.\.\.$/i,
      }).should("be.disabled");

      getJobs().should("have.length", 2);

      cy.wait("@getNextPage");

      getJobs().should("have.length", 3);
    });

    it("loads three consecutive pages", () => {
      mockJobs({
        nextToken: NEXT_TOKEN,
      });

      mockNextPage([THIRD_JOB], {
        nextToken: LAST_TOKEN,
      });

      mockLastPage();

      mountWithJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage");

      getJobs().should("have.length", 3);

      getLoadMoreButton().click();

      cy.wait("@getLastPage");

      getJobs().should("have.length", 4);

      getLoadMoreButton().should("not.exist");
    });

    it("prevents duplicate jobs across pages", () => {
      mockJobs({
        nextToken: NEXT_TOKEN,
      });

      mockNextPage([FIRST_JOB, THIRD_JOB]);

      mountWithJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage");

      getJobs().should("have.length", 3);

      getJob(FIRST_JOB.id).should("have.length", 1);
    });

    it("resets pagination when filters change", () => {
      mountPaginatedJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage");

      getJobs().should("have.length", 3);

      mockFilteredJobs(
        {
          minPrice: "125",
        },
        [SECOND_JOB]
      );

      openFilters();

      getMinPrice().type("125");

      cy.wait("@getFilteredJobs").then(({ request }) => {
        expect(request.query.nextToken).to.equal(undefined);
      });

      getJobs().should("have.length", 1);

      getJob(SECOND_JOB.id).should("be.visible");

      getLoadMoreButton().should("not.exist");
    });
  });

  // Loading and errors

  describe("Loading and errors", () => {
    it("shows the initial loading indicator", () => {
      mockJobs({
        delay: 1500,
      });

      mountComponent();

      assertLoading(/^loading jobs$/i);

      cy.findByText("No jobs found").should("not.exist");

      cy.wait("@getJobs");

      getJobs().should("have.length", 2);

      assertNotLoading(/^loading jobs$/i);
    });

    it("shows an error when the initial request fails", () => {
      mockJobs({
        statusCode: 500,
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByRole("alert").should("contain.text", "Internal error");

      cy.findByRole("button", {
        name: /^retry$/i,
      }).should("be.enabled");
    });

    it("shows an error when the customer does not exist", () => {
      mockJobs({
        statusCode: 404,
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByRole("alert").should(
        "contain.text",
        "This customer does not exist"
      );
    });

    it("handles malformed API responses", () => {
      mockJobs({
        body: {
          jobs: "invalid-response",
        },
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByRole("alert").should("contain.text", "Internal error");

      cy.findByRole("table").should("not.exist");
    });

    it("recovers from a failed initial request", () => {
      mockJobs({
        statusCode: 500,
      });

      mountComponent();

      cy.wait("@getJobs");

      cy.findByRole("alert").should("be.visible");

      mockJobs();

      cy.findByRole("button", {
        name: /^retry$/i,
      }).click();

      cy.wait("@getJobs");

      getJobs().should("have.length", 2);

      cy.findByRole("alert").should("not.exist");
    });

    it("preserves existing jobs when loading the next page fails", () => {
      mockJobs({
        nextToken: NEXT_TOKEN,
      });

      mockNextPage([], {
        statusCode: 500,
      });

      mountWithJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage");

      cy.findByText("Could not refresh or load additional jobs.").should(
        "be.visible"
      );

      getJobs().should("have.length", 2);
    });

    it("retries a failed pagination request", () => {
      mockJobs({
        nextToken: NEXT_TOKEN,
      });

      mockNextPage([], {
        statusCode: 500,
      });

      mountWithJobs();

      getLoadMoreButton().click();

      cy.wait("@getNextPage");

      cy.findByText("Could not refresh or load additional jobs.").should(
        "be.visible"
      );

      mockNextPage([THIRD_JOB]);

      cy.findByRole("button", {
        name: /^retry$/i,
      }).click();

      cy.wait("@getNextPage");

      getJobs().should("have.length", 3);

      cy.findByText("Could not refresh or load additional jobs.").should(
        "not.exist"
      );
    });
  });

  // URL parameters

  describe("URL parameters", () => {
    it("highlights the job selected through the URL", () => {
      mountWithJobs({
        selectedJobId: FIRST_JOB.id,
      });

      getJob(FIRST_JOB.id).should("have.attr", "data-selected", "true");

      getJob(SECOND_JOB.id).should("have.attr", "data-selected", "false");
    });

    it("does not highlight jobs when the URL contains an unknown ID", () => {
      mountWithJobs({
        selectedJobId: "unknown-job",
      });

      cy.get('[data-job-id][data-selected="true"]').should("not.exist");
    });

    it("generates the correct link to the job details", () => {
      mountWithJobs();

      getJob(FIRST_JOB.id)
        .findByRole("link")
        .should(
          "have.attr",
          "href",
          `/admin/customers/${CUSTOMER_SLUG}/jobs/${FIRST_JOB.id}`
        );
    });
  });
});
