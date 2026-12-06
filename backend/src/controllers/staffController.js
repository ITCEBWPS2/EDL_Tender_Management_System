const mongoose = require('mongoose');
const Staff = require('../models/Staff');
const User = require('../models/user');
const Department = require('../models/Department');
const AuditLog = require('../utils/auditLogger');
const { validateEdlEmail, getEdlDomain } = require('../utils/edlEmailHelper');
const { extractStaffUnit } = require('../utils/becMemberFormatter');

const formatDepartment = (department) => {
  if (!department) return null;

  const id = department._id.toString();

  return {
    _id: id,
    id,
    name: department.name || '',
    code: department.code || '',
    description: department.description || '',
    headOfDepartment: department.head_of_department || '',
    status: department.status || 'Active'
  };
};

const formatStaff = (staff) => {
  if (!staff) return null;

  const id = staff._id.toString();

  const populatedDepartment =
    staff.department_id &&
    typeof staff.department_id === 'object' &&
    staff.department_id._id
      ? staff.department_id
      : null;

  const departmentId = populatedDepartment
    ? populatedDepartment._id.toString()
    : staff.department_id
      ? staff.department_id.toString()
      : null;

  return {
    _id: id,
    id,
    name: staff.name || '',
    email: staff.email || '',
    phone: staff.phone || '',
    source: staff.source || 'system',
    createdBy: staff.created_by || null,
    createdByRole: staff.created_by_role || '',
    area: staff.area || '',
    unit: extractStaffUnit(staff),
    designation: staff.designation || '',
    department_id: departmentId,
    department: populatedDepartment
      ? formatDepartment(populatedDepartment)
      : departmentId,
    userId: staff.userId || null,
    createdAt: staff.created_at,
    updatedAt: staff.updated_at
  };
};

const extractDepartmentId = (body) => {
  if (!body) return null;

  if (
    body.department_id &&
    typeof body.department_id === 'string' &&
    body.department_id.trim() !== ''
  ) {
    return body.department_id.trim();
  }

  if (body.department) {
    if (
      typeof body.department === 'string' &&
      body.department.trim() !== ''
    ) {
      return body.department.trim();
    }

    if (
      typeof body.department === 'object' &&
      body.department.id
    ) {
      return body.department.id;
    }

    if (
      typeof body.department === 'object' &&
      body.department._id
    ) {
      return body.department._id;
    }
  }

  return null;
};

const validateDepartment = async (departmentId) => {
  if (!departmentId) return true;

  if (!mongoose.Types.ObjectId.isValid(departmentId)) {
    return false;
  }

  const department = await Department.exists({
    _id: departmentId
  });

  return Boolean(department);
};

