import { Route, Routes, useLocation } from "react-router-dom";

import { BillingLayout } from "./BillingLayout";
import { BillingJobs } from "../../../pages/admin/Billing/BillingJobs";
import type { BillingSummary } from "../../../types/types";
import { FIRST_JOB, SECOND_JOB } from "../../../../cypress/fixtures/jobs";
import {
  mockApi,
  mockJobTypes,
  setupApiMocks,
} from "../../../../cypress/support/api";
import {
  clearDate,
  getDateField,
  setDate,
} from "../../../../cypress/support/ui";

const path = "/admin/billing";
const february = "?start=01-02-2024&end=29-02-2024&mode=range";
const button = (name: string) => cy.findByRole("button", { name });
const month = () => cy.get('input[type="month"]');

// MemoryRouter does not update the browser address bar.
const LocationProbe = () => {
  const { pathname, search, hash } = useLocation();
  return (
    <output hidden data-cy="location">
      {pathname + search + hash}
    </output>
  );
};

const mountBilling = (search = "") =>
  cy.mountWithProviders(
    <>
      <LocationProbe />
      <Routes>
        <Route path={path} element={<BillingLayout />}>
          <Route path="all" element={<BillingJobs filter="all" />} />
          <Route path="paid" element={<BillingJobs filter="paid" />} />
          <Route path="unpaid" element={<BillingJobs filter="unpaid" />} />
        </Route>
      </Routes>
    </>,
    {
      initialEntries: [path + search],
      auth: {
        user: {
          username: "test-admin",
          userId: "test-admin",
          groups: ["Admin"],
        },
      },
    }
  );

const assertPeriod = (
  start: string,
  end: string,
  mode: "month" | "range",
  filter?: "all" | "paid" | "unpaid"
) => {
  cy.get('[data-cy="location"]').should(($location) => {
    const url = new URL($location.text(), "https://wcleaner.test");
    expect(url.pathname).to.equal(filter ? path + "/" + filter : path);
    expect(url.hash).to.equal(filter ? "#" + filter + "-jobs" : "");
    expect(Object.fromEntries(url.searchParams)).to.deep.equal({
      start,
      end,
      mode,
    });
  });
  button(mode === "month" ? "Month" : "Date Range").should(
    "have.attr",
    "aria-pressed",
    "true"
  );
};

const summary = (paid: number, unpaid: number): BillingSummary => {
  const totals = {
    revenuePence: (paid + unpaid) * 100,
    collectedPence: paid * 100,
    outstandingPence: unpaid * 100,
    workerEarningsPence: paid * 20,
    netEarningsPence: paid * 80,
  };
  return {
    totalPaidJobs: paid,
    totalUnpaidJobs: unpaid,
    financialSummary: {
      ...totals,
      workers: paid
        ? [{ ...totals, userSub: "worker-1", name: "Test Worker" }]
        : [],
    },
  };
};

const mockSummary = (
  alias: string,
  start: string,
  end: string,
  body = summary(0, 0)
) =>
  mockApi({
    alias,
    pathname: "/billing/summary",
    query: { start: start + " 00:00", end: end + " 23:59" },
    body,
  });

const selectBillingDate = (label: RegExp, date: string) => {
  setDate(label, date);
  // Wait for the closing animation before opening another picker.
  cy.get(".MuiPickersCalendarHeader-switchViewButton").should("not.exist");
};

const assertDay = (label: RegExp, day: number) =>
  getDateField(label)
    .findByRole("spinbutton", { name: /day/i })
    .should("have.attr", "aria-valuenow", String(day));

