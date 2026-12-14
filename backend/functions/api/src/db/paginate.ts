import type { Item } from "../types";

type PageRequest = { ExclusiveStartKey?: Item; Limit?: number };
type PageResponse = { Items?: Item[]; LastEvaluatedKey?: Item };

// Issues one Query or Scan with the given page parameters merged in.
export type SendPage = (page: PageRequest) => Promise<PageResponse>;

// Filters can leave pages empty, so keep reading until an item shows up or the keys run out.
const hasMoreItems = async (
  send: SendPage,
  startKey: Item,
  limit: number
): Promise<boolean> => {
  let key: Item | undefined = startKey;

  while (key) {
    const result = await send({ ExclusiveStartKey: key, Limit: limit });
    if (result.Items?.length) return true;
    key = result.LastEvaluatedKey;
  }

  return false;
};

export const readPage = async (
  send: SendPage,
  { startKey, limit }: { startKey?: Item; limit: number }
): Promise<{ items: Item[]; lastEvaluatedKey?: Item }> => {
  const items: Item[] = [];
  // An empty key is not a valid ExclusiveStartKey; treat it as the first page.
  let key = startKey && Object.keys(startKey).length ? startKey : undefined;

  do {
    const result = await send({
      ExclusiveStartKey: key,
      Limit: limit - items.length,
    });
    items.push(...(result.Items ?? []));
    key = result.LastEvaluatedKey;
  } while (key && items.length < limit);

  const hasMore = key !== undefined && (await hasMoreItems(send, key, limit));

  return { items, lastEvaluatedKey: hasMore ? key : undefined };
};

export const readAll = async (
  send: SendPage,
  startKey?: Item
): Promise<Item[]> => {
  const items: Item[] = [];
  let key = startKey;

  do {
    const result = await send({ ExclusiveStartKey: key });
    items.push(...(result.Items ?? []));
    key = result.LastEvaluatedKey;
  } while (key);

  return items;
};
