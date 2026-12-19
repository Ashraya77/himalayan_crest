import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listOptions } from "./options";
import type { ListParams, Section } from "./keys";

export function useDirectory(page: Section, params: ListParams) {
  const client = useQueryClient();
  const result = useQuery(listOptions(page, params));
  function prefetchNext() {
    if (
      !result.data ||
      result.isFetching ||
      params.offset + params.limit >= result.data.total
    )
      return;
    void client.prefetchQuery(
      listOptions(page, { ...params, offset: params.offset + params.limit }),
    );
  }
  return { result, prefetchNext };
}
