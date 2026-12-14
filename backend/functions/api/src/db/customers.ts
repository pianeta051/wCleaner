import {
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  UpdateItemCommand,
  type ScanCommandInput,
} from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";
import { BadRequestError, ConflictError, NotFoundError } from "../errors";
import type {
  CustomerChanges,
  CustomerFilters,
  CustomerPagination,
  Item,
  NewCustomer,
} from "../types";
import {
  assertNoPendingJobs,
  getCleaningAddresses,
  softDeleteAddress,
} from "./addresses";
import { batchGet, customerProfileKey } from "./batch";
import { dynamoClient, PAGE_SIZE, tableName, type Paginated } from "./client";
import {
  addressIdFromSk,
  CUSTOMER_PK_PREFIX,
  customerPk,
  PROFILE_SK,
} from "./keys";
import { readAll, readPage, type SendPage } from "./paginate";

const generateSlug = async (
  email: string | undefined,
  name: string
): Promise<string> => {
  const nameSlug = name
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .split(" ")
    .join("-");
  const emailSlug = email?.split("@")[0].toLowerCase();
  const baseSlug = emailSlug?.length ? emailSlug : nameSlug;

  let slug = baseSlug;
  let counter = 2;

  while (await slugExists(slug)) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
};

const slugExists = async (slug: string): Promise<boolean> => {
  const existingCustomer = await getCustomerBySlug(slug);
  return !!existingCustomer;
};

export const addCustomer = async (customer: NewCustomer) => {
  if (!customer.name?.length) {
    throw new BadRequestError("NAME_CANNOT_BE_EMPTY");
  }

  const postcodeParts = customer.postcode.split(/\s/g);
  if (postcodeParts.filter((part) => !!part).length !== 2) {
    throw new BadRequestError("INVALID_POSTCODE");
  }

  const outcode = postcodeParts[0];

  if (customer.email) {
    const emailExisting = await queryCustomersByEmail(customer.email);
    if (emailExisting.length > 0) {
      throw new ConflictError("EMAIL_ALREADY_EXISTS");
    }
  }

  const id = randomUUID();
  const slug = await generateSlug(customer.email, customer.name);

  const item: Item = {
    PK: { S: customerPk(id) },
    SK: { S: PROFILE_SK },
    name: { S: customer.name },
    name_lowercase: { S: customer.name?.toLowerCase() },
    address: { S: customer.address },
    postcode: { S: customer.postcode },
    outcode: { S: outcode.toUpperCase() },
    mainTelephone: { S: customer.mainTelephone },
    secondTelephone: { S: customer.secondTelephone },
    slug: { S: slug },
    status: { S: "active" },
    address_lowercase: { S: customer.address.toLowerCase() },
    postcode_lowercase: { S: customer.postcode.toLowerCase() },
  };

  if (customer.email) {
    item["email"] = { S: customer.email };
    item["email_lowercase"] = { S: customer.email.toLowerCase() };
  }
  await dynamoClient.send(
    new PutItemCommand({ TableName: tableName(), Item: item })
  );
  return {
    ...customer,
    id,
    slug,
  };
};

