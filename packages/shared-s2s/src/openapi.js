import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  extendZodWithOpenApi
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  createPaymentSessionSchema,
  confirmPaymentSchema,
  refundPaymentSchema,
  sendVerificationEmailSchema,
  sendTicketEmailSchema,
  sendBookingCancelledEmailSchema,
  checkinScanSchema,
  paginationQuerySchema
} from './schemas.js';

extendZodWithOpenApi(z);

const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  timestamp: z.string()
}).openapi('HealthResponse');

const problemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  instance: z.string(),
  requestId: z.string().optional(),
  errors: z.any().optional()
}).openapi('ProblemDetails');

const paginationMetaSchema = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int()
}).openapi('PaginationMeta');

const problemResp = (description) => ({
  description,
  content: { 'application/problem+json': { schema: problemDetailsSchema } }
});

const paymentSessionDataSchema = z.object({
  id: z.string(),
  bookingId: z.string(),
  bookingCode: z.string(),
  amount: z.number().int(),
  currency: z.string(),
  customerEmail: z.string(),
  returnUrl: z.string().nullable(),
  status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED']),
  failureReason: z.string().nullable(),
  webhookEventId: z.string().nullable(),
  webhookStatus: z.string()
}).openapi('PaymentSession');

const notificationAcceptedSchema = z.object({
  data: z.object({
    accepted: z.boolean(),
    messageId: z.string().nullable()
  })
}).openapi('NotificationAccepted');

const checkinScanResponseSchema = z.object({
  data: z.object({
    status: z.literal('VALID'),
    ticket: z.object({
      ticketId: z.union([z.number().int(), z.string()]),
      bookingCode: z.string(),
      qrCode: z.string(),
      seatCode: z.string(),
      customerName: z.string(),
      movieTitle: z.string(),
      cinemaId: z.union([z.number().int(), z.string()]),
      cinemaName: z.string(),
      roomName: z.string(),
      showtimeId: z.union([z.number().int(), z.string()]),
      showtimeStart: z.string(),
      checkedIn: z.boolean(),
      checkedInAt: z.string().nullable()
    })
  })
}).openapi('CheckinScanResponse');

const attendeesResponseSchema = z.object({
  data: z.object({
    showtime: z.object({
      showtimeId: z.union([z.number().int(), z.string()]),
      cinemaId: z.union([z.number().int(), z.string()]),
      cinemaName: z.string(),
      roomName: z.string(),
      movieTitle: z.string(),
      showtimeStart: z.string(),
      totalTickets: z.number().int(),
      checkedInCount: z.number().int()
    }),
    attendees: z.array(z.object({
      ticketId: z.union([z.number().int(), z.string()]),
      bookingCode: z.string(),
      seatCode: z.string(),
      customerName: z.string(),
      customerEmail: z.string(),
      bookingStatus: z.string(),
      checkedIn: z.boolean(),
      checkedInAt: z.string().nullable()
    }))
  }),
  meta: paginationMetaSchema
}).openapi('AttendeesResponse');

function buildDoc(registry, { title, description, serverUrl }) {
  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title,
      version: '1.0.0',
      description,
      license: { name: 'MIT', identifier: 'MIT' }
    },
    servers: [{ url: serverUrl }]
  });
}

