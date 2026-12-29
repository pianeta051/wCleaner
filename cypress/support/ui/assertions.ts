type CypressAlias = `@${string}`;

// --------------------------------------------------
// Stub assertions
// --------------------------------------------------

export const assertCalledOnce = (alias: CypressAlias) =>
  cy.get(alias).should("have.been.calledOnce");

export const assertNotCalled = (alias: CypressAlias) =>
  cy.get(alias).should("not.have.been.called");

export const assertCalledWithExactly = (
  alias: CypressAlias,
  ...args: unknown[]
) => cy.get(alias).should("have.been.calledWithExactly", ...args);

export const assertLastCallArgs = (
  alias: CypressAlias,
  ...expectedArgs: unknown[]
) =>
  cy.get(alias).should((value) => {
    const stub = value as unknown as sinon.SinonStub;

    expect(stub.callCount).to.be.greaterThan(0);

    expect(stub.lastCall.args).to.deep.equal(expectedArgs);
  });

export const resetStubHistory = (alias: CypressAlias) =>
  cy.get(alias).then((value) => {
    const stub = value as unknown as sinon.SinonStub;

    stub.resetHistory();
  });

// --------------------------------------------------
// HTTP assertions
// --------------------------------------------------

export const assertRequestCount = (alias: CypressAlias, count: number) =>
  cy.get(`${alias}.all`).should("have.length", count);

export const assertNoRequests = (alias: CypressAlias) =>
  assertRequestCount(alias, 0);

export const assertResponseStatus = (alias: CypressAlias, statusCode: number) =>
  cy.wait(alias).its("response.statusCode").should("equal", statusCode);

export const assertRequestBody = (alias: CypressAlias, expectedBody: object) =>
  cy.wait(alias).its("request.body").should("deep.equal", expectedBody);

export const assertRequestBodyIncludes = (
  alias: CypressAlias,
  expectedBody: object
) => cy.wait(alias).its("request.body").should("deep.include", expectedBody);

// --------------------------------------------------
// Loading and error assertions
// --------------------------------------------------

export const assertLoading = (name: string | RegExp) =>
  cy.findByRole("progressbar", { name }).should("be.visible");

export const assertNotLoading = (name: string | RegExp) =>
  cy.findByRole("progressbar", { name }).should("not.exist");

export const assertAlert = (message: string) =>
  cy.findByRole("alert").should("be.visible").and("contain.text", message);
