import { Router } from 'express';
import { createServiceTokenMiddleware } from '@cinema/shared-s2s';
import { createNotificationController } from '../controllers/notification.controller.js';

export function createNotificationRouter({ transporter, mailFrom, publicKeyPem }) {
  const router = Router();
  const controller = createNotificationController({ transporter, mailFrom });

  const requireServiceToken = createServiceTokenMiddleware({
    publicKeyPem,
    expectedAudience: 'notification-service',
    requiredScope: 'notifications:send'
  });

  router.post('/verify-email', requireServiceToken, controller.sendVerificationEmail);
  router.post('/e-ticket', requireServiceToken, controller.sendTicketEmail);
  router.post('/ticket-email', requireServiceToken, controller.sendTicketEmail);
  router.post('/booking-cancelled', requireServiceToken, controller.sendBookingCancelledEmail);
  router.post('/payment-otp', requireServiceToken, controller.sendPaymentOtpEmail);

  return router;
}
