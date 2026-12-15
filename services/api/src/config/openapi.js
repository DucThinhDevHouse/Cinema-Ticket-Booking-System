import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import YAML from 'yaml';
import {
  bookingCodeSchema,
  bookingLookupQuerySchema,
  cancelBookingRequestSchema,
  createBookingRequestSchema,
  movieAutocompleteQuerySchema,
  movieListQuerySchema,
  paginationQuerySchema,
  positiveIntIdSchema,
  pricingCalculateRequestSchema,
  seatHoldRequestSchema,
  seatReleaseRequestSchema,
  showtimeListQuerySchema,
} from '@cinema/shared';

extendZodWithOpenApi(z);

export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'JWT Access Token (15m TTL) passed via Authorization: Bearer <token>',
  });

  const ProblemDetailsSchema = registry.register(
    'ProblemDetails',
    z.object({
      type: z.string().openapi({ example: 'https://api.cinema.local/problems/validation_failed' }),
      title: z.string().openapi({ example: 'Unprocessable Entity' }),
      status: z.number().int().openapi({ example: 422 }),
      detail: z.string().openapi({ example: 'Dữ liệu đầu vào không hợp lệ' }),
      instance: z.string().openapi({ example: '/api/v1/bookings' }),
      requestId: z.string().openapi({ example: '550e8400-e29b-41d4-a716-446655440000' }),
      errors: z.record(z.string(), z.array(z.string())).optional(),
    })
  );

  const PaginationMetaSchema = registry.register(
    'PaginationMeta',
    z.object({
      page: z.number().int().openapi({ example: 1 }),
      pageSize: z.number().int().openapi({ example: 12 }),
      total: z.number().int().openapi({ example: 24 }),
      totalPages: z.number().int().openapi({ example: 2 }),
    })
  );

  const GenreSchema = registry.register(
    'Genre',
    z.object({
      id: z.number().int(),
      name: z.string(),
      slug: z.string(),
    })
  );

  const CinemaSchema = registry.register(
    'Cinema',
    z.object({
      id: z.number().int(),
      name: z.string(),
      slug: z.string(),
      address: z.string(),
      city: z.string().optional(),
      phone: z.string().nullable().optional(),
    })
  );

  const MovieSummarySchema = registry.register(
    'MovieSummary',
    z.object({
      id: z.number().int(),
      title: z.string(),
      originalTitle: z.string().nullable().optional(),
      slug: z.string(),
      synopsis: z.string().optional(),
      durationMinutes: z.number().int().optional(),
      releaseDate: z.string(),
      ageRating: z.string(),
      director: z.string().nullable().optional(),
      posterUrl: z.string(),
      rating: z.number().optional(),
      status: z.string(),
      formats: z.array(z.string()),
      genres: z.array(GenreSchema).optional(),
    })
  );

  const ShowtimeSummarySchema = registry.register(
    'ShowtimeSummary',
    z.object({
      id: z.number().int(),
      movieId: z.number().int(),
      cinemaId: z.number().int(),
      roomId: z.number().int(),
      format: z.string(),
      language: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      basePrice: z.number().int(),
      status: z.string(),
      totalSeats: z.number().int(),
      availableSeats: z.number().int(),
    })
  );

  const SeatItemSchema = registry.register(
    'SeatItem',
    z.object({
      id: z.number().int(),
      rowLabel: z.string(),
      colNumber: z.number().int(),
      seatCode: z.string(),
      seatType: z.enum(['standard', 'vip', 'couple']),
      status: z.enum(['available', 'held', 'booked', 'blocked']),
      heldByMe: z.boolean(),
      holdExpiresAt: z.string().nullable(),
    })
  );

  const ConcessionSchema = registry.register(
    'Concession',
    z.object({
      id: z.number().int(),
      name: z.string(),
      description: z.string(),
      price: z.number().int(),
      imageUrl: z.string().nullable().optional(),
      category: z.string(),
    })
  );

  const PricingBreakdownSchema = registry.register(
    'PricingBreakdown',
    z.object({
      seatItems: z.array(
        z.object({
          seatId: z.number().int(),
          seatCode: z.string(),
          seatType: z.string(),
          basePrice: z.number().int(),
          formatSurcharge: z.number().int(),
          weekendSurcharge: z.number().int(),
          primeTimeSurcharge: z.number().int(),
          unitPrice: z.number().int(),
        })
      ),
      concessionItems: z.array(
        z.object({
          concessionId: z.number().int(),
          name: z.string(),
          unitPrice: z.number().int(),
          quantity: z.number().int(),
          subtotal: z.number().int(),
        })
      ),
      seatsSubtotal: z.number().int(),
      concessionsSubtotal: z.number().int(),
      totalAmount: z.number().int(),
      currency: z.literal('VND'),
    })
  );

  const BookingDtoSchema = registry.register(
    'Booking',
    z.object({
      bookingCode: z.string(),
      status: z.string(),
      isGuest: z.boolean(),
      customerName: z.string(),
      customerEmail: z.string(),
      customerPhone: z.string(),
      seatsSubtotal: z.number().int(),
      concessionsSubtotal: z.number().int(),
      totalAmount: z.number().int(),
      refundAmount: z.number().int(),
      expiresAt: z.string().nullable(),
      createdAt: z.string(),
      seats: z.array(
        z.object({
          seatId: z.number().int(),
          seatCode: z.string(),
          seatType: z.string(),
          unitPrice: z.number().int(),
        })
      ),
      concessions: z.array(
        z.object({
          concessionId: z.number().int(),
          name: z.string(),
          quantity: z.number().int(),
          unitPrice: z.number().int(),
          subtotal: z.number().int(),
        })
      ),
    })
  );

  const problemResp = (description) => ({
    description,
    content: { 'application/problem+json': { schema: ProblemDetailsSchema } },
  });

  // Health
  registry.registerPath({
    method: 'get',
    path: '/health',
    operationId: 'getApiHealth',
    tags: ['System'],
    summary: 'Health check',
    description: 'Returns the operational status of the Core Cinema API service.',
    security: [],
    responses: {
      200: {
        description: 'Service is healthy',
        content: {
          'application/json': {
            schema: z.object({
              status: z.string(),
              service: z.string(),
              timestamp: z.string(),
            }),
          },
        },
      },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error'),
    },
  });

  // Movies & Catalog
  registry.registerPath({
    method: 'get',
    path: '/api/v1/movies',
    operationId: 'listMovies',
    tags: ['Movies'],
    summary: 'List movies with filtering and pagination',
    description: 'Returns a paginated list of movies filterable by search keyword, status, genre, and format.',
    security: [],
    request: { query: movieListQuerySchema },
    responses: {
      200: {
        description: 'Paginated movie list',
        content: {
          'application/json': {
            schema: z.object({
              data: z.array(MovieSummarySchema),
              meta: PaginationMetaSchema,
            }),
          },
        },
      },
      400: problemResp('Invalid query parameters'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/movies/autocomplete',
    operationId: 'autocompleteMovies',
    tags: ['Movies'],
    summary: 'Autocomplete movie search suggestions',
    description: 'Returns quick matching movie suggestions for the search autocomplete bar.',
    security: [],
    request: { query: movieAutocompleteQuerySchema },
    responses: {
      200: {
        description: 'Autocomplete suggestions',
        content: {
          'application/json': {
            schema: z.object({ data: z.array(MovieSummarySchema) }),
          },
        },
      },
      400: problemResp('Invalid search query'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/movies/{idOrSlug}',
    operationId: 'getMovieDetail',
    tags: ['Movies'],
    summary: 'Get movie details and upcoming showtimes',
    description: 'Returns full metadata, genres, and active showtimes for a movie by ID or slug.',
    security: [],
    request: {
      params: z.object({
        idOrSlug: z.string().openapi({ example: 'hanh-tinh-cat-phan-hai' }),
      }),
    },
    responses: {
      200: {
        description: 'Movie detail',
        content: {
          'application/json': {
            schema: z.object({
              data: MovieSummarySchema.extend({
                showtimes: z.array(ShowtimeSummarySchema),
              }),
            }),
          },
        },
      },
      404: problemResp('Movie not found'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/genres',
    operationId: 'listGenres',
    tags: ['Movies'],
    summary: 'List movie genres',
    description: 'Returns all available movie genres for catalog filtering.',
    security: [],
    responses: {
      200: {
        description: 'Genres list',
        content: { 'application/json': { schema: z.object({ data: z.array(GenreSchema) }) } },
      },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/cinemas',
    operationId: 'listCinemas',
    tags: ['Cinemas'],
    summary: 'List active cinemas',
    description: 'Returns all active cinemas for showtime filtering.',
    security: [],
    responses: {
      200: {
        description: 'Cinemas list',
        content: { 'application/json': { schema: z.object({ data: z.array(CinemaSchema) }) } },
      },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error'),
    },
  });

  // Showtimes & Seat Sync
  registry.registerPath({
    method: 'get',
    path: '/api/v1/showtimes',
    operationId: 'listShowtimes',
    tags: ['Showtimes'],
    summary: 'Filter showtimes by movie, cinema, date, format, and time slot',
    description: 'Returns paginated showtimes matching the provided filter criteria in Asia/Ho_Chi_Minh timezone.',
    security: [],
    request: { query: showtimeListQuerySchema },
    responses: {
      200: {
        description: 'Paginated showtime list',
        content: {
          'application/json': {
            schema: z.object({
              data: z.array(ShowtimeSummarySchema),
              meta: PaginationMetaSchema,
            }),
          },
        },
      },
      400: problemResp('Invalid query parameters'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/showtimes/{id}',
    operationId: 'getShowtimeDetail',
    tags: ['Showtimes'],
    summary: 'Get showtime details',
    description: 'Returns details of a single showtime including movie, cinema, and room info.',
    security: [],
    request: { params: z.object({ id: positiveIntIdSchema }) },
    responses: {
      200: {
        description: 'Showtime detail',
        content: { 'application/json': { schema: z.object({ data: ShowtimeSummarySchema }) } },
      },
      400: problemResp('Invalid showtime ID'),
      404: problemResp('Showtime not found'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/showtimes/{id}/seats',
    operationId: 'getShowtimeSeats',
    tags: ['Showtimes'],
    summary: 'Get synchronized seat availability map for a showtime',
    description: 'Returns the live room seat map with available, held, and booked statuses.',
    security: [],
    request: {
      params: z.object({ id: positiveIntIdSchema }),
      headers: z.object({
        'X-Hold-Token': z.string().optional(),
      }),
    },
    responses: {
      200: {
        description: 'Live seat map',
        content: {
          'application/json': {
            schema: z.object({
              data: z.object({
                showtime: ShowtimeSummarySchema,
                seats: z.array(SeatItemSchema),
                syncedAt: z.string(),
              }),
            }),
          },
        },
      },
      400: problemResp('Invalid showtime ID'),
      404: problemResp('Showtime not found'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/showtimes/{id}/seat-holds',
    operationId: 'holdShowtimeSeats',
    tags: ['Showtimes'],
    summary: 'Temporarily hold selected seats (anti-ghost-hold & orphan seat validation)',
    description: 'Places a time-limited hold on selected seats after checking availability and the orphan seat rule.',
    security: [],
    request: {
      params: z.object({ id: positiveIntIdSchema }),
      body: {
        required: true,
        content: { 'application/json': { schema: seatHoldRequestSchema } },
      },
    },
    responses: {
      201: {
        description: 'Seats held successfully',
        content: {
          'application/json': {
            schema: z.object({
              data: z.object({
                showtimeId: z.number().int(),
                holdToken: z.string(),
                seatIds: z.array(z.number().int()),
                expiresAt: z.string(),
                ttlSeconds: z.number().int(),
              }),
            }),
          },
        },
      },
      404: problemResp('Showtime not found'),
      409: problemResp('One or more seats already held or booked'),
      422: problemResp('Validation failed or orphan seat rule violated'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/showtimes/{id}/seat-holds',
    operationId: 'releaseShowtimeSeats',
    tags: ['Showtimes'],
    summary: 'Release currently held seats for a hold token',
    description: 'Releases temporary seat holds belonging to the specified hold token.',
    security: [],
    request: {
      params: z.object({ id: positiveIntIdSchema }),
      body: {
        required: true,
        content: { 'application/json': { schema: seatReleaseRequestSchema } },
      },
    },
    responses: {
      200: {
        description: 'Seats released',
        content: {
          'application/json': {
            schema: z.object({ data: z.object({ releasedCount: z.number().int() }) }),
          },
        },
      },
      422: problemResp('Invalid hold token'),
      500: problemResp('Internal server error'),
    },
  });

  // Pricing & Concessions
  registry.registerPath({
    method: 'get',
    path: '/api/v1/concessions',
    operationId: 'listConcessions',
    tags: ['Pricing'],
    summary: 'List active popcorn and drink combos',
    description: 'Returns available concession combos and snacks with VND pricing.',
    security: [],
    responses: {
      200: {
        description: 'Concessions list',
        content: { 'application/json': { schema: z.object({ data: z.array(ConcessionSchema) }) } },
      },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/pricing/calculate',
    operationId: 'calculateBookingPrice',
    tags: ['Pricing'],
    summary: 'Calculate ticket and concession prices server-side',
    description: 'Computes itemized seat prices (by seat type, format, weekend/prime-time surcharges) and concession subtotals in VND.',
    security: [],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: pricingCalculateRequestSchema } },
      },
    },
    responses: {
      200: {
        description: 'Calculated pricing breakdown',
        content: { 'application/json': { schema: z.object({ data: PricingBreakdownSchema }) } },
      },
      404: problemResp('Showtime not found'),
      422: problemResp('Invalid seats or concessions'),
      500: problemResp('Internal server error'),
    },
  });

  // Bookings (Customer & Guest)
  registry.registerPath({
    method: 'post',
    path: '/api/v1/bookings',
    operationId: 'createBooking',
    tags: ['Bookings'],
    summary: 'Create a ticket booking (Customer or Guest)',
    description: 'Creates a booking in a single transaction, validating orphan seat rules, computing totals server-side, and supporting Idempotency-Key.',
    security: [],
    request: {
      headers: z.object({
        'Idempotency-Key': z.string().max(255).optional(),
        'X-Hold-Token': z.string().optional(),
      }),
      body: {
        required: true,
        content: { 'application/json': { schema: createBookingRequestSchema } },
      },
    },
    responses: {
      201: {
        description: 'Booking created',
        content: { 'application/json': { schema: z.object({ data: BookingDtoSchema }) } },
      },
      404: problemResp('Showtime not found'),
      409: problemResp('Seats unavailable or conflict'),
      422: problemResp('Validation failed or orphan seat rule violated'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/bookings/lookup',
    operationId: 'lookupBooking',
    tags: ['Bookings'],
    summary: 'Look up a booking by booking code and contact info',
    description: 'Allows Guest or Customer to retrieve booking details with masked personal contact info.',
    security: [],
    request: { query: bookingLookupQuerySchema },
    responses: {
      200: {
        description: 'Masked booking details',
        content: { 'application/json': { schema: z.object({ data: BookingDtoSchema }) } },
      },
      400: problemResp('Invalid lookup parameters'),
      404: problemResp('Booking not found'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/bookings/my',
    operationId: 'listMyBookings',
    tags: ['Bookings'],
    summary: 'List bookings of the authenticated customer',
    description: 'Returns paginated booking history for the currently signed-in customer.',
    security: [{ bearerAuth: [] }],
    request: { query: paginationQuerySchema },
    responses: {
      200: {
        description: 'Customer booking history',
        content: {
          'application/json': {
            schema: z.object({
              data: z.array(BookingDtoSchema),
              meta: PaginationMetaSchema,
            }),
          },
        },
      },
      401: problemResp('Not authenticated'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/bookings/{code}',
    operationId: 'getBookingDetail',
    tags: ['Bookings'],
    summary: 'Get booking detail by code (with ownership check)',
    description: 'Returns booking detail if owned by the authenticated user or verified with guest contact.',
    security: [],
    request: { params: z.object({ code: bookingCodeSchema }) },
    responses: {
      200: {
        description: 'Booking detail',
        content: { 'application/json': { schema: z.object({ data: BookingDtoSchema }) } },
      },
      400: problemResp('Invalid booking code'),
      404: problemResp('Booking not found'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/bookings/{code}/cancel',
    operationId: 'cancelBooking',
    tags: ['Bookings'],
    summary: 'Cancel a booking according to cancellation policy',
    description: 'Cancels a booking if at least 2 hours before showtime, calculating refund percentage and releasing seats.',
    security: [],
    request: {
      params: z.object({ code: bookingCodeSchema }),
      body: {
        required: true,
        content: { 'application/json': { schema: cancelBookingRequestSchema } },
      },
    },
    responses: {
      200: {
        description: 'Booking cancelled',
        content: {
          'application/json': {
            schema: z.object({
              data: z.object({
                booking: BookingDtoSchema,
                cancellation: z.object({
                  canCancel: z.boolean(),
                  refundPercent: z.number().int(),
                  refundAmount: z.number().int(),
                  reason: z.string(),
                }),
              }),
            }),
          },
        },
      },
      404: problemResp('Booking not found'),
      409: problemResp('Booking cannot be cancelled under policy'),
      422: problemResp('Invalid cancellation payload'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/bookings/{code}/ticket',
    operationId: 'getBookingTickets',
    tags: ['Tickets'],
    summary: 'Get e-ticket QR codes for a booking',
    description: 'Returns booking summary and QR tickets with private no-store cache headers.',
    security: [],
    request: { params: z.object({ code: bookingCodeSchema }) },
    responses: {
      200: {
        description: 'Booking e-ticket details',
        content: { 'application/json': { schema: z.object({ data: z.any() }) } },
      },
      400: problemResp('Invalid booking code'),
      404: problemResp('Booking not found'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/tickets/scan',
    operationId: 'scanTicketCode',
    tags: ['Tickets'],
    summary: 'Verify and check in a ticket by QR code or booking code',
    description: 'Validates and checks in a paid ticket scoped to the staff or manager cinema.',
    security: [{ bearerAuth: [] }],
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: z.object({ code: z.string().trim().min(4).max(128) }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Ticket checked in successfully',
        content: { 'application/json': { schema: z.object({ data: z.any() }) } },
      },
      401: problemResp('Authentication required'),
      403: problemResp('Forbidden role'),
      404: problemResp('Ticket not found or outside cinema scope'),
      409: problemResp('Ticket already checked in'),
      422: problemResp('Invalid check-in payload or booking status'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/tickets/showtimes',
    operationId: 'listStaffShowtimes',
    tags: ['Tickets'],
    summary: 'List showtimes scoped to current staff or manager cinema',
    description: 'Returns paginated showtimes with check-in progress counters.',
    security: [{ bearerAuth: [] }],
    request: { query: paginationQuerySchema },
    responses: {
      200: {
        description: 'Paginated staff showtime list',
        content: {
          'application/json': {
            schema: z.object({ data: z.array(z.any()), meta: PaginationMetaSchema }),
          },
        },
      },
      401: problemResp('Authentication required'),
      403: problemResp('Forbidden role'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/tickets/showtimes/{showtimeId}/attendees',
    operationId: 'listShowtimeAttendees',
    tags: ['Tickets'],
    summary: 'List paid attendees for a showtime in staff cinema',
    description: 'Returns allowlisted attendee records scoped to staff cinema.',
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ showtimeId: positiveIntIdSchema }),
      query: paginationQuerySchema,
    },
    responses: {
      200: {
        description: 'Paginated attendee list',
        content: {
          'application/json': {
            schema: z.object({ data: z.any(), meta: PaginationMetaSchema }),
          },
        },
      },
      401: problemResp('Authentication required'),
      403: problemResp('Forbidden role'),
      404: problemResp('Showtime not found or outside cinema scope'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/webhooks/payment',
    operationId: 'receivePaymentWebhook',
    tags: ['Webhooks'],
    summary: 'Receive HMAC signed payment webhook from Payment Service',
    description: 'Verifies HMAC-SHA256 signature, 5 minute timestamp window, and event replay protection.',
    security: [],
    request: {
      headers: z.object({
        'x-webhook-signature': z.string(),
        'x-webhook-timestamp': z.string(),
        'x-webhook-event-id': z.string(),
      }),
      body: {
        required: true,
        content: {
          'application/json': {
            schema: z.object({
              bookingId: z.union([z.number().int(), z.string()]).optional(),
              bookingCode: z.string().optional(),
              status: z.string(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Webhook processed',
        content: { 'application/json': { schema: z.object({ data: z.any() }) } },
      },
      401: problemResp('Invalid or expired HMAC signature'),
      404: problemResp('Booking not found'),
      409: problemResp('Duplicate webhook event'),
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/share/movies/{slug}',
    operationId: 'renderMovieSharePage',
    tags: ['SSR Share'],
    summary: 'Render SSR Open Graph share page for a movie',
    description: 'Returns server-rendered HTML with Open Graph tags and escaped metadata.',
    security: [],
    request: { params: z.object({ slug: z.string().min(1) }) },
    responses: {
      200: { description: 'Rendered HTML page', content: { 'text/html': { schema: z.string() } } },
      404: { description: 'Movie not found', content: { 'text/html': { schema: z.string() } } },
      500: problemResp('Internal server error'),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/share/showtimes/{id}',
    operationId: 'renderShowtimeSharePage',
    tags: ['SSR Share'],
    summary: 'Render SSR Open Graph share page for a showtime',
    description: 'Returns server-rendered HTML with Open Graph tags and Vietnam formatted currency/time.',
    security: [],
    request: { params: z.object({ id: positiveIntIdSchema }) },
    responses: {
      200: { description: 'Rendered HTML page', content: { 'text/html': { schema: z.string() } } },
      404: { description: 'Showtime not found', content: { 'text/html': { schema: z.string() } } },
      500: problemResp('Internal server error'),
    },
  });

  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Cinema Core API',
      version: '1.0.0',
      description: 'Core Cinema Booking API generated automatically from shared Zod 4 schemas.',
      license: {
        name: 'MIT',
        identifier: 'MIT',
      },
    },
    servers: [
      {
        url: 'https://api.cinema.local',
        description: 'Core API server',
      },
    ],
    tags: [
      { name: 'System', description: 'Service health check' },
      { name: 'Movies', description: 'Movie catalog, search, and autocomplete' },
      { name: 'Cinemas', description: 'Cinema locations' },
      { name: 'Showtimes', description: 'Showtime filtering, live seat map, and temporary seat holds' },
      { name: 'Pricing', description: 'Ticket and concession price calculation' },
      { name: 'Bookings', description: 'Customer & Guest ticket booking, lookup, and cancellation' },
      { name: 'Tickets', description: 'E-ticket QR retrieval, staff check-in, and cinema-scoped attendee lists' },
      { name: 'Webhooks', description: 'HMAC-SHA256 signed server-to-server payment webhooks' },
      { name: 'SSR Share', description: 'Server-side rendered Open Graph movie and showtime share pages' },
    ],
  });
}

export function writeOpenApiYaml(outputPath) {
  const doc = buildOpenApiDocument();
  const yamlText = YAML.stringify(doc, { lineWidth: 120 });
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, yamlText, 'utf8');
  return outputPath;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outPath = path.resolve(__dirname, '../../../../docs/openapi/api.openapi.yaml');
  writeOpenApiYaml(outPath);
  console.log(`Generated OpenAPI 3.1 spec at ${outPath}`);
}
