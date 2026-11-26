const Supplier = require('../models/Supplier');
const Joi = require('joi');

const supplierSchema = Joi.object({
  name: Joi.string().trim().required().messages({
    'string.empty': 'Supplier name is required'
  }),
  address: Joi.string().trim().allow('').default(''),
  contact: Joi.string().trim().allow('').default(''),
  email: Joi.string().trim().email({ tlds: false }).allow('').default(''),
  registrationNo: Joi.string().trim().allow('').default('')
});

exports.list = async (req, res, next) => {
  try {
    const suppliers = await Supplier.find({}).sort({ name: 1 });
    const formatted = suppliers.map(s => ({
      id: s._id.toString(),
      _id: s._id.toString(),
      name: s.name,
      address: s.address,
      contact: s.contact,
      email: s.email,
      registrationNo: s.registrationNo,
      createdAt: s.created_at,
      updatedAt: s.updated_at
    }));
    res.json(formatted);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { error, value } = supplierSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, curr) => {
          acc[curr.path[0]] = curr.message;
          return acc;
        }, {})
      });
    }

    const supplier = await Supplier.create(value);
    res.status(201).json({
      id: supplier._id.toString(),
      _id: supplier._id.toString(),
      name: supplier.name,
      address: supplier.address,
      contact: supplier.contact,
      email: supplier.email,
      registrationNo: supplier.registrationNo,
      createdAt: supplier.created_at,
      updatedAt: supplier.updated_at
    });
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    res.json({
      id: supplier._id.toString(),
      _id: supplier._id.toString(),
      name: supplier.name,
      address: supplier.address,
      contact: supplier.contact,
      email: supplier.email,
      registrationNo: supplier.registrationNo
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const { error, value } = supplierSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, curr) => {
          acc[curr.path[0]] = curr.message;
          return acc;
        }, {})
      });
    }

    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { $set: value },
      { new: true, runValidators: true }
    );

    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    res.json({
      id: supplier._id.toString(),
      _id: supplier._id.toString(),
      name: supplier.name,
      address: supplier.address,
      contact: supplier.contact,
      email: supplier.email,
      registrationNo: supplier.registrationNo,
      updatedAt: supplier.updated_at
    });
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const supplier = await Supplier.findByIdAndDelete(req.params.id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    res.json({ message: 'Supplier deleted successfully' });
  } catch (err) {
    next(err);
  }
};