export const editCustomer = async (
  id: string,
  editedCustomer: CustomerChanges
) => {
  const existing = await getCustomerById(id);
  if (!existing) {
    throw new NotFoundError("NOT_EXISTING_CUSTOMER");
  }

  const updateExprParts: string[] = [];
  const exprAttrNames: Record<string, string> = {};
  const exprAttrValues: Item = {};

  if (editedCustomer.name !== undefined) {
    exprAttrNames["#N"] = "name";
    exprAttrNames["#NL"] = "name_lowercase";
    exprAttrValues[":name"] = { S: editedCustomer.name };
    exprAttrValues[":name_lowercase"] = {
      S: editedCustomer.name.toLowerCase(),
    };
    updateExprParts.push("#N = :name", "#NL = :name_lowercase");
  }

  if (editedCustomer.address !== undefined) {
    exprAttrNames["#A"] = "address";
    exprAttrNames["#AL"] = "address_lowercase";
    exprAttrValues[":address"] = { S: editedCustomer.address };
    exprAttrValues[":address_lowercase"] = {
      S: editedCustomer.address.toLowerCase(),
    };
    updateExprParts.push("#A = :address", "#AL = :address_lowercase");
  }

  if (editedCustomer.postcode !== undefined) {
    const postcodeParts = editedCustomer.postcode.split(/\s/g);
    if (postcodeParts.filter((part) => !!part).length !== 2) {
      throw new BadRequestError("INVALID_POSTCODE");
    }
    const outcode = postcodeParts[0];

    exprAttrNames["#P"] = "postcode";
    exprAttrNames["#PL"] = "postcode_lowercase";
    exprAttrNames["#OC"] = "outcode";
    exprAttrValues[":postcode"] = { S: editedCustomer.postcode };
    exprAttrValues[":postcode_lowercase"] = {
      S: editedCustomer.postcode.toLowerCase(),
    };
    exprAttrValues[":outcode"] = { S: outcode.toUpperCase() };

    updateExprParts.push(
      "#P = :postcode",
      "#PL = :postcode_lowercase",
      "#OC = :outcode"
    );
  }
  if (editedCustomer.mainTelephone !== undefined) {
    exprAttrNames["#MP"] = "mainTelephone";
    exprAttrValues[":mainTelephone"] = { S: editedCustomer.mainTelephone };
    updateExprParts.push("#MP = :mainTelephone");
  }

  if (editedCustomer.secondTelephone !== undefined) {
    exprAttrNames["#SP"] = "secondTelephone";
    exprAttrValues[":secondTelephone"] = { S: editedCustomer.secondTelephone };
    updateExprParts.push("#SP = :secondTelephone");
  }

  if (editedCustomer.email) {
    exprAttrNames["#E"] = "email";
    exprAttrNames["#EL"] = "email_lowercase";
    exprAttrValues[":email"] = { S: editedCustomer.email };
    exprAttrValues[":email_lowercase"] = {
      S: editedCustomer.email.toLowerCase(),
    };
    updateExprParts.push("#E = :email", "#EL = :email_lowercase");
  }

  if (editedCustomer.slug !== undefined) {
    exprAttrNames["#SL"] = "slug";
    exprAttrValues[":slug"] = { S: editedCustomer.slug };
    updateExprParts.push("#SL = :slug");
  }

  if (editedCustomer.fileUrls !== undefined) {
    if (!Array.isArray(editedCustomer.fileUrls)) {
      throw new BadRequestError("FILEURLS_MUST_BE_ARRAY");
    }
    exprAttrNames["#F"] = "fileUrls";
    exprAttrValues[":fileUrls"] = {
      L: editedCustomer.fileUrls.map((url) => ({ S: url })),
    };
    updateExprParts.push("#F = :fileUrls");
  }

  if (updateExprParts.length === 0) {
    throw new BadRequestError("NO_VALID_FIELDS_TO_UPDATE");
  }

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(id) },
        SK: { S: PROFILE_SK },
      },
      UpdateExpression: `SET ${updateExprParts.join(", ")}`,
      ExpressionAttributeNames: exprAttrNames,
      ExpressionAttributeValues: exprAttrValues,
    })
  );
  return {
    id,
    ...editedCustomer,
  };
};

export const getCustomers = async (
  filters: CustomerFilters,
  pagination: CustomerPagination
): Promise<Paginated> => {
  const {
    exclusiveStartKey,
    limit = PAGE_SIZE,
    enabled = true,
    firstPageOnly = false,
  } = pagination;

  const { searchInput, outcodeFilter } = filters;

  const filterExpressions = [
    "begins_with(#PK, :pk) AND #SK = :sk AND #ST = :status",
  ];

  const names: Record<string, string> = {
    "#PK": "PK",
    "#SK": "SK",
    "#ST": "status",
  };
  const values: Item = {
    ":pk": { S: CUSTOMER_PK_PREFIX },
    ":sk": { S: PROFILE_SK },
    ":status": { S: "active" },
  };

  const params: ScanCommandInput = {
    TableName: tableName(),
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
    IndexName: "status-index",
  };

  if (searchInput?.length) {
    names["#NL"] = "name_lowercase";
    names["#EL"] = "email_lowercase";
    names["#AL"] = "address_lowercase";
    names["#PL"] = "postcode_lowercase";

    values[":name"] = { S: searchInput.toLowerCase() };
    values[":email"] = { S: searchInput.toLowerCase() };
    values[":address"] = { S: searchInput.toLowerCase() };
    values[":postcode"] = { S: searchInput.toLowerCase() };

    filterExpressions.push(
      "(contains(#NL, :name) OR contains(#EL, :email) OR contains(#AL, :address) OR contains(#PL, :postcode))"
    );
  }

  if (Array.isArray(outcodeFilter) && outcodeFilter.length > 0) {
    names["#OC"] = "outcode";

    for (let i = 0; i < outcodeFilter.length; i++) {
      values[`:outcode${i}`] = { S: outcodeFilter[i] };
    }

    filterExpressions.push(
      `#OC IN (${outcodeFilter.map((_v, i) => `:outcode${i}`).join(", ")})`
    );
  }

  params.FilterExpression = filterExpressions.join(" AND ");

  const send: SendPage = (page) =>
    dynamoClient.send(new ScanCommand({ ...params, ...page }));

  if (firstPageOnly) {
    const items: Item[] = [];
    let lastEvaluatedKey: Item | undefined;

    do {
      const result = await send({
        Limit: 100,
        ExclusiveStartKey: lastEvaluatedKey,
      });

      items.push(...(result.Items ?? []));
      lastEvaluatedKey = result.LastEvaluatedKey;
    } while (lastEvaluatedKey && items.length < limit);

    return { items: items.slice(0, limit) };
  }

  if (!enabled) {
    return { items: await readAll(send), lastEvaluatedKey: null };
  }

  const { items, lastEvaluatedKey } = await readPage(send, {
    startKey: exclusiveStartKey,
    limit,
  });

  return { items, lastEvaluatedKey: lastEvaluatedKey ?? null };
};

