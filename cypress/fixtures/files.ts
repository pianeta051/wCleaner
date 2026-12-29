import { CUSTOMER_ID } from "./customers";

export const FILE_TIMESTAMP = Date.UTC(2025, 5, 15, 12, 0, 0);

export const IMAGE_URL =
  "data:image/png;base64," +
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC" +
  "0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";

export const DOCUMENT_URL =
  "https://wcleaner.test/documents/document.pdf?signature=test";

export const createUploadDirectory = (customerId = CUSTOMER_ID): string =>
  `uploads/customers/${customerId}`;

export const createFileKey = (
  fileName: string,
  customerId = CUSTOMER_ID,
  timestamp = FILE_TIMESTAMP
): string => `${createUploadDirectory(customerId)}/${timestamp}-${fileName}`;

export const IMAGE_KEY = createFileKey("photo.png");

export const SECOND_IMAGE_KEY = createFileKey("office.jpg");

export const PDF_KEY = createFileKey("document.pdf");

export const DOC_KEY = createFileKey("report.doc");

export const FILE_KEYS = [IMAGE_KEY, SECOND_IMAGE_KEY, PDF_KEY, DOC_KEY];

export const UPLOAD_DATE = new Date(FILE_TIMESTAMP).toLocaleDateString("en-GB");