exports.list = async (req, res, next) => {
  try {
    const staff = await Staff.find({})
      .populate('department_id')
      .sort({ created_at: -1 });

    res.json(staff.map(formatStaff));
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, email, phone, source, area, designation } = req.body;
    const departmentId = extractDepartmentId(req.body);

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        message: 'Staff name is required'
      });
    }

    if (!email || !String(email).trim()) {
      return res.status(400).json({
        message: 'Staff email address is required'
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    
    // Check allow non-EDL domain (controlled by env ALLOW_NON_EDL_EMAILS)
    const allowNonEdl = process.env.ALLOW_NON_EDL_EMAILS === 'true' || process.env.NODE_ENV === 'test';
    const validation = validateEdlEmail(cleanEmail, { requireEdlDomain: !allowNonEdl });
    if (!validation.valid) {
      return res.status(400).json({
        message: validation.error || 'Please provide a valid EDL email address'
      });
    }

    // Check duplicate by email
    const existing = await Staff.findOne({
      email: new RegExp(`^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
    }).populate('department_id');

    if (existing) {
      return res.status(409).json({
        message: 'A staff member with this email already exists',
        existingStaff: formatStaff(existing)
      });
    }

    if (!(await validateDepartment(departmentId))) {
      return res.status(400).json({
        message: 'Invalid department'
      });
    }

    // Automatically link staff to existing system user if login email matches
    let linkedUserId = null;
    const matchingUser = await User.findOne({
      email: new RegExp(`^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
    });
    if (matchingUser) {
      linkedUserId = matchingUser._id;
    }

    const staff = await Staff.create({
      name: String(name).trim(),
      email: cleanEmail,
      phone: phone ? String(phone).trim() : '',
      source: source ? String(source).trim() : (req.user?.role === 'clerk1' ? 'committee' : 'system'),
      created_by: req.user?._id || req.user?.id || null,
      created_by_role: req.user?.role || '',
      area: area || '',
      designation: designation || '',
      department_id: departmentId || null,
      userId: linkedUserId
    });

    await staff.populate('department_id');

    const item = formatStaff(staff);

    await AuditLog.create({
      user: req.user?.email,
      type: 'create:staff',
      message: `Created staff ${item.name} (${item.email || 'no email'}) [source: ${item.source}]`
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const staff = await Staff.findById(req.params.id)
      .populate('department_id');

    if (!staff) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    res.json(formatStaff(staff));
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const staff = await Staff.findById(req.params.id);

    if (!staff) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const userRole = (req.user?.role || '').toLowerCase();
    const isAdmin = userRole === 'admin' || userRole === 'super_admin';
    const isClerk1 = userRole === 'clerk1';

    // Permission enforcement:
    // If not admin/super_admin:
    // Clerk 1 can ONLY update email if the staff currently has no email OR staff was created by Clerk 1
    if (!isAdmin) {
      if (!isClerk1) {
        return res.status(403).json({ message: 'Access denied. Only administrators can edit staff.' });
      }

      // If Clerk 1 is editing, check restrictions:
      const staffCreatedByMe = staff.created_by && staff.created_by.toString() === (req.user?._id || req.user?.id || '').toString();
      const staffHasNoEmail = !staff.email || !staff.email.trim();

      if (!staffHasNoEmail && !staffCreatedByMe) {
        return res.status(403).json({
          message: 'Access denied. You can only update email for staff records that have no email or that you created.'
        });
      }

      // Clerk 1 cannot change name, department, area, designation on existing staff (unless created by them)
      if (!staffCreatedByMe && (req.body.name || req.body.area || req.body.designation || req.body.department || req.body.department_id)) {
        return res.status(403).json({
          message: 'Access denied. You are only permitted to update the email address.'
        });
      }
    }

    if (req.body.name !== undefined && (isAdmin || (isClerk1 && staff.created_by?.toString() === (req.user?._id || req.user?.id || '').toString()))) {
      staff.name = req.body.name;
    }

    if (req.body.email !== undefined) {
      staff.email =
        req.body.email &&
        typeof req.body.email === 'string' &&
        req.body.email.trim() !== ''
          ? req.body.email.trim().toLowerCase()
          : null;
    }

    if (req.body.phone !== undefined) {
      staff.phone = req.body.phone ? String(req.body.phone).trim() : '';
    }

    if (req.body.area !== undefined && isAdmin) {
      staff.area = req.body.area;
    }

    if (req.body.designation !== undefined && (isAdmin || isClerk1)) {
      staff.designation = req.body.designation;
    }

    if (
      (req.body.department !== undefined ||
      req.body.department_id !== undefined) && isAdmin
    ) {
      const departmentId = extractDepartmentId(req.body);

      if (!(await validateDepartment(departmentId))) {
        return res.status(400).json({
          message: 'Invalid department'
        });
      }

      staff.department_id = departmentId || null;
    }

    await staff.save();
    await staff.populate('department_id');

    const item = formatStaff(staff);

    await AuditLog.create({
      user: req.user?.email,
      type: 'update:staff',
      message: `Updated staff ${item.name} (email: ${item.email || 'none'}) by ${req.user?.role || 'user'}`
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.json(item);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const userRole = (req.user?.role || '').toLowerCase();
    const isAdmin = userRole === 'admin' || userRole === 'super_admin';
    if (!isAdmin) {
      return res.status(403).json({ message: 'Access denied. Only administrators can delete staff.' });
    }

    const staff = await Staff.findByIdAndDelete(req.params.id);

    if (staff) {
      await AuditLog.create({
        user: req.user?.email,
        type: 'delete:staff',
        message: `Deleted staff ${staff.name}`
      }).catch(err =>
        console.error('AuditLog error:', err)
      );
    }

    res.json({
      message: 'Deleted'
    });
  } catch (err) {
    next(err);
  }
};
