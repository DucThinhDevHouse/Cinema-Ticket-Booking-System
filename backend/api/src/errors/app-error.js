export class AppError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Yêu cầu không hợp lệ', details) {
    super(400, message, { code: 'BAD_REQUEST', details });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Chưa đăng nhập hoặc token không hợp lệ') {
    super(401, message, { code: 'UNAUTHORIZED' });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Bạn không có quyền thực hiện thao tác này') {
    super(403, message, { code: 'FORBIDDEN' });
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Không tìm thấy tài nguyên') {
    super(404, message, { code: 'NOT_FOUND' });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Xung đột dữ liệu', details) {
    super(409, message, { code: 'CONFLICT', details });
  }
}

export class ValidationError extends AppError {
  constructor(details = {}, message = 'Dữ liệu đầu vào không hợp lệ') {
    super(422, message, { code: 'VALIDATION_FAILED', details });
  }
}
