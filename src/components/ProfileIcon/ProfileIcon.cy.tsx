import { ProfileIcon } from "./ProfileIcon";

describe("ProfileIcon", () => {
  const setup = (name?: string, email?: string) => {
    const attributes: Record<string, string> = {};
    if (name) attributes.name = name;
    if (email) attributes.email = email;

    cy.mountWithProviders(<ProfileIcon />, {
      auth: { user: { username: "test", userId: "test", attributes } },
    });
  };

  it("show first letter in Capital when the user has name but no email", () => {
    setup("Pedro");
    cy.contains("P");
  });

  it("show first letter in capital when the user has email but no name", () => {
    setup(undefined, "pedro@ho.com");
    cy.contains("P");
  });

  it("show first letter of name in capital when the user has both name and email", () => {
    setup("camilo", "email@h.com");
    cy.contains("C");
  });
});
