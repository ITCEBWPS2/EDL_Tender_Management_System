const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const AuditLog = require('../utils/auditLogger');
const { normalizeRole } = require('../config/roles');

const formatUser = (user) => {
  if (!user) return null;

  const id = user._id.toString();

  return {
    _id: id,
    id,
    name: user.name || '',
    email: user.email || '',
    epfNumber: user.epf_number || '',
    role: user.role || 'Clerk',
    status: user.status || 'Active',
    lastLogin: user.last_login || null,
    mustChangePassword: user.must_change_password !== undefined ? Boolean(user.must_change_password) : true,
    createdAt: user.created_at,
    updatedAt: user.updated_at
  };
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

exports.list = async (req, res, next) => {
  try {
    const users = await User.find({})
      .select('-password')
      .sort({ created_at: -1 });

    res.json(users.map(formatUser));
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const {
      name,
      email,
      epfNumber,
      password,
      role,
      status
    } = req.body;

    if (!email || !password || !name || !epfNumber) {
      return res.status(400).json({
        message: 'Missing fields'
      });
    }

    // Role assignment rules: only super_admin can create super_admin or admin
    const targetRoleCanonical = normalizeRole(role || 'clerk1');
    const requesterRoleCanonical = normalizeRole(req.user?.role);

    if (
      (targetRoleCanonical === 'super_admin' || targetRoleCanonical === 'admin') &&
      requesterRoleCanonical !== 'super_admin'
    ) {
      return res.status(403).json({
        message: 'Only a Super Admin can create Super Admin or Admin accounts'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedEPF = String(epfNumber).trim();

    const existingEmail = await User.findOne({
      email: normalizedEmail
    }).select('_id');

    if (existingEmail) {
      return res.status(400).json({
        message: 'Email already registered'
      });
    }

    const existingEPF = await User.findOne({
      epf_number: normalizedEPF
    }).select('_id');

    if (existingEPF) {
      return res.status(400).json({
        message: 'EPF Number already registered'
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email: normalizedEmail,
      epf_number: normalizedEPF,
      password: hash,
      role: role || 'clerk1',
      status: status || 'Active',
      must_change_password: true
    });

    const item = formatUser(newUser);

    await AuditLog.create({
      user: req.user?.email,
      type: 'create:user',
      message: `Created user ${normalizedEmail} (EPF: ${normalizedEPF}, Role: ${newUser.role})`,
      req
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.status(201).json({
      ...item,
      temporaryPassword: password
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(400).json({
        message: 'Email or EPF Number already registered'
      });
    }

    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const user = await User.findById(req.params.id)
      .select('-password');

    if (!user) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    res.json(formatUser(user));
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const {
      email,
      epfNumber,
      password,
      name,
      role,
      status
    } = req.body;

    const userId = req.params.id;

    if (!isValidId(userId)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const currentUser = await User.findById(userId);

    if (!currentUser) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const requesterRoleCanonical = normalizeRole(req.user?.role);
    const targetUserRoleCanonical = normalizeRole(currentUser.role);
    const newRoleCanonical = role !== undefined ? normalizeRole(role) : targetUserRoleCanonical;
    const isSelf = String(req.user?.id) === String(userId) || String(req.user?._id) === String(userId);

    // Rule: No one can change their own role
    if (isSelf && role !== undefined && newRoleCanonical !== targetUserRoleCanonical) {
      return res.status(403).json({
        message: 'You cannot change your own role.'
      });
    }

    // Rule: Non-super_admin cannot touch super_admin accounts or assign super_admin
    if (requesterRoleCanonical !== 'super_admin') {
      if (targetUserRoleCanonical === 'super_admin') {
        return res.status(403).json({
          message: 'Only a Super Admin can modify a Super Admin account.'
        });
      }
      if (newRoleCanonical === 'super_admin') {
        return res.status(403).json({
          message: 'Only a Super Admin can assign the Super Admin role.'
        });
      }
    }

    // Rule: Cannot deactivate the last active super_admin
    if (
      targetUserRoleCanonical === 'super_admin' &&
      ((status !== undefined && status !== 'Active') || (role !== undefined && newRoleCanonical !== 'super_admin'))
    ) {
      const activeSuperAdminCount = await User.countDocuments({
        $or: [
          { role: 'super_admin' },
          { role: 'Super Admin' }
        ],
        status: 'Active',
        _id: { $ne: userId }
      });
      if (activeSuperAdminCount === 0) {
        return res.status(403).json({
          message: 'Cannot deactivate or change the role of the last active Super Admin account.'
        });
      }
    }

    if (epfNumber !== undefined) {
      const normalizedEPF = String(epfNumber).trim();

      const existingEPF = await User.findOne({
        epf_number: normalizedEPF,
        _id: { $ne: userId }
      }).select('_id');

      if (existingEPF) {
        return res.status(400).json({
          message: 'EPF Number already in use by another user'
        });
      }
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();

      const existingEmail = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: userId }
      }).select('_id');

      if (existingEmail) {
        return res.status(400).json({
          message: 'Email already in use by another user'
        });
      }
    }

    if (name !== undefined) {
      currentUser.name = name;
    }

    if (email !== undefined) {
      currentUser.email = String(email).trim().toLowerCase();
    }

    if (epfNumber !== undefined) {
      currentUser.epf_number = String(epfNumber).trim();
    }

    const previousRole = currentUser.role;
    if (role !== undefined) {
      currentUser.role = role;
    }

    if (status !== undefined) {
      currentUser.status = status;
    }

    if (password) {
      currentUser.password = await bcrypt.hash(password, 10);
      currentUser.must_change_password = true;
    }

    const updated = await currentUser.save();

    const item = formatUser(updated);

    const auditMessage = role !== undefined && role !== previousRole
      ? `Updated user ${item.email} (Role changed from ${previousRole} to ${role})`
      : `Updated user ${item.email}`;

    await AuditLog.create({
      user: req.user?.email,
      type: role !== undefined && role !== previousRole ? 'update:user_role' : 'update:user',
      message: auditMessage,
      req
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.json(item);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(400).json({
        message: 'Email or EPF Number already in use by another user'
      });
    }

    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const userId = req.params.id;

    if (!isValidId(userId)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const requesterRoleCanonical = normalizeRole(req.user?.role);
    const targetUserRoleCanonical = normalizeRole(user.role);
    const isSelf = String(req.user?.id) === String(userId) || String(req.user?._id) === String(userId);

    if (isSelf) {
      return res.status(403).json({
        message: 'You cannot delete your own account.'
      });
    }

    if (requesterRoleCanonical !== 'super_admin' && targetUserRoleCanonical === 'super_admin') {
      return res.status(403).json({
        message: 'Only a Super Admin can delete a Super Admin account'
      });
    }

    // Protect last active super_admin
    if (targetUserRoleCanonical === 'super_admin') {
      const activeSuperAdminCount = await User.countDocuments({
        $or: [
          { role: 'super_admin' },
          { role: 'Super Admin' }
        ],
        status: 'Active',
        _id: { $ne: userId }
      });
      if (activeSuperAdminCount === 0) {
        return res.status(403).json({
          message: 'Cannot delete the last active Super Admin account.'
        });
      }
    }

    await User.findByIdAndDelete(userId);

    await AuditLog.create({
      user: req.user?.email,
      type: 'delete:user',
      message: `Deleted user ${user.email} (Role: ${user.role})`,
      req
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.json({
      message: 'Deleted'
    });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const userId = req.params.id;
    if (!isValidId(userId)) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const requesterRoleCanonical = normalizeRole(req.user?.role);
    const targetUserRoleCanonical = normalizeRole(user.role);

    // Only Super Admin can reset another Super Admin's password
    if (targetUserRoleCanonical === 'super_admin' && requesterRoleCanonical !== 'super_admin') {
      return res.status(403).json({
        message: 'Only a Super Admin can reset a Super Admin account password'
      });
    }

    // Generate or use admin-provided demo password
    const demoPassword = req.body?.password?.trim() || 'Demo@1234';
    const hash = await bcrypt.hash(demoPassword, 10);

    user.password = hash;
    user.must_change_password = true;
    user.password_changed_at = null;
    await user.save();

    await AuditLog.create({
      user: req.user?.email,
      type: 'reset:user_password',
      message: `Reset password for user ${user.email} (EPF: ${user.epf_number})`,
      req
    }).catch(err => console.error('AuditLog error:', err));

    res.json({
      message: 'Password reset successfully.',
      temporaryPassword: demoPassword,
      user: formatUser(user)
    });
  } catch (err) {
    next(err);
  }
};

