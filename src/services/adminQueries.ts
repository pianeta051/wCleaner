import {
  get as amplifyGet,
  post as amplifyPost,
  put as amplifyPut,
} from "aws-amplify/api";
import { createApiFetch } from "./apiFetch";
import { getAccessToken } from "./authentication";

export const ADMIN_QUERIES_URL = import.meta.env.VITE_ADMIN_QUERIES_URL;
const localFetch = ADMIN_QUERIES_URL
  ? createApiFetch(ADMIN_QUERIES_URL)
  : undefined;

export const get = async (
  path: string,
  queryParams: { [param: string]: string } = {}
) => {
  if (localFetch) return localFetch("GET", path, { queryParams });
  const restOperation = amplifyGet({
    apiName: "AdminQueries",
    path,
    options: {
      headers: {
        "Content-Type": "application/json",
        Authorization: (await getAccessToken()) ?? "",
      },
      queryParams,
    },
  });
  return (await restOperation.response).body.json();
};

export const post = async (
  path: string,
  body: { [param: string]: string } = {}
) => {
  if (localFetch) return localFetch("POST", path, { body });
  const restOperation = amplifyPost({
    apiName: "AdminQueries",
    path,
    options: {
      headers: {
        "Content-Type": "application/json",
        Authorization: (await getAccessToken()) ?? "",
      },
      body,
    },
  });
  return (await restOperation.response).body.json();
};

export const put = async (
  path: string,
  body: { [param: string]: string } = {}
) => {
  if (localFetch) return localFetch("PUT", path, { body });
  const restOperation = amplifyPut({
    apiName: "AdminQueries",
    path,
    options: {
      headers: {
        "Content-Type": "application/json",
        Authorization: (await getAccessToken()) ?? "",
      },
      body,
    },
  });
  return (await restOperation.response).body.json();
};
