import { useState } from "react";
import { Navigate, Views, type View } from "react-big-calendar";
import { JobCalendarToolbar } from "./JobCalendarToolbar";

const button = (name: string | RegExp) => cy.findByRole("button", { name });
const mountToolbar = (initialDate: Date, initialView: View) => {
  const navigate = cy.stub().as("navigate");
  const changeView = cy.stub().as("changeView");
  const changeDate = cy.stub().as("changeDate");
  const Toolbar = () => {
    const [date, setDate] = useState(initialDate);
    const [view, setView] = useState(initialView);
    return (
      <JobCalendarToolbar
        date={date}
        view={view}
        label="Selected period"
        views={[Views.DAY, Views.WEEK, Views.MONTH]}
        onNavigate={navigate}
        onView={(next) => {
          changeView(next);
          setView(next);
        }}
        onDateChange={(next) => {
          changeDate(next);
          setDate(next);
        }}
      />
    );
  };
  cy.mountWithProviders(<Toolbar />);
};

describe("Calendar toolbar and date selectors", () => {
  it("normalizes month ends and preserves February across leap-year boundaries", () => {
    mountToolbar(new Date(2024, 0, 31, 15), Views.MONTH);
    button("January 2024").should("have.attr", "aria-pressed", "true");
    button("February 2024").click();
    cy.get("@changeDate").should(
      "have.been.calledWithExactly",
      new Date(2024, 1, 1)
    );
    button("Next year").click();
    button("February 2025").should("have.attr", "aria-pressed", "true");
    button("Previous year").click();
    button("February 2024").should("have.attr", "aria-pressed", "true");
    cy.get("@navigate").should("not.have.been.called");
  });

  it("keeps a Monday to Sunday week across New Year and switches views without losing selection", () => {
    cy.viewport(375, 812);
    mountToolbar(new Date(2025, 0, 1, 12), Views.DAY);
    button("Wednesday 1 January 2025").should(
      "have.attr",
      "aria-pressed",
      "true"
    );
    button("Monday 30 December 2024").click();
    button("Sunday 5 January 2025").should(
      "have.attr",
      "aria-pressed",
      "false"
    );
    button(/^day$/i).click();
    cy.get("@changeView").should("not.have.been.called");
    button(/^month$/i).click();
    button("December 2024").should("have.attr", "aria-pressed", "true");
    button("Monday 30 December 2024").should("not.exist");
    button(/^week$/i).click();
    button("December 2024").should("not.exist");
    cy.get("@changeView").should("have.been.calledTwice");
  });

  it("sends relative navigation in order without changing the date directly", () => {
    mountToolbar(new Date(2024, 1, 29), Views.WEEK);
    ["Previous", "Today", "Next"].forEach((label) => button(label).click());
    cy.get("@navigate")
      .its("args")
      .should("deep.equal", [
        [Navigate.PREVIOUS],
        [Navigate.TODAY],
        [Navigate.NEXT],
      ]);
    cy.get("@changeDate").should("not.have.been.called");
  });
});
