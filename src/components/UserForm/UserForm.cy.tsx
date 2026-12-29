import { UserForm } from "./UserForm";

describe("UserForm", () => {
  it("calls onSubmit when saving a new user with zero commission by default", () => {
    cy.mount(<UserForm onSubmit={cy.spy().as("submitHandler")} />);
    cy.findByLabelText("Email *").type("carlos@h.com");
    cy.findByLabelText("Password *").type("password");
    cy.findByRole("button", { name: "SAVE" }).click();
    cy.get("@submitHandler").should("have.been.calledWith", {
      email: "carlos@h.com",
      password: "password",
      name: "carlos",
      color: "#f44336",
      commissionPercentage: 0,
    });
  });

  it("calls onSubmit when pressing Enter in a text input", () => {
    cy.mount(<UserForm onSubmit={cy.spy().as("submitHandler")} />);
    cy.findByLabelText("Email *").type("carlos@h.com");
    cy.findByLabelText("Password *").type("password{enter}");
    cy.get("@submitHandler").should("have.been.calledWith", {
      email: "carlos@h.com",
      password: "password",
      name: "carlos",
      color: "#f44336",
      commissionPercentage: 0,
    });
  });

  it("disables saving while loading", () => {
    cy.mount(
      <UserForm
        loading={true}
        onSubmit={function (): void {
          throw new Error("Function not implemented.");
        }}
      />
    );
    cy.findByRole("button", { name: "SAVING..." }).should("be.disabled");
  });

  it("shows a save button when loading is false", () => {
    cy.mount(
      <UserForm
        loading={false}
        onSubmit={function (): void {
          throw new Error("Function not implemented.");
        }}
      />
    );
    cy.findByRole("button", { name: "SAVE" });
  });

  it("shows a save button when loading is undefined", () => {
    cy.mount(
      <UserForm
        onSubmit={function (): void {
          throw new Error("Function not implemented.");
        }}
      />
    );
    cy.findByRole("button", { name: "SAVE" });
  });

  it("displays the values in the form when the initial values are provided", () => {
    cy.mount(
      <UserForm
        initialValues={{
          email: "carlos@h.com",
          password: "password",
          color: "#f44336",
          name: "carlos",
          commissionPercentage: 52.5,
        }}
        onSubmit={function (): void {
          throw new Error("Function not implemented.");
        }}
      />
    );
    cy.findByLabelText("Email *").should("have.value", "carlos@h.com");
    cy.findByLabelText("Password *").should("have.value", "password");
    cy.findByLabelText("Commission (%)").should("have.value", "52.5");
  });

  it("displays an empty form when the initial values are undefined", () => {
    cy.mount(
      <UserForm
        initialValues={undefined}
        onSubmit={function (): void {
          throw new Error("Function not implemented.");
        }}
      />
    );
    cy.findByLabelText("Email *").should("have.value", "");
    cy.findByLabelText("Password *").should("have.value", "");
  });

  describe("editing commission", () => {
    const user = {
      name: "Alex",
      email: "alex@example.com",
      password: "",
      color: "#f44336",
      commissionPercentage: 60,
    };

    beforeEach(() => {
      cy.mount(
        <UserForm
          isUpdate
          initialValues={user}
          onSubmit={cy.spy().as("submitHandler")}
        />
      );
    });

    for (const value of [0, 37.5, 100]) {
      it(`saves ${value}% without changing other fields`, () => {
        cy.findByLabelText("Commission (%)").clear().type(String(value));
        cy.findByRole("button", { name: "SAVE" }).click();
        cy.get("@submitHandler").should("have.been.calledWith", {
          ...user,
          commissionPercentage: value,
        });
      });
    }

    for (const value of ["-1", "100.1", ""]) {
      it(`rejects ${value || "an empty commission"}`, () => {
        cy.findByLabelText("Commission (%)").clear();
        if (value) cy.findByLabelText("Commission (%)").type(value);
        cy.findByRole("button", { name: "SAVE" }).click();
        cy.findByText(
          value
            ? "Commission must be between 0 and 100"
            : "Enter a commission percentage"
        ).should("be.visible");
        cy.get("@submitHandler").should("not.have.been.called");
      });
    }
  });
});
