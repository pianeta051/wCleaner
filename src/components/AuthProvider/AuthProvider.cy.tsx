import { AuthProvider } from "./AuthProvider";
import { useAuth } from "../../context/AuthContext";
import { authClient } from "../../services/auth";

const Session = () => {
  const { authStatus, user, isInGroup, logIn, logOut } = useAuth();
  return (
    <>
      <p>{authStatus}</p>
      <p>{user?.username ?? "Guest"}</p>
      {isInGroup("Admin") && <p>Admin tools</p>}
      <button
        onClick={() =>
          logIn?.({
            username: "worker",
            userId: "worker",
            groups: [],
          })
        }
      >
        Switch user
      </button>
      <button onClick={logOut}>Sign out</button>
    </>
  );
};

const mountSession = () =>
  cy.mount(
    <AuthProvider>
      <Session />
    </AuthProvider>
  );

describe("AuthProvider", () => {
  it("hides children during lookup and drops stale privileges on account change", () => {
    const admin = { username: "manager", userId: "manager", groups: ["Admin"] };
    let finish: (user: typeof admin) => void;
    const pending = new Promise<typeof admin>((resolve) => {
      finish = resolve;
    });
    cy.stub(authClient, "getCurrentUser").returns(pending);
    mountSession();
    cy.findByRole("progressbar").should("exist");
    cy.findByText("Switch user").should("not.exist");
    cy.then(() => finish(admin));
    cy.findByText("Admin tools").should("exist");
    cy.findByText("Switch user").click();
    cy.findByText("worker").should("exist");
    cy.findByText("Admin tools").should("not.exist");
    cy.findByText("authenticated").should("exist");
  });

  it("recovers from a rejected lookup and clears local identity if sign-out fails", () => {
    cy.stub(authClient, "getCurrentUser").rejects(new Error("Expired"));
    cy.stub(authClient, "signOut").as("signOut").rejects(new Error("Offline"));
    mountSession();
    cy.findByText("unauthenticated").should("exist");
    cy.findByText("Switch user").click();
    cy.findByText("authenticated").should("exist");
    cy.findByText("Sign out").click();
    cy.get("@signOut").should("have.been.calledOnce");
    cy.findByText("Guest").should("exist");
    cy.findByText("unauthenticated").should("exist");
    cy.findByText("worker").should("not.exist");
  });
});
