import { Route, Routes, useLocation } from "react-router-dom";
import { FIRST_JOB, SECOND_JOB } from "../../../cypress/fixtures/jobs";
import { JobsList } from "./JobsList";

const Destination = () => <p>{useLocation().pathname}</p>;

describe("JobsList", () => {
  it("shows a warning instead of navigation when empty", () => {
    cy.mountWithProviders(<JobsList jobs={[]} />);
    cy.findByRole("alert").should("have.text", "There are no jobs");
    cy.findByRole("button").should("not.exist");
  });

  it("keeps assigned and unassigned rows distinct and opens the selected id", () => {
    cy.mountWithProviders(
      <Routes>
        <Route
          path="/"
          element={
            <JobsList
              jobs={[FIRST_JOB, { ...SECOND_JOB, assignedTo: undefined }]}
            />
          }
        />
        <Route path="/jobs/:id" element={<Destination />} />
      </Routes>
    );
    cy.findAllByRole("button")
      .should("have.length", 2)
      .first()
      .should("contain.text", "John Smith - john@example.com")
      .and("contain.text", "2025-06-15 09:00 - 11:00");
    cy.findByRole("button", { name: /2025-06-16 12:00 - 13:00/ })
      .should("not.contain.text", "@")
      .click();
    cy.findByText("/jobs/" + SECOND_JOB.id).should("exist");
  });
});
