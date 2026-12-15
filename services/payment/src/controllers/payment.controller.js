import {
  createPaymentSessionSchema,
  confirmPaymentSchema,
  refundPaymentSchema,
  sendProblem
} from '@cinema/shared-s2s';

export function createPaymentController(paymentService) {
  return {
    async createSession(req, res, next) {
      try {
        const parsed = createPaymentSessionSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid payment session payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }
        const session = await paymentService.createSession(parsed.data);
        return res.status(201).json({ data: session });
      } catch (err) {
        return next(err);
      }
    },

    async getSession(req, res, next) {
      try {
        const session = await paymentService.getSessionById(req.params.sessionId);
        if (!session) {
          return sendProblem(res, req, 404, 'Payment session not found', { code: 'NOT_FOUND' });
        }
        return res.json({ data: session });
      } catch (err) {
        return next(err);
      }
    },

    async confirmSession(req, res, next) {
      try {
        const parsed = confirmPaymentSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid payment confirmation payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }
        const result = await paymentService.confirmSession(
          req.params.sessionId,
          parsed.data,
          req.requestId
        );
        return res.json({ data: result });
      } catch (err) {
        if (err.statusCode) {
          return sendProblem(res, req, err.statusCode, err.message, { code: err.code });
        }
        return next(err);
      }
    },

    async refundSession(req, res, next) {
      try {
        const parsed = refundPaymentSchema.safeParse(req.body || {});
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid refund payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }
        const result = await paymentService.refundSession(
          req.params.sessionId,
          parsed.data,
          req.requestId
        );
        return res.json({ data: result });
      } catch (err) {
        if (err.statusCode) {
          return sendProblem(res, req, err.statusCode, err.message, { code: err.code });
        }
        return next(err);
      }
    }
  };
}
