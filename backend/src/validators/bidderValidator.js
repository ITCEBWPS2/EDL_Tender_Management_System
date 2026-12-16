const Joi = require('joi');
const { isEmailLike, isPhoneLike } = require('../utils/supplierBookParser');
const { normalizeSriLankanPhone } = require('../utils/phone');

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false, allowUnknown: true });
  if (error) {
    const message = error.details.map((d) => d.message).join(', ');
    return res.status(400).json({ message });
  }
  next();
};

const companyNameCheck = (value, helpers) => {
  const s = String(value || '').trim();
  if (!s) return helpers.error('any.required');
  if (s.length < 2) return helpers.message('Company name must be at least 2 characters');
  if (/^[\s.,;:\-/]+$/.test(s)) return helpers.message('Company name cannot be punctuation only');
  if (isEmailLike(s)) return helpers.message('Company name cannot be an email address');
  if (isPhoneLike(s)) return helpers.message('Company name cannot be a phone number');
  return s;
};

const emailsFieldCheck = (value, helpers) => {
  const s = String(value || '').trim();
  if (!s) return '';
  const parts = s.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts) {
    if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(p)) {
      return helpers.message(`Invalid email address: ${p}`);
    }
  }
  return s;
};

const phoneFieldCheck = (value, helpers) => {
  const s = String(value || '').trim();
  if (!s) return '';
  const parts = s.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts) {
    const res = normalizeSriLankanPhone(p);
    if (res.status === 'invalid') {
      return helpers.message(
        `Invalid contact number "${p}". Use Sri Lankan format (e.g. +94771234567 or 0771234567)`
      );
    }
  }
  return s;
};

const createBidderSchema = Joi.object({
  name: Joi.string().trim().required().custom(companyNameCheck),
  email: Joi.string().allow('', null).custom(emailsFieldCheck),
  emails: Joi.array().items(Joi.string().allow('')).optional(),
  address: Joi.string().allow('', null),
  contact: Joi.string().allow('', null).custom(phoneFieldCheck),
  phone: Joi.string().allow('', null).custom(phoneFieldCheck),
  phones: Joi.array().items(Joi.string().allow('')).optional(),
  fax: Joi.string().allow('', null),
  categories: Joi.array().optional(),
  areas: Joi.array().items(Joi.string().allow('')).optional(),
  registrationNo: Joi.string().allow('', null),
  notes: Joi.string().allow('', null),
  source: Joi.string().valid('registration_book_2026', 'manual', 'excel', '').optional()
});

const updateBidderSchema = Joi.object({
  name: Joi.string().trim().allow('', null).custom((val, helpers) => {
    if (val === undefined || val === null || val === '') return val;
    return companyNameCheck(val, helpers);
  }),
  email: Joi.string().allow('', null).custom(emailsFieldCheck),
  emails: Joi.array().items(Joi.string().allow('')).optional(),
  address: Joi.string().allow('', null),
  contact: Joi.string().allow('', null).custom(phoneFieldCheck),
  phone: Joi.string().allow('', null).custom(phoneFieldCheck),
  phones: Joi.array().items(Joi.string().allow('')).optional(),
  fax: Joi.string().allow('', null),
  categories: Joi.array().optional(),
  areas: Joi.array().items(Joi.string().allow('')).optional(),
  registrationNo: Joi.string().allow('', null),
  notes: Joi.string().allow('', null),
  source: Joi.string().valid('registration_book_2026', 'manual', 'excel', '').optional()
});

exports.validateCreateBidder = validate(createBidderSchema);
exports.validateUpdateBidder = validate(updateBidderSchema);