describe("Billing period", () => {
  beforeEach(() => {
    setupApiMocks();
    cy.clock(new Date(2024, 1, 15, 12).getTime(), ["Date"]);
    mockSummary("february", "2024-02-01", "2024-02-29", summary(80, 20));
  });

  it("defaults to the current leap month and applies a native month change immediately", () => {
    mockSummary("april", "2023-04-01", "2023-04-30");
    mountBilling();
    cy.wait("@february");
    assertPeriod("01-02-2024", "29-02-2024", "month");
    month().should("have.value", "2024-02").type("2023-04");
    cy.wait("@april");
    assertPeriod("01-04-2023", "30-04-2023", "month");
    cy.findByText("No completed jobs for this period").should("be.visible");
    cy.findByText("No completed jobs during the selected period.").should(
      "exist"
    );
    cy.findByText("Test Worker").should("not.exist");
  });

  it("keeps drafts local and updates the chart, cards and earnings together across years", () => {
    mountBilling();
    cy.wait("@february");
    button("Date Range").click();
    selectBillingDate(/^from/i, "28/12/2023");
    selectBillingDate(/^to/i, "03/01/2024");
    assertPeriod("01-02-2024", "29-02-2024", "range");
    cy.findByText("Paid (80.0%)").should("exist");
    cy.get("@february.all").should("have.length", 1);

    // Only the applied range may request this response.
    mockSummary("newYear", "2023-12-28", "2024-01-03", summary(90, 30));
    button("Apply").should("be.enabled").click();
    cy.wait("@newYear");
    assertPeriod("28-12-2023", "03-01-2024", "range");
    cy.findByText("Paid (75.0%)").should("exist");
    cy.findByText("Unpaid (25.0%)").should("exist");
    cy.findByText("Payment Summary")
      .parent()
      .within(() => {
        cy.findByText("Total").parent().should("contain.text", "£120.00");
      });
    cy.findByText("Total (All Jobs)")
      .parent()
      .should("contain.text", "£120.00");
    cy.findByText("Paid").parent().should("contain.text", "£90.00");
    cy.findByRole("link", { name: /unpaid/i }).should("contain.text", "£30.00");
    cy.findByText("Net Earnings").parent().should("contain.text", "£72.00");
    cy.findByText("Test Worker").closest("tr").should("contain.text", "£18.00");
  });

  it("blocks incomplete and reversed dates, then accepts a single leap day", () => {
    mountBilling(february);
    cy.wait("@february");
    clearDate(/^to/i);
    button("Apply").should("be.disabled");
    selectBillingDate(/^to/i, "15/02/2024");
    selectBillingDate(/^from/i, "29/02/2024");
    cy.findByText("To must be on or after From.").should("be.visible");
    button("Apply").should("be.disabled");
    assertPeriod("01-02-2024", "29-02-2024", "range");
    selectBillingDate(/^to/i, "29/02/2024");
    cy.findByText("To must be on or after From.").should("not.exist");
    mockSummary("leapDay", "2024-02-29", "2024-02-29");
    button("Apply").should("be.enabled").click();
    cy.wait("@leapDay");
    assertPeriod("29-02-2024", "29-02-2024", "range");
  });

  it("restores a full month in range mode from the saved URL", () => {
    mountBilling(february);
    cy.wait("@february");
    assertPeriod("01-02-2024", "29-02-2024", "range");
    month().should("not.exist");
    assertDay(/^from/i, 1);
    assertDay(/^to/i, 29);
    button("Month").click();
    month().should("have.value", "2024-02");
    assertPeriod("01-02-2024", "29-02-2024", "month");
  });

  it("opens a legacy range in Unpaid Jobs and refreshes both queries on month switch", () => {
    mockSummary("winter", "2023-12-28", "2024-01-03");
    mockSummary("december", "2023-12-01", "2023-12-31");
    mockApi({ alias: "jobs", pathname: "/jobs", body: { jobs: [] } });
    mountBilling("?start=28-12-2023&end=03-01-2024");
    cy.wait("@winter");
    assertDay(/^from/i, 28);
    assertDay(/^to/i, 3);
    cy.findByRole("link", { name: /unpaid/i }).click();
    cy.wait("@jobs").its("request.query").should("include", {
      start: "2023-12-28",
      end: "2024-01-03",
      isPaid: "false",
    });
    assertPeriod("28-12-2023", "03-01-2024", "range", "unpaid");
    cy.findByText("No unpaid jobs in this date range.").should("exist");
    button("Month").click();
    cy.wait("@december");
    cy.wait("@jobs").its("request.query").should("include", {
      start: "2023-12-01",
      end: "2023-12-31",
      isPaid: "false",
    });
    month().should("have.value", "2023-12");
  });

  describe("Job lists", () => {
    const paid = { ...SECOND_JOB, date: "2024-02-20", address: "Cash Street" };
    const unpaid = {
      ...FIRST_JOB,
      date: "2024-02-19",
      address: "Balance Road",
    };
    const cards = [
      { filter: "all", link: /^total/i, heading: "All Jobs" },
      { filter: "paid", link: /^paid/i, heading: "Paid Jobs" },
      { filter: "unpaid", link: /^unpaid/i, heading: "Unpaid Jobs" },
    ] as const;

    beforeEach(() => {
      mockJobTypes();
    });

    it("switches filters on mixed pages without changing the applied range", () => {
      mockApi({
        alias: "jobs",
        pathname: "/jobs",
        body: { jobs: [paid, unpaid] },
      });
      mountBilling(february);
      cy.wait("@february");

      cards.forEach(({ filter, link, heading }) => {
        cy.findByRole("link", { name: link }).click();
        cy.wait("@jobs")
          .its("request.query")
          .should((query) => {
            expect(query).to.include({
              start: "2024-02-01",
              end: "2024-02-29",
              order: "desc",
            });
            if (filter === "all") {
              expect(query).not.to.have.property("isPaid");
            } else {
              expect(query).to.have.property(
                "isPaid",
                String(filter === "paid")
              );
            }
          });
        assertPeriod("01-02-2024", "29-02-2024", "range", filter);
        cy.get('section[id$="-jobs"]').should("have.length", 1);
        cy.findByRole("region", { name: heading }).within(() => {
          cy.findByText(/Cash Street/).should(
            filter === "unpaid" ? "not.exist" : "exist"
          );
          cy.findByText(/Balance Road/).should(
            filter === "paid" ? "not.exist" : "exist"
          );
        });
      });
    });

    it("keeps pagination available when the first page has no paid matches", () => {
      mockApi({
        alias: "firstPage",
        pathname: "/jobs",
        query: { isPaid: "true" },
        body: { jobs: [unpaid], nextToken: "page-two" },
      });
      mockApi({
        alias: "secondPage",
        pathname: "/jobs",
        query: { isPaid: "true", nextToken: "page-two" },
        body: { jobs: [paid] },
      });
      mountBilling("/paid" + february + "#paid-jobs");
      cy.wait("@firstPage");
      cy.findByText("No paid jobs found yet.").should("exist");
      button("Load more").click();
      cy.wait("@secondPage");
      cy.findByText(/Cash Street/).should("exist");
      cy.findByText(/Balance Road/).should("not.exist");
      button("Load more").should("not.exist");
    });

    cards.forEach(({ filter, link, heading }) => {
      it("scrolls to " + heading + " on mobile even on a repeat click", () => {
        cy.viewport(375, 667);
        mockApi({ alias: "jobs", pathname: "/jobs", body: { jobs: [] } });
        mountBilling(february);
        cy.wait("@february");
        const openList = () => {
          cy.findByRole("link", { name: link }).click();
          cy.findByRole("heading", { name: heading }).should(($heading) => {
            const rect = $heading[0].getBoundingClientRect();
            expect(rect.top).to.be.gte(0);
            expect(rect.bottom).to.be.lte(667);
          });
        };
        openList();
        const label = filter === "all" ? "jobs" : filter + " jobs";
        cy.findByText("No " + label + " in this date range.").should("exist");
        cy.scrollTo("top");
        openList();
      });
    });

    it("does not request smooth scrolling on desktop", () => {
      cy.viewport(1280, 900);
      mockApi({ alias: "jobs", pathname: "/jobs", body: { jobs: [] } });
      mountBilling(february);
      cy.wait("@february");
      cy.window().then((win) => {
        cy.spy(win.HTMLElement.prototype, "scrollIntoView").as("scroll");
      });
      cy.findByRole("link", { name: /^paid/i }).click();
      cy.findByText("No paid jobs in this date range.").should("exist");
      cy.get("@scroll").should("not.have.been.calledWith", {
        behavior: "smooth",
        block: "start",
      });
    });
  });

  [
    "?start=31-02-2024&end=01-03-2024",
    "?start=20-01-2024&end=19-01-2024&mode=range",
    "?start=01-12-2023",
    "?start=2024-01-01&end=2024-01-31",
  ].forEach((search) => {
    it("normalizes invalid URL dates before querying: " + search, () => {
      mountBilling(search);
      cy.wait("@february");
      assertPeriod("01-02-2024", "29-02-2024", "month");
      month().should("have.value", "2024-02");
    });
  });

  it("keeps a failed period selectable and recovers when the month changes", () => {
    mockApi({
      alias: "failedMonth",
      pathname: "/billing/summary",
      query: { start: "2024-01-01 00:00", end: "2024-01-31 23:59" },
      statusCode: 500,
      body: { error: "Billing unavailable" },
    });
    mountBilling("?start=01-01-2024&end=31-01-2024&mode=month");
    cy.wait("@failedMonth");
    cy.findByText("Unable to load earnings.").should("exist");
    assertPeriod("01-01-2024", "31-01-2024", "month");
    month().type("2024-02");
    cy.wait("@february");
    cy.findByText("Test Worker").should("exist");
    cy.findByText("Unable to load earnings.").should("not.exist");
    assertPeriod("01-02-2024", "29-02-2024", "month");
  });

  it("stacks the controls on a phone and aligns them on a desktop", () => {
    cy.viewport(375, 812);
    mountBilling(february);
    cy.wait("@february");
    getDateField(/^from/i).as("fromField");
    getDateField(/^to/i).as("toField");
    button("Apply").as("applyButton");
    cy.get("@fromField").then(($from) => {
      cy.get("@toField").then(($to) => {
        const from = $from[0].getBoundingClientRect();
        const to = $to[0].getBoundingClientRect();
        expect(to.top).to.be.gte(from.bottom);
        cy.get("@applyButton").should(($button) => {
          const apply = $button[0].getBoundingClientRect();
          expect(apply.top).to.be.gte(to.bottom);
          for (const rect of [from, to, apply]) {
            expect(rect.left).to.be.gte(0);
            expect(rect.right).to.be.lte(375);
          }
        });
      });
    });
    cy.viewport(1280, 900);
    cy.get("@fromField").then(($from) => {
      cy.get("@toField").should(($to) => {
        const from = $from[0].getBoundingClientRect();
        const to = $to[0].getBoundingClientRect();
        expect(to.left).to.be.gte(from.right);
        expect(to.top).to.be.closeTo(from.top, 1);
      });
    });
  });
});