export function generatePaymentOpenApi() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'apiKeyAuth', {
    type: 'apiKey',
    in: 'header',
    name: 'X-Api-Key'
  });

  registry.registerPath({
    method: 'get',
    path: '/health',
    operationId: 'getPaymentHealth',
    summary: 'Payment service health check',
    description: 'Returns the health status of the Payment service.',
    security: [],
    responses: {
      200: { description: 'Healthy', content: { 'application/json': { schema: healthResponseSchema } } },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/payments/intents',
    operationId: 'createPaymentIntent',
    summary: 'Create a mock payment session',
    description: 'Creates a payment intent or session for a booking using timing-safe API key authentication.',
    security: [{ apiKeyAuth: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: createPaymentSessionSchema.openapi('CreatePaymentSessionInput') } }
      }
    },
    responses: {
      201: { description: 'Payment session created', content: { 'application/json': { schema: z.object({ data: paymentSessionDataSchema }) } } },
      400: problemResp('Invalid request payload'),
      401: problemResp('Invalid API key'),
      413: problemResp('Payload too large'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/payments/{sessionId}',
    operationId: 'getPaymentById',
    summary: 'Retrieve payment session details',
    description: 'Returns details of a payment session by its ID.',
    security: [],
    request: {
      params: z.object({ sessionId: z.string().min(1) })
    },
    responses: {
      200: { description: 'Payment session found', content: { 'application/json': { schema: z.object({ data: paymentSessionDataSchema }) } } },
      404: problemResp('Payment session not found'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/payments/{sessionId}/confirm',
    operationId: 'confirmPaymentById',
    summary: 'Confirm payment outcome and dispatch HMAC webhook to Core API',
    description: 'Finalizes a pending payment session and dispatches an HMAC-SHA256 signed webhook.',
    security: [],
    request: {
      params: z.object({ sessionId: z.string().min(1) }),
      body: {
        required: true,
        content: { 'application/json': { schema: confirmPaymentSchema.openapi('ConfirmPaymentInput') } }
      }
    },
    responses: {
      200: { description: 'Payment confirmed', content: { 'application/json': { schema: z.object({ data: paymentSessionDataSchema }) } } },
      400: problemResp('Invalid payload'),
      404: problemResp('Payment session not found'),
      409: problemResp('Payment session already finalized'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/payments/{sessionId}/refund',
    operationId: 'refundPaymentById',
    summary: 'Refund a succeeded payment session',
    description: 'Marks a succeeded payment as refunded and notifies Core API via signed webhook.',
    security: [{ apiKeyAuth: [] }],
    request: {
      params: z.object({ sessionId: z.string().min(1) }),
      body: {
        required: false,
        content: { 'application/json': { schema: refundPaymentSchema.openapi('RefundPaymentInput') } }
      }
    },
    responses: {
      200: { description: 'Payment refunded', content: { 'application/json': { schema: z.object({ data: paymentSessionDataSchema }) } } },
      400: problemResp('Invalid payload'),
      401: problemResp('Invalid API key'),
      404: problemResp('Payment session not found'),
      409: problemResp('Payment cannot be refunded'),
      500: problemResp('Internal server error')
    }
  });

  return buildDoc(registry, {
    title: 'Cinema Payment Service API',
    description: 'Mock payment session management, refunds, and HMAC signed webhook dispatch.',
    serverUrl: 'https://payment.cinema.local'
  });
}

export function generateNotificationOpenApi() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'serviceTokenAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT'
  });

  registry.registerPath({
    method: 'get',
    path: '/health',
    operationId: 'getNotificationHealth',
    summary: 'Notification service health check',
    description: 'Returns the health status of the Notification service.',
    security: [],
    responses: {
      200: { description: 'Healthy', content: { 'application/json': { schema: healthResponseSchema } } },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/notifications/verify-email',
    operationId: 'sendVerificationEmail',
    summary: 'Send account verification email',
    description: 'Sends an HTML-escaped verification email protected by an Ed25519 service token.',
    security: [{ serviceTokenAuth: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: sendVerificationEmailSchema.openapi('SendVerificationEmailInput') } }
      }
    },
    responses: {
      202: { description: 'Email accepted', content: { 'application/json': { schema: notificationAcceptedSchema } } },
      400: problemResp('Invalid payload'),
      401: problemResp('Invalid or wrong audience token'),
      403: problemResp('Insufficient scope'),
      500: problemResp('Internal server error')
    }
  });

  const registerTicketEmailPath = (pathStr, operationId) => {
    registry.registerPath({
      method: 'post',
      path: pathStr,
      operationId,
      summary: 'Send e-ticket email with embedded QR code',
      description: 'Generates a QR code PNG and sends an HTML-escaped e-ticket email.',
      security: [{ serviceTokenAuth: [] }],
      request: {
        body: {
          required: true,
          content: { 'application/json': { schema: sendTicketEmailSchema.openapi('SendTicketEmailInput') } }
        }
      },
      responses: {
        202: { description: 'Ticket email accepted', content: { 'application/json': { schema: notificationAcceptedSchema } } },
        400: problemResp('Invalid payload'),
        401: problemResp('Invalid service token'),
        403: problemResp('Insufficient scope'),
        500: problemResp('Internal server error')
      }
    });
  };

  registerTicketEmailPath('/api/v1/notifications/e-ticket', 'sendETicketEmail');
  registerTicketEmailPath('/api/v1/notifications/ticket-email', 'sendTicketEmail');

  registry.registerPath({
    method: 'post',
    path: '/api/v1/notifications/booking-cancelled',
    operationId: 'sendBookingCancelledEmail',
    summary: 'Send booking cancellation confirmation email',
    description: 'Sends an HTML-escaped cancellation and refund confirmation email.',
    security: [{ serviceTokenAuth: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: sendBookingCancelledEmailSchema.openapi('SendBookingCancelledEmailInput') } }
      }
    },
    responses: {
      202: { description: 'Cancellation email accepted', content: { 'application/json': { schema: notificationAcceptedSchema } } },
      400: problemResp('Invalid payload'),
      401: problemResp('Invalid service token'),
      403: problemResp('Insufficient scope'),
      500: problemResp('Internal server error')
    }
  });

  return buildDoc(registry, {
    title: 'Cinema Notification Service API',
    description: 'Internal email notification service protected by Ed25519 service tokens.',
    serverUrl: 'https://notification.cinema.local'
  });
}

