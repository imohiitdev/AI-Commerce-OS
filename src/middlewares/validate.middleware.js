import { validationResult } from 'express-validator';
import { ValidationError } from '../utils/ApiError.js';

export function validate(validations) {
  return async (req, res, next) => {
    await Promise.all(validations.map((validation) => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    const details = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));

    return next(new ValidationError(details));
  };
}

export default validate;
