import useSWRMutation from "swr/mutation";
import { useSWRConfig } from "swr";
import { editCustomer } from "../../services/customers";
import { Customer } from "../../types/types";
import { CustomerFormValues } from "../../components/Customer/CustomerForm/CustomerForm";
import { extractErrorCode } from "../../services/error";

export const useEditCustomer = (
  id: string | undefined,
  slug: string | undefined
) => {
  const { mutate, cache } = useSWRConfig();

  const key = slug && id ? (["customer", slug] as const) : null;

  const { trigger, isMutating, error } = useSWRMutation<
    Customer,
    string,
    readonly [string, string] | null,
    CustomerFormValues
  >(
    key,
    async ([_operation, _slug], { arg: formValues }) =>
      editCustomer(id as string, formValues),
    {
      revalidate: false,
      populateCache: true,
    }
  );

  const updateCustomer = async (
    formValues: CustomerFormValues
  ): Promise<Customer> => {
    const updatedCustomer = await trigger(formValues);

    // Invalidate all cached customer list pages.
    await mutate(
      (cacheKey) => Array.isArray(cacheKey) && cacheKey[0] === "customers",
      undefined,
      { revalidate: false }
    );

    // Invalidate the aggregate cache used by SWR Infinite.
    const infiniteKeys = Array.from(cache.keys()).filter((cacheKey) =>
      cacheKey.startsWith('$inf$@"customers",')
    );

    await Promise.all(
      infiniteKeys.map((cacheKey) =>
        mutate(cacheKey, undefined, { revalidate: false })
      )
    );

    return updatedCustomer;
  };

  const reload = async () => {
    if (key) {
      await mutate(key);
    }
  };

  return {
    editCustomer: updateCustomer,
    loading: isMutating,
    error: extractErrorCode(error),
    reload,
  };
};
