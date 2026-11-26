const Joi = require('joi');

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false, allowUnknown: true });
  if (error) {
    const message = error.details.map(d => d.message).join(', ');
    return res.status(400).json({ message });
  }

  // Check unique member validation: Chairman and Members cannot be the same person
  const { member1, member2, member3, member4, chairman } = req.body;
  const chair = (member1 || chairman || '').trim();
  const m1 = (req.body.member1 !== undefined && chairman !== undefined ? req.body.member1 : member2 || '').trim();
  const m2 = (req.body.member2 !== undefined && chairman !== undefined ? req.body.member2 : member3 || '').trim();
  const m3 = (req.body.member3 !== undefined && chairman !== undefined ? req.body.member3 : member4 || '').trim();

  // If payload sent as { committeeNumber, chairman, member1, member2, member3 }
  const actualChair = chairman ? String(chairman).trim() : chair;
  const actualM1 = chairman ? String(req.body.member1 || '').trim() : (req.body.member2 || '').trim();
  const actualM2 = chairman ? String(req.body.member2 || '').trim() : (req.body.member3 || '').trim();
  const actualM3 = chairman ? String(req.body.member3 || '').trim() : (req.body.member4 || '').trim();

  const membersToCheck = [actualChair, actualM1, actualM2, actualM3].filter(Boolean);
  const normalizedLower = membersToCheck.map(m => m.toLowerCase());
  const uniqueSet = new Set(normalizedLower);
  if (uniqueSet.size !== normalizedLower.length) {
    return res.status(400).json({ message: 'A person cannot be assigned to multiple roles in the same committee' });
  }

  next();
};

const createCommitteeSchema = Joi.object({
  committeeNumber: Joi.string().trim().required(),
  committee_number: Joi.string().trim().optional(),
  chairman: Joi.string().trim().optional(),
  member1: Joi.string().trim().required(),
  member2: Joi.string().trim().required(),
  member3: Joi.string().trim().allow('', null).optional(),
  member4: Joi.string().trim().allow('', null).optional(),
  additionalMembers: Joi.array().items(Joi.string().allow('', null)).optional(),
  appointedDate: Joi.date().allow(null, '').optional(),
  status: Joi.string().allow('', null).optional()
});

const updateCommitteeSchema = Joi.object({
  committeeNumber: Joi.string().trim().allow('', null),
  committee_number: Joi.string().trim().allow('', null),
  chairman: Joi.string().trim().allow('', null),
  member1: Joi.string().trim().allow('', null),
  member2: Joi.string().trim().allow('', null),
  member3: Joi.string().trim().allow('', null),
  member4: Joi.string().trim().allow('', null).optional(),
  additionalMembers: Joi.array().items(Joi.string().allow('', null)).optional(),
  appointedDate: Joi.date().allow(null, '').optional(),
  status: Joi.string().allow('', null).optional()
});

exports.validateCreateCommittee = validate(createCommitteeSchema);
exports.validateUpdateCommittee = validate(updateCommitteeSchema);
