import { CUSTOMER_ID } from "../../fixtures/customers";

import { IMAGE_URL, DOCUMENT_URL } from "../../fixtures/files";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockSignedUrlsOptions = MockOptions & {
  failedKeys?: string[];
  imageUrl?: string;
  documentUrl?: string;
  urls?: Record<string, string>;
};

export type MockUploadFileOptions = MockOptions & {
  body?: object;
};

export type MockDeleteFileOptions = MockOptions & {
  key?: string;
  body?: object;
};

export type MockReplaceFilesOptions = MockOptions & {
  body?: object;
};

const STORAGE_HOSTNAME = "wcleaner.test";

const RESPONSE_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, authorization",
  "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
};

// --------------------------------------------------
// Signed file URLs
// --------------------------------------------------

export const mockSignedUrls = ({
  failedKeys = [],
  imageUrl = IMAGE_URL,
  documentUrl = DOCUMENT_URL,
  urls = {},
  statusCode = 200,
  delay = 0,
  alias = "getFileUrl",
  error = "Unable to sign file",
}: MockSignedUrlsOptions = {}) =>
  cy
    .intercept(
      {
        method: "GET",
        hostname: STORAGE_HOSTNAME,
        pathname: "/files/url",
      },
      (request) => {
        const key = String(request.query.key);

        const responseStatus = failedKeys.includes(key) ? 500 : statusCode;

        const isImage = /\.(jpg|jpeg|png|gif|bmp|webp|svg)$/i.test(key);

        const url = urls[key] ?? (isImage ? imageUrl : documentUrl);

        request.reply({
          statusCode: responseStatus,
          delay,
          headers: RESPONSE_HEADERS,
          body: isSuccessfulResponse(responseStatus) ? { url } : { error },
        });
      }
    )
    .as(alias);

// --------------------------------------------------
// Upload a file
// --------------------------------------------------

export const mockUploadFile = ({
  statusCode = 200,
  delay = 0,
  alias = "uploadFile",
  error = "Unable to upload file",
  body,
}: MockUploadFileOptions = {}) =>
  mockApi({
    method: "POST",
    pathname: "/files",
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? {} : { error }),
  });

// --------------------------------------------------
// Delete a file
// --------------------------------------------------

export const mockDeleteFile = ({
  key,
  statusCode = 204,
  delay = 0,
  alias = "deleteFile",
  error = "Unable to delete file",
  body,
}: MockDeleteFileOptions = {}) =>
  mockApi({
    method: "DELETE",
    pathname: "/files",
    query: key !== undefined ? { key } : undefined,
    statusCode,
    delay,
    alias,
    body:
      statusCode === 204
        ? undefined
        : body ?? (isSuccessfulResponse(statusCode) ? {} : { error }),
  });

// --------------------------------------------------
// Replace customer files
// --------------------------------------------------

export const mockReplaceFiles = (
  customerId = CUSTOMER_ID,
  {
    statusCode = 200,
    delay = 0,
    alias = "replaceFiles",
    error = statusCode === 400
      ? "Invalid file data"
      : "Unable to update customer",
    body,
  }: MockReplaceFilesOptions = {}
) =>
  cy
    .intercept(
      {
        method: "PUT",
        hostname: STORAGE_HOSTNAME,
        pathname: `/customers/${customerId}/files`,
      },
      (request) => {
        request.reply({
          statusCode,
          delay,
          headers: RESPONSE_HEADERS,
          body:
            body ??
            (isSuccessfulResponse(statusCode)
              ? {
                  customer: {
                    id: customerId,
                    fileUrls: request.body.fileUrls,
                  },
                }
              : { error }),
        });
      }
    )
    .as(alias);