export const getActiveCustomersCount = async (): Promise<number> => {
  const params: ScanCommandInput = {
    TableName: tableName(),
    IndexName: "status-index",
    Select: "COUNT",
    FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk AND #ST = :status",
    ExpressionAttributeNames: {
      "#PK": "PK",
      "#SK": "SK",
      "#ST": "status",
    },
    ExpressionAttributeValues: {
      ":pk": { S: CUSTOMER_PK_PREFIX },
      ":sk": { S: PROFILE_SK },
      ":status": { S: "active" },
    },
  };

  let total = 0;
  let lastEvaluatedKey: Item | undefined;

  do {
    const result = await dynamoClient.send(
      new ScanCommand({
        ...params,
        ...(lastEvaluatedKey ? { ExclusiveStartKey: lastEvaluatedKey } : {}),
      })
    );

    total += result.Count || 0;
    lastEvaluatedKey = result.LastEvaluatedKey;
  } while (lastEvaluatedKey);

  return total;
};

export const getOutcodes = async (): Promise<{ outcodes: string[] }> => {
  const params: ScanCommandInput = {
    TableName: tableName(),
    FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk AND #ST = :status",
    ExpressionAttributeNames: {
      "#PK": "PK",
      "#SK": "SK",
      "#ST": "status",
    },
    ExpressionAttributeValues: {
      ":pk": { S: CUSTOMER_PK_PREFIX },
      ":sk": { S: PROFILE_SK },
      ":status": { S: "active" },
    },
    IndexName: "status-index",
  };

  const items = await readAll((page) =>
    dynamoClient.send(new ScanCommand({ ...params, ...page }))
  );

  const outcodes: string[] = [];
  for (let index = 0; index < items.length; index++) {
    const outcode = items[index].outcode?.S;
    if (outcode && !outcodes.includes(outcode)) {
      outcodes.push(outcode);
    }
  }

  return {
    outcodes,
  };
};

export const getCustomerBySlug = async (slug: string): Promise<Item | null> => {
  const result = await dynamoClient.send(
    new QueryCommand({
      TableName: tableName(),
      IndexName: "customer_slug",
      KeyConditionExpression: "slug = :slug",
      ExpressionAttributeValues: {
        ":slug": { S: slug },
      },
    })
  );

  if (!result.Items?.length) {
    return null;
  }
  return result.Items[0];
};

export const getCustomerById = async (
  id: string
): Promise<Item | undefined> => {
  const customer = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(id) },
        SK: { S: PROFILE_SK },
      },
    })
  );

  return customer.Item;
};

export const getCustomersByIds = async (ids: string[]): Promise<Item[]> =>
  batchGet(ids.map(customerProfileKey));

export const queryCustomersByEmail = async (email: string): Promise<Item[]> => {
  const result = await dynamoClient.send(
    new QueryCommand({
      ExpressionAttributeValues: {
        ":email": { S: email },
      },
      KeyConditionExpression: "email = :email",
      TableName: tableName(),
      IndexName: "customer_email",
    })
  );

  return result.Items!;
};

export const deleteCustomer = async (id: string): Promise<void> => {
  const addressIds = (await getCleaningAddresses(id)).map((address) =>
    addressIdFromSk(address.SK.S!)
  );
  await assertNoPendingJobs(id, addressIds);

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(id) },
        SK: { S: PROFILE_SK },
      },
      UpdateExpression: `
      SET #status = :status,
          #address = :address,
          #mainTelephone = :mainTelephone,
          #secondTelephone = :secondTelephone
      REMOVE #email
    `,
      ExpressionAttributeNames: {
        "#status": "status",
        "#address": "address",
        "#email": "email",
        "#mainTelephone": "mainTelephone",
        "#secondTelephone": "secondTelephone",
      },
      ExpressionAttributeValues: {
        ":status": { S: "deleted" },
        ":mainTelephone": { S: "" },
        ":secondTelephone": { S: "" },
        ":address": { S: "" },
      },
    })
  );

  await Promise.all(
    addressIds.map((addressId) => softDeleteAddress(id, addressId))
  );
};
