import * as authService from './auth.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AuthError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { config } from '../../config/env.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_PATH = '/api/v1/auth';

function parseDurationToMs(duration) {
  const match = /^(\d+)(s|m|h|d)$/.exec(duration);
  if (!match) {
    // eslint-disable-next-line no-console
    console.error(`Invalid duration format in config: "${duration}". Defaulting to 7 days.`);
    return 7 * 24 * 60 * 60 * 1000;
  }
  const [, amount, unit] = match;
  const unitMs = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return parseInt(amount, 10) * unitMs[unit];
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    maxAge: parseDurationToMs(config.jwt.refreshExpiry),
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
}

export const register = asyncHandler(async (req, res) => {
  const { email, password, name } = req.body;
  const result = await authService.register({
    email,
    password,
    name,
    deviceInfo: req.headers['user-agent'] || null,
  });

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, HTTP_STATUS.CREATED, { user: result.user, accessToken: result.accessToken });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login({
    email,
    password,
    deviceInfo: req.headers['user-agent'] || null,
  });

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, HTTP_STATUS.OK, { user: result.user, accessToken: result.accessToken });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) {
    throw new AuthError('Refresh token is required.', ERROR_CODES.INVALID_REFRESH_TOKEN);
  }

  const result = await authService.refresh(token, {
    deviceInfo: req.headers['user-agent'] || null,
  });

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, HTTP_STATUS.OK, { accessToken: result.accessToken });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (token) {
    await authService.logout(token);
  }
  clearRefreshCookie(res);
  sendSuccess(res, HTTP_STATUS.OK, { message: 'Logged out.' });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user.id);
  clearRefreshCookie(res);
  sendSuccess(res, HTTP_STATUS.OK, { message: 'All sessions logged out.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword({ userId: req.user.id, currentPassword, newPassword });
  sendSuccess(res, HTTP_STATUS.OK, { message: 'Password changed.' });
});

export default {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  changePassword,
};
