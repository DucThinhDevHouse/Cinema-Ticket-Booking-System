import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, toQueryString } from '@/lib/apiClient.js';

export function useMovies(filters) {
  return useQuery({
    queryKey: ['movies', filters],
    queryFn: () => apiRequest(`/movies${toQueryString(filters)}`),
    placeholderData: (prev) => prev,
  });
}

export function useMovieAutocomplete(q) {
  const trimmed = (q || '').trim();
  return useQuery({
    queryKey: ['movies', 'autocomplete', trimmed],
    queryFn: () =>
      apiRequest(`/movies/autocomplete${toQueryString({ q: trimmed, limit: 6 })}`),
    enabled: trimmed.length >= 1,
    staleTime: 20_000,
  });
}

export function useMovieDetail(idOrSlug) {
  return useQuery({
    queryKey: ['movies', 'detail', idOrSlug],
    queryFn: () => apiRequest(`/movies/${encodeURIComponent(idOrSlug)}`),
    enabled: Boolean(idOrSlug),
  });
}

export function useGenres() {
  return useQuery({
    queryKey: ['genres'],
    queryFn: () => apiRequest('/genres'),
    staleTime: 5 * 60_000,
  });
}

export function useCinemas() {
  return useQuery({
    queryKey: ['cinemas'],
    queryFn: () => apiRequest('/cinemas'),
    staleTime: 5 * 60_000,
  });
}

export function useShowtimes(filters) {
  return useQuery({
    queryKey: ['showtimes', filters],
    queryFn: () => apiRequest(`/showtimes${toQueryString(filters)}`),
    placeholderData: (prev) => prev,
  });
}

export function useSeatSync(showtimeId, holdToken, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['showtimes', Number(showtimeId), 'seats', holdToken || ''],
    queryFn: () =>
      apiRequest(`/showtimes/${showtimeId}/seats`, {
        headers: holdToken ? { 'X-Hold-Token': holdToken } : {},
      }),
    enabled: Boolean(showtimeId) && enabled,
    refetchInterval: 5_000, // continuous synchronization every 5 seconds
    staleTime: 0,
  });
}

export function useHoldSeats(showtimeId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ seatIds, holdToken }) =>
      apiRequest(`/showtimes/${showtimeId}/seat-holds`, {
        method: 'POST',
        body: { seatIds, ...(holdToken ? { holdToken } : {}) },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['showtimes', Number(showtimeId), 'seats'] });
    },
  });
}

export function useReleaseSeats(showtimeId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ holdToken }) =>
      apiRequest(`/showtimes/${showtimeId}/seat-holds`, {
        method: 'DELETE',
        body: { holdToken },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['showtimes', Number(showtimeId), 'seats'] });
    },
  });
}

export function useConcessions() {
  return useQuery({
    queryKey: ['concessions'],
    queryFn: () => apiRequest('/concessions'),
    staleTime: 5 * 60_000,
  });
}

export function useCalculatePricing() {
  return useMutation({
    mutationFn: (payload) =>
      apiRequest('/pricing/calculate', { method: 'POST', body: payload }),
  });
}

export function useCreateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, idempotencyKey, holdToken }) =>
      apiRequest('/bookings', {
        method: 'POST',
        body: payload,
        headers: {
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
          ...(holdToken ? { 'X-Hold-Token': holdToken } : {}),
        },
      }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: ['showtimes', Number(vars.payload.showtimeId), 'seats'],
      });
      qc.invalidateQueries({ queryKey: ['bookings', 'my'] });
    },
  });
}

export function useMyBookings({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['bookings', 'my'],
    queryFn: () => apiRequest('/bookings/my?page=1&pageSize=20'),
    enabled,
  });
}

export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, contact, reason }) =>
      apiRequest(`/bookings/${encodeURIComponent(code)}/cancel`, {
        method: 'POST',
        body: { ...(contact ? { contact } : {}), ...(reason ? { reason } : {}) },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings', 'my'] });
    },
  });
}
