import { GetItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
import type { InvoiceSettings, Item } from "../types";
import { dynamoClient, tableName } from "./client";
import { INVOICE_SETTINGS_SK, SETTINGS_PK } from "./keys";

export const getInvoiceSettings = async (): Promise<Item | undefined> => {
  const result = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: SETTINGS_PK },
        SK: { S: INVOICE_SETTINGS_SK },
      },
    })
  );

  return result.Item;
};

export const updateInvoiceSettings = async (
  settings: Partial<InvoiceSettings>
): Promise<Partial<InvoiceSettings>> => {
  await dynamoClient.send(
    new PutItemCommand({
      TableName: tableName(),
      Item: {
        PK: { S: SETTINGS_PK },
        SK: { S: INVOICE_SETTINGS_SK },
        company_name: { S: settings.companyName ?? "" },
        logo_url: { S: settings.logoUrl ?? "" },
        company_address_lines: {
          L: (settings.companyAddressLines ?? []).map((line) => ({
            S: line,
          })),
        },
        company_phone: { S: settings.companyPhone ?? "" },
        company_email: { S: settings.companyEmail ?? "" },
        company_website: { S: settings.companyWebsite ?? "" },
        bank_details: { S: settings.bankDetails ?? "" },
        payment_info: { S: settings.paymentInfo ?? "" },
        footer_notes: { S: settings.footerNotes ?? "" },
      },
    })
  );

  return settings;
};
