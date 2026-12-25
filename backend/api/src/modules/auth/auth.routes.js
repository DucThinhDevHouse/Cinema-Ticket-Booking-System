import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth.js';
import { verifyOrigin } from '../../middlewares/csrf.js';
import { cacheControl } from '../../middlewares/cache-control.js';
import { authLimiter } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import {
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from '../../errors/app-error.js';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_DAYS,
  clearRefreshCookie,
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  setRefreshCookie,
  signAccessToken,
  toUserDto,
  verifyGoogleIdToken,
  verifyPassword,
} from './auth.service.js';
import { dispatchVerificationEmail } from '../webhooks/payment-webhook.routes.js';

const registerSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ').max(255),
  password: z
    .string()
    .min(8, 'Mật khẩu tối thiểu 8 ký tự')
    .max(128, 'Mật khẩu tối đa 128 ký tự'),
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(0|\+84)[0-9]{9,10}$/, 'Số điện thoại không hợp lệ')
    .optional()
    .or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

const googleLoginSchema = z.object({
  credential: z.string().min(20, 'Google ID token không hợp lệ'),
});

const verifyEmailSchema = z.object({
  token: z.string().min(10, 'Token xác thực không hợp lệ'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Token đặt lại mật khẩu không hợp lệ'),
  newPassword: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự').max(128),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^(0|\+84)[0-9]{9,10}$/, 'Số điện thoại không hợp lệ')
    .optional()
    .or(z.literal('')),
});

export function createAuthRouter(store, options = {}) {
  const router = express.Router();
  const isProd = process.env.NODE_ENV === 'production';
  const verifyGoogle = options.verifyGoogleToken || verifyGoogleIdToken;

  // POST /api/v1/auth/register
  router.post(
    '/auth/register',
    authLimiter,
    cacheControl('no-store'),
    validateBody(registerSchema),
    async (req, res) => {
      const { email, password, fullName, phone } = req.body;
      const passwordHash = await hashPassword(password);
      const user = await store.createUser({
        email,
        passwordHash,
        fullName,
        phone: phone || null,
        role: 'customer',
        isVerified: false,
      });

      const rawToken = generateOpaqueToken();
      await store.createEmailVerificationToken({
        userId: user.id,
        tokenHash: hashOpaqueToken(rawToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      await store.logAudit({
        userId: user.id,
        action: 'auth.register',
        resource: 'user',
        resourceId: user.id,
        ipAddress: req.ip,
      });

      const webBaseUrl = (
        process.env.WEB_APP_URL ||
        (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173').split(',')[0]
      ).trim().replace(/\/$/, '');
      const verifyUrl = `${webBaseUrl}/login?verifyToken=${encodeURIComponent(rawToken)}`;

      await dispatchVerificationEmail({
        to: user.email,
        fullName: user.fullName,
        verifyUrl,
        requestId: req.id,
        log: req.log,
      });

      res.status(201).json({
        data: {
          user: toUserDto(user),
          message: 'Đăng ký thành công. Vui lòng xác thực email để kích hoạt tài khoản.',
          ...(isProd ? {} : { verificationToken: rawToken }),
        },
      });
    }
  );

  // POST /api/v1/auth/verify-email
  router.post(
    '/auth/verify-email',
    cacheControl('no-store'),
    validateBody(verifyEmailSchema),
    async (req, res) => {
      const record = await store.consumeEmailVerificationToken(hashOpaqueToken(req.body.token));
      if (!record) {
        throw new BadRequestError('Token xác thực không hợp lệ hoặc đã hết hạn');
      }
      const user = await store.updateUser(record.userId, { isVerified: true });
      res.json({
        data: {
          user: toUserDto(user),
          message: 'Xác thực email thành công',
        },
      });
    }
  );

  // POST /api/v1/auth/login
  router.post(
    '/auth/login',
    authLimiter,
    cacheControl('no-store'),
    validateBody(loginSchema),
    async (req, res) => {
      const { email, password } = req.body;
      const user = await store.findUserByEmail(email);
      if (!user) {
        throw new UnauthorizedError('Email hoặc mật khẩu không chính xác');
      }
      if (user.isLocked) {
        throw new ForbiddenError('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        throw new UnauthorizedError('Email hoặc mật khẩu không chính xác');
      }

      const accessToken = await signAccessToken(user);
      const rawRefresh = generateOpaqueToken();
      const familyId = crypto.randomUUID();
      await store.createRefreshToken({
        userId: user.id,
        familyId,
        tokenHash: hashOpaqueToken(rawRefresh),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
        userAgent: req.get('User-Agent'),
        ipAddress: req.ip,
      });

      setRefreshCookie(res, rawRefresh);

      await store.logAudit({
        userId: user.id,
        action: 'auth.login',
        resource: 'user',
        resourceId: user.id,
        ipAddress: req.ip,
      });

      res.json({
        data: {
          accessToken,
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
          user: toUserDto(user),
        },
      });
    }
  );

  // POST /api/v1/auth/google — Sign in / Sign up via Google ID Token
  router.post(
    '/auth/google',
    authLimiter,
    cacheControl('no-store'),
    validateBody(googleLoginSchema),
    async (req, res) => {
      const profile = await verifyGoogle(req.body.credential);
      let user = await store.findUserByEmail(profile.email);

      if (user) {
        if (user.isLocked) {
          throw new ForbiddenError('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
        }
        if (!user.isVerified) {
          user = await store.updateUser(user.id, { isVerified: true });
        }
      } else {
        const randomPasswordHash = await hashPassword(generateOpaqueToken());
        user = await store.createUser({
          email: profile.email,
          passwordHash: randomPasswordHash,
          fullName: profile.fullName,
          phone: null,
          role: 'customer',
          isVerified: true,
        });
      }

      const accessToken = await signAccessToken(user);
      const rawRefresh = generateOpaqueToken();
      const familyId = crypto.randomUUID();
      await store.createRefreshToken({
        userId: user.id,
        familyId,
        tokenHash: hashOpaqueToken(rawRefresh),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
        userAgent: req.get('User-Agent'),
        ipAddress: req.ip,
      });

      setRefreshCookie(res, rawRefresh);

      await store.logAudit({
        userId: user.id,
        action: 'auth.google_login',
        resource: 'user',
        resourceId: user.id,
        ipAddress: req.ip,
      });

      res.json({
        data: {
          accessToken,
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
          user: toUserDto(user),
        },
      });
    }
  );

  // POST /api/v1/auth/refresh — rotates refresh token & detects reuse
  router.post(
    '/auth/refresh',
    verifyOrigin,
    cacheControl('no-store'),
    async (req, res) => {
      const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
      if (!rawRefresh) {
        throw new UnauthorizedError('Không tìm thấy refresh token');
      }

      const tokenHash = hashOpaqueToken(rawRefresh);
      const record = await store.findRefreshTokenByHash(tokenHash);
      if (!record) {
        clearRefreshCookie(res);
        throw new UnauthorizedError('Refresh token không hợp lệ');
      }

      // Reuse detection: token was already revoked/rotated -> revoke entire family!
      if (record.revokedAt) {
        await store.revokeRefreshTokenFamily(record.familyId);
        clearRefreshCookie(res);
        throw new UnauthorizedError('Phát hiện dùng lại refresh token cũ. Toàn bộ phiên đã bị thu hồi.');
      }

      if (new Date(record.expiresAt).getTime() <= Date.now()) {
        await store.revokeRefreshTokenFamily(record.familyId);
        clearRefreshCookie(res);
        throw new UnauthorizedError('Refresh token đã hết hạn');
      }

      const user = await store.findUserById(record.userId);
      if (!user || user.isLocked) {
        await store.revokeRefreshTokenFamily(record.familyId);
        clearRefreshCookie(res);
        throw new UnauthorizedError('Tài khoản không khả dụng hoặc đã bị khóa');
      }

      // Rotate refresh token within same family
      const nextRawRefresh = generateOpaqueToken();
      const nextHash = hashOpaqueToken(nextRawRefresh);
      await store.markRefreshTokenReplaced(tokenHash, nextHash);
      await store.createRefreshToken({
        userId: user.id,
        familyId: record.familyId,
        tokenHash: nextHash,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
        userAgent: req.get('User-Agent'),
        ipAddress: req.ip,
      });

      const accessToken = await signAccessToken(user);
      setRefreshCookie(res, nextRawRefresh);

      res.json({
        data: {
          accessToken,
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
          user: toUserDto(user),
        },
      });
    }
  );

  // POST /api/v1/auth/logout
  router.post(
    '/auth/logout',
    verifyOrigin,
    cacheControl('no-store'),
    async (req, res) => {
      const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
      if (rawRefresh) {
        const record = await store.findRefreshTokenByHash(hashOpaqueToken(rawRefresh));
        if (record) {
          await store.revokeRefreshTokenFamily(record.familyId);
        }
      }
      clearRefreshCookie(res);
      res.status(204).end();
    }
  );

  // POST /api/v1/auth/forgot-password
  router.post(
    '/auth/forgot-password',
    authLimiter,
    cacheControl('no-store'),
    validateBody(forgotPasswordSchema),
    async (req, res) => {
      const user = await store.findUserByEmail(req.body.email);
      let resetToken = null;
      if (user && !user.isLocked) {
        resetToken = generateOpaqueToken();
        await store.createPasswordResetToken({
          userId: user.id,
          tokenHash: hashOpaqueToken(resetToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        });
      }

      res.json({
        data: {
          message: 'Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi.',
          ...(isProd || !resetToken ? {} : { resetToken }),
        },
      });
    }
  );

  // POST /api/v1/auth/reset-password
  router.post(
    '/auth/reset-password',
    authLimiter,
    cacheControl('no-store'),
    validateBody(resetPasswordSchema),
    async (req, res) => {
      const record = await store.consumePasswordResetToken(hashOpaqueToken(req.body.token));
      if (!record) {
        throw new BadRequestError('Token đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
      }
      const passwordHash = await hashPassword(req.body.newPassword);
      await store.updateUser(record.userId, { passwordHash });
      await store.revokeAllUserRefreshTokens(record.userId);
      clearRefreshCookie(res);
      res.json({ data: { message: 'Đặt lại mật khẩu thành công' } });
    }
  );

  // POST /api/v1/auth/change-password
  router.post(
    '/auth/change-password',
    authenticate,
    cacheControl('no-store'),
    validateBody(changePasswordSchema),
    async (req, res) => {
      const user = await store.findUserById(req.user.id);
      if (!user) throw new UnauthorizedError('Không tìm thấy tài khoản');

      const ok = await verifyPassword(req.body.currentPassword, user.passwordHash);
      if (!ok) {
        throw new BadRequestError('Mật khẩu hiện tại không chính xác');
      }

      const passwordHash = await hashPassword(req.body.newPassword);
      await store.updateUser(user.id, { passwordHash });
      await store.revokeAllUserRefreshTokens(user.id);
      clearRefreshCookie(res);

      res.json({ data: { message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.' } });
    }
  );

  // GET /api/v1/auth/me
  router.get('/auth/me', authenticate, cacheControl('no-store'), async (req, res) => {
    const user = await store.findUserById(req.user.id);
    if (!user) throw new UnauthorizedError('Không tìm thấy tài khoản');
    res.json({ data: toUserDto(user) });
  });

  // PATCH /api/v1/auth/me
  router.patch(
    '/auth/me',
    authenticate,
    cacheControl('no-store'),
    validateBody(updateProfileSchema),
    async (req, res) => {
      const updated = await store.updateUser(req.user.id, {
        fullName: req.body.fullName,
        phone: req.body.phone === '' ? null : req.body.phone,
      });
      res.json({ data: toUserDto(updated) });
    }
  );

  return router;
}
