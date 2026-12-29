import { useState } from "react";
import { SideMenu } from "./SiteMenu";

const sections = [
  { id: "a", label: "Details" },
  { id: "b", label: "Notes" },
];

describe("SideMenu", () => {
  it("moves the selected section by keyboard and pointer using ids", () => {
    const onSelect = cy.stub().as("select");
    const Menu = () => {
      const [active, setActive] = useState("a");
      return (
        <SideMenu
          dense
          sections={sections}
          currentSection={active}
          onSelect={(id) => {
            setActive(id);
            onSelect(id);
          }}
        />
      );
    };
    cy.mountWithProviders(<Menu />);
    const item = (name: string) => cy.findByRole("button", { name });
    item("Details").should("have.class", "Mui-selected");
    item("Notes").focus().type("{enter}");
    cy.get("@select")
      .should("have.been.calledOnce")
      .and("have.been.calledWithExactly", "b");
    item("Details").should("not.have.class", "Mui-selected").click();
    item("Notes").should("not.have.class", "Mui-selected");
    cy.get("@select").its("lastCall.args").should("deep.equal", ["a"]);
  });
});
