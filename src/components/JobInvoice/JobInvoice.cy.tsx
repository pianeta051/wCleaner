import { pdf } from "@react-pdf/renderer";
import { JobInvoice } from "./JobInvoice";
import { FIRST_JOB } from "../../../cypress/fixtures/jobs";
import { FIRST_INVOICE } from "../../../cypress/fixtures/invoices";
import { createTestCustomer } from "../../../cypress/fixtures/customers";

const settings = {
  companyName: "Test Cleaning",
  companyAddressLines: ["1 Test Street"],
  companyPhone: "",
  companyWebsite: "",
  bankDetails: "",
  paymentInfo: "",
};

describe("JobInvoice PDF", () => {
  ["Inside\r\nOutside", ""].forEach((description) => {
    it(
      "renders a complete PDF with " +
        (description ? "multiple lines" : "fallback text"),
      () => {
        cy.then(async () => {
          const invoice = { ...FIRST_INVOICE, description };
          const document = pdf(
            <JobInvoice
              job={{ ...FIRST_JOB, price: 12.5 }}
              invoice={invoice}
              settings={settings}
              customer={createTestCustomer()}
            />
          );
          const blob = await document.toBlob();
          expect(blob.type).to.equal("application/pdf");
          const content = await blob.text();
          expect(content).to.match(/^%PDF-/);
          expect(content).to.match(/%%EOF\s*$/);
          expect(content.match(/\/Type\s*\/Page\b/g)).to.have.length(1);
        });
      }
    );
  });
});
