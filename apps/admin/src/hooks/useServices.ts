import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { servicesApi } from "@/lib/actions/services";
import type { Service, UpdateServiceRequest } from "@/lib/actions/services";
import { QUERY_KEYS } from "@/constants/api";

export function useServices(params?: { page?: number; pageSize?: number; search?: string }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.SERVICES, params],
    queryFn: () => servicesApi.list(params),
  });
}

/**
 * Loads every service across all pages. Used only by the dashboard's aggregate stat
 * cards — pickers/dropdowns use the search-as-you-type <ServicePicker/> instead.
 * TODO(#149): a `GET /api/v1/services/summary` endpoint would turn the dashboard's
 * status counts into a single cheap query instead of paging through the whole list.
 */
export function useAllServices() {
  return useInfiniteQuery({
    queryKey: [...QUERY_KEYS.SERVICES, "all"],
    queryFn: ({ pageParam }) => servicesApi.list({ page: pageParam, pageSize: 200 }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = allPages.reduce((sum, page) => sum + page.items.length, 0);
      return loadedCount < lastPage.totalCount ? allPages.length + 1 : undefined;
    },
    select: (data) => data.pages.flatMap((page) => page.items),
  });
}

/** Fetches the full details of a set of services by slug (selected values, not search results). */
export function useServicesBySlug(slugs: string[]) {
  return useQuery({
    queryKey: [...QUERY_KEYS.SERVICES, "by-slug", slugs],
    queryFn: async () => {
      const results = await Promise.all(
        slugs.map((slug) => servicesApi.get(slug).catch(() => null))
      );
      return results.filter((service): service is Service => service !== null);
    },
    enabled: slugs.length > 0,
  });
}

export function useService(slug: string) {
  return useQuery({
    queryKey: QUERY_KEYS.SERVICE(slug),
    queryFn: () => servicesApi.get(slug),
    enabled: !!slug,
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<Service, "currentStatus">) => servicesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SERVICES });
    },
  });
}

export function useUpdateService(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<UpdateServiceRequest>) => servicesApi.update(slug, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SERVICES });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SERVICE(slug) });
    },
  });
}

export function useDeleteService(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => servicesApi.delete(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SERVICES });
    },
  });
}