export function generateCheckinOpenApi() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT'
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/tickets/scan',
    operationId: 'scanTicketCode',
    summary: 'Verify and check in a ticket by QR code or booking code',
    description: 'Validates and checks in a paid ticket scoped to the staff or manager cinema.',
    security: [{ bearerAuth: [] }],
    request: {
      body: {
        required: true,
        content: { 'application/json': { schema: checkinScanSchema.openapi('CheckinScanInput') } }
      }
    },
    responses: {
      200: { description: 'Ticket valid and checked in', content: { 'application/json': { schema: checkinScanResponseSchema } } },
      400: problemResp('Invalid payload'),
      401: problemResp('Authentication required'),
      403: problemResp('Forbidden role'),
      404: problemResp('Ticket not found or outside staff cinema'),
      409: problemResp('Ticket already checked in'),
      422: problemResp('Booking status invalid for check-in'),
      429: problemResp('Rate limit exceeded'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/tickets/showtimes',
    operationId: 'listStaffShowtimes',
    summary: 'List showtimes scoped to current staff or manager cinema',
    description: 'Returns paginated showtimes with ticket check-in counts for the assigned cinema.',
    security: [{ bearerAuth: [] }],
    request: {
      query: paginationQuerySchema
    },
    responses: {
      200: {
        description: 'Showtime list',
        content: {
          'application/json': {
            schema: z.object({ data: z.array(z.any()), meta: paginationMetaSchema })
          }
        }
      },
      400: problemResp('Invalid pagination query'),
      401: problemResp('Authentication required'),
      403: problemResp('Forbidden role'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/tickets/showtimes/{showtimeId}/attendees',
    operationId: 'listShowtimeAttendees',
    summary: 'List paid attendees for a showtime in staff cinema',
    description: 'Returns paginated allowlisted attendee DTOs scoped to the staff cinema with no-store caching.',
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ showtimeId: z.string().min(1) }),
      query: paginationQuerySchema
    },
    responses: {
      200: { description: 'Attendee list', content: { 'application/json': { schema: attendeesResponseSchema } } },
      400: problemResp('Invalid pagination query'),
      401: problemResp('Authentication required'),
      403: problemResp('Forbidden role'),
      404: problemResp('Showtime not found or outside staff cinema'),
      500: problemResp('Internal server error')
    }
  });

  return buildDoc(registry, {
    title: 'Cinema Tickets & Check-in Module API',
    description: 'Staff and manager ticket QR check-in and cinema scoped attendee endpoints mounted in Core API.',
    serverUrl: 'https://api.cinema.local'
  });
}

export function generateSsrShareOpenApi() {
  const registry = new OpenAPIRegistry();

  registry.registerPath({
    method: 'get',
    path: '/health',
    operationId: 'getSsrShareHealth',
    summary: 'SSR share health check',
    description: 'Returns the health status of the standalone SSR share service.',
    security: [],
    responses: {
      200: { description: 'Healthy', content: { 'application/json': { schema: healthResponseSchema } } },
      400: problemResp('Bad request'),
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'get',
    path: '/share/movies/{slug}',
    operationId: 'renderMovieSharePage',
    summary: 'Render Open Graph HTML share page for a movie',
    description: 'Renders server-side HTML with Open Graph tags and escaped fields for a movie.',
    security: [],
    request: {
      params: z.object({ slug: z.string().min(1) })
    },
    responses: {
      200: { description: 'Rendered HTML page', content: { 'text/html': { schema: z.string() } } },
      404: { description: 'Movie not found', content: { 'text/html': { schema: z.string() } } },
      500: problemResp('Internal server error')
    }
  });

  registry.registerPath({
    method: 'get',
    path: '/share/showtimes/{id}',
    operationId: 'renderShowtimeSharePage',
    summary: 'Render Open Graph HTML share page for a showtime',
    description: 'Renders server-side HTML with Open Graph tags and Vietnam formatted time and currency.',
    security: [],
    request: {
      params: z.object({ id: z.string().min(1) })
    },
    responses: {
      200: { description: 'Rendered HTML page', content: { 'text/html': { schema: z.string() } } },
      404: { description: 'Showtime not found', content: { 'text/html': { schema: z.string() } } },
      500: problemResp('Internal server error')
    }
  });

  return buildDoc(registry, {
    title: 'Cinema SSR Share API',
    description: 'Server side rendered Open Graph share routes mounted inside Core API.',
    serverUrl: 'https://api.cinema.local'
  });
}
