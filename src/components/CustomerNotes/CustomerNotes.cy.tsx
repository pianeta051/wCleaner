import { CustomerNotes } from "./CustomerNotes";
import { createTestCustomer } from "../../../cypress/fixtures/customers";
import { setupApiMocks, mockApi } from "../../../cypress/support/api";

const favourite = {
  id: "a",
  title: "Access",
  content: "Use gate",
  isFavourite: true,
  timestamp: 1,
};
const recent = {
  id: "b",
  title: "Schedule",
  content: "Morning",
  isFavourite: false,
  timestamp: 2,
};
const customer = createTestCustomer({ notes: [recent, favourite] });
const pathname = "/customers/" + customer.id + "/note";

describe("Customer notes", () => {
  beforeEach(() => setupApiMocks());

  it("prioritizes favourites and updates only the selected flag", () => {
    mockApi({
      method: "PUT",
      pathname: pathname + "/a",
      alias: "toggle",
      body: {},
    });
    cy.mountWithProviders(<CustomerNotes customer={customer} />);
    cy.findAllByText(/^(Access|Schedule)$/)
      .first()
      .should("have.text", "Access");
    cy.get('[data-testid="StarIcon"]').closest("button").click();
    cy.wait("@toggle").its("request.body").should("include", {
      title: favourite.title,
      content: favourite.content,
      isFavourite: false,
    });
  });

  it("keeps notes readable but hides editing and favouriting from non-owners", () => {
    cy.mountWithProviders(<CustomerNotes customer={customer} />, {
      isAdmin: false,
    });
    cy.findByText("Access").click();
    cy.findByText("Use gate").should("be.visible");
    cy.get('[data-testid="EditIcon"], [data-testid="DeleteIcon"]').should(
      "not.exist"
    );
    cy.get('[data-testid="StarIcon"]')
      .closest("button")
      .should("not.have.class", "MuiIconButton-root");
    cy.findByText("Add note").click();
    cy.findByRole("checkbox", { name: "Add to favourites" }).should(
      "not.exist"
    );
    cy.findByText("Cancel").click();
    cy.findByText("New Note").should("not.exist");
  });

  it("validates both required fields before creating a favourite", () => {
    mockApi({ method: "POST", pathname, alias: "create", body: {} });
    cy.mountWithProviders(<CustomerNotes customer={customer} />);
    cy.findByText("Add note").click();
    cy.findByText("Save").click();
    cy.findByText("Title is required").should("exist");
    cy.findByText("Content is required").should("exist");
    cy.findByLabelText(/^title/i).type("Reminder");
    cy.findByLabelText(/^content/i).type("Ring bell");
    cy.findByRole("checkbox", { name: "Add to favourites" }).check();
    cy.findByText("Save").click();
    cy.wait("@create").its("request.body").should("deep.equal", {
      title: "Reminder",
      content: "Ring bell",
      isFavourite: true,
    });
    cy.findByText("New Note").should("not.exist");
  });
});
