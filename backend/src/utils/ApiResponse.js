export class ApiResponse {
  constructor(statusCode, success, message, data = null, errors = null) {
    this.statusCode = statusCode;
    this.success = success;
    this.message = message;
    if (data !== null) this.data = data;
    if (errors !== null) this.errors = errors;
  }

  static success(data, message = 'Success', statusCode = 200) {
    return new ApiResponse(statusCode, true, message, data);
  }

  static error(message = 'An error occurred', statusCode = 500, errors = null) {
    return new ApiResponse(statusCode, false, message, null, errors);
  }
}

export default ApiResponse;

/**
 * Dual-mode success helper used across controllers.
 *  - successResponse(res, { data, message })  -> sends the HTTP response
 *  - successResponse(data, message)           -> returns a payload object
 * This unifies the two conventions present in the controller layer without
 * forcing a rewrite of every call site.
 */
export const successResponse = (first, second, third) => {
  const isExpressRes =
    first && typeof first.status === 'function' && typeof first.json === 'function';

  if (isExpressRes) {
    const res = first;
    const opts = second || {};
    const statusCode = opts.statusCode || 200;
    const payload = { success: true, message: opts.message || 'Success' };
    if (opts.data !== undefined) payload.data = opts.data;
    return res.status(statusCode).json(payload);
  }

  const data = first;
  const message = typeof second === 'string' ? second : 'Success';
  return { success: true, message, data };
};
