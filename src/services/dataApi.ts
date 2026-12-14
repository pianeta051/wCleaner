import {
  get as amplifyGet,
  post as amplifyPost,
  put as amplifyPut,
  del as amplifyDelete,
} from "aws-amplify/api";

import { DocumentType } from "@aws-amplify/core/internals/utils";
import { createApiFetch } from "./apiFetch";

export const API_URL = import.meta.env.VITE_API_URL;
const localFetch = API_URL ? createApiFetch(API_URL) : undefined;

const sanitizeQueryParams = (params: {
  [param: string]: string | undefined | number | boolean;
}): { [param: string]: string | number | boolean } => {
  const newParams = { ...params } as {
    [param: string]: string | number | boolean;
  };
  Object.keys(newParams).forEach(
    (key) => newParams[key] === undefined && delete newParams[key]
  );
  return newParams;
};

export const get = async (
  path: string,
  queryParams: { [param: string]: string | undefined | number | boolean } = {}
) => {
  const sanitizedParams = sanitizeQueryParams(queryParams);
  if (localFetch)
    return localFetch("GET", path, { queryParams: sanitizedParams });
  const restOperation = amplifyGet({
    apiName: "wCleanerApi",
    path,
    options: { queryParams: sanitizedParams as Record<string, string> },
  });
  return (await restOperation.response).body.json();
};

export const post = async (
  path: string,
  body: FormData | DocumentType | undefined
) => {
  if (localFetch) return localFetch("POST", path, { body });
  const restOperation = amplifyPost({
    apiName: "wCleanerApi",
    path,
    options: { body },
  });
  return (await restOperation.response).body.json();
};

export const remove = async (path: string) => {
  if (localFetch) return localFetch("DELETE", path);
  const restOperation = amplifyDelete({
    apiName: "wCleanerApi",
    path,
  });
  return (await restOperation.response).body.json();
};

export const put = async (
  path: string,
  body: FormData | DocumentType | undefined
) => {
  if (localFetch) return localFetch("PUT", path, { body });
  const restOperation = amplifyPut({
    apiName: "wCleanerApi",
    path,
    options: { body },
  });
  return (await restOperation.response).body.json();
};
