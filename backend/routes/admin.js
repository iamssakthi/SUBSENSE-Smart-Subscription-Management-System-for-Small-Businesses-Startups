const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Settings = require('../models/Settings');
const AuditLog = require('../models/AuditLog');
const { protect } = require('../middleware/auth');
const { admin } = require('../middleware/admin');

// Middleware to secure all admin routes
router.use(protect);
router.use(admin);

// Helper function to create audit log
const createAuditLog = async (action, userId, type) => {
  try {
    await AuditLog.create({
      action,
      user: userId,
      type
    });
  } catch (error) {
    console.error('Error creating audit log:', error);
  }
};

// @route   GET /api/admin/stats
// @desc    Get system-wide stats for admin
// @access  Private/Admin
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({});
    const activeUsers = await User.countDocuments({ status: { $in: ['active', 'Active'] } });
    const totalSubscriptions = await Subscription.countDocuments({});

    // Calculate budget breakdown and monthly spend
    const subscriptions = await Subscription.find({});
    let monthlyBudgetUsed = 0;
    
    // Category budgets predefined
    const budgets = {
      'CRM': 4000,
      'Design': 2000,
      'Productivity': 1500,
      'Communication': 1500,
      'Video': 1000,
      'Finance': 3000,
      'HR': 2000,
      'Security': 2000,
      'Other': 1000
    };
    
    const categorySpent = {};
    Object.keys(budgets).forEach(cat => {
      categorySpent[cat] = 0;
    });

    subscriptions.forEach(sub => {
      const cost = sub.cost || 0;
      const billing = (sub.billing || 'monthly').toLowerCase();
      let monthlyCost = cost;

      if (billing === 'weekly') {
        monthlyCost = cost * 4.33;
      } else if (billing === 'quarterly') {
        monthlyCost = cost / 3;
      } else if (billing === 'half-yearly') {
        monthlyCost = cost / 6;
      } else if (billing === 'yearly') {
        monthlyCost = cost / 12;
      }

      monthlyBudgetUsed += monthlyCost;

      const catName = sub.category || 'Other';
      if (categorySpent[catName] !== undefined) {
        categorySpent[catName] += monthlyCost;
      } else {
        categorySpent[catName] = monthlyCost;
      }
    });

    const budgetBreakdown = Object.keys(categorySpent)
      .filter(cat => categorySpent[cat] > 0)
      .map(cat => ({
        name: cat,
        spent: Math.round(categorySpent[cat]),
        budget: budgets[cat] || 1000
      }));

    // Fetch activity logs
    const logs = await AuditLog.find({})
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(10);

    const recentActivity = logs.map(l => {
      let type = 'user';
      if (l.type && l.type.includes('delete')) type = 'delete';
      if (l.type && l.type.includes('update')) type = 'edit';
      if (l.type && l.type.includes('create')) type = 'add';
      return {
        action: l.action,
        user: l.user ? l.user.name : 'System',
        time: new Date(l.createdAt).toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        type
      };
    });

    res.json({
      totalUsers,
      activeUsers,
      totalSubscriptions,
      monthlyBudgetUsed: Math.round(monthlyBudgetUsed),
      budgetBreakdown,
      recentActivity
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users
// @access  Private/Admin
router.get('/users', async (req, res) => {
  try {
    const users = await User.find({}).select('-password');
    res.json({ users });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/admin/users/invite
// @desc    Invite a user (create user invitation)
// @access  Private/Admin
router.post('/users/invite', async (req, res) => {
  try {
    const { email, role } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // Generate random placeholder password for invited user
    const placeholderPassword = Math.random().toString(36).substring(2, 10);
    const user = await User.create({
      name: email.split('@')[0],
      email,
      password: placeholderPassword,
      role: role || 'Viewer',
      status: 'invited'
    });

    await createAuditLog(`Invited user: ${email} as ${role}`, req.user._id, 'user_invited');

    res.status(201).json({ user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/admin/users/:id
// @desc    Update user status/role
// @access  Private/Admin
router.put('/users/:id', async (req, res) => {
  try {
    const { role, status } = req.body;
    const user = await User.findById(req.params.id);

    if (user) {
      const prevRole = user.role;
      const prevStatus = user.status;

      user.role = role !== undefined ? role : user.role;
      user.status = status !== undefined ? status : user.status;

      const updatedUser = await user.save();

      await createAuditLog(`Updated user ${user.email}: role (${prevRole} -> ${user.role}), status (${prevStatus} -> ${user.status})`, req.user._id, 'user_updated');

      res.json({ user: updatedUser });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/admin/users/:id
// @desc    Remove a user
// @access  Private/Admin
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (user) {
      if (user.role && user.role.toLowerCase() === 'admin') {
        return res.status(400).json({ message: 'Cannot remove an Admin user' });
      }

      const userEmail = user.email;
      await user.deleteOne();

      await createAuditLog(`Removed user: ${userEmail}`, req.user._id, 'user_deleted');

      res.json({ message: 'Removed' });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/logs
// @desc    Get audit logs
// @access  Private/Admin
router.get('/logs', async (req, res) => {
  try {
    const rawLogs = await AuditLog.find({})
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    const logs = rawLogs.map(l => ({
      _id: l._id,
      action: l.action,
      user: l.user ? l.user.name : 'System',
      type: l.type || 'info',
      createdAt: l.createdAt
    }));

    res.json({ logs });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/settings
// @desc    Get systems settings
// @access  Private/Admin
router.get('/settings', async (req, res) => {
  try {
    let settings = await Settings.findOne({});
    if (!settings) {
      settings = await Settings.create({});
    }
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/admin/settings
// @desc    Update system settings
// @access  Private/Admin
router.put('/settings', async (req, res) => {
  try {
    const { emailAlerts, slackAlerts, weeklyReport, twoFactor, dataRetention, currency } = req.body;
    let settings = await Settings.findOne({});

    if (!settings) {
      settings = new Settings({});
    }

    settings.emailAlerts = emailAlerts !== undefined ? emailAlerts : settings.emailAlerts;
    settings.slackAlerts = slackAlerts !== undefined ? slackAlerts : settings.slackAlerts;
    settings.weeklyReport = weeklyReport !== undefined ? weeklyReport : settings.weeklyReport;
    settings.twoFactor = twoFactor !== undefined ? twoFactor : settings.twoFactor;
    settings.dataRetention = dataRetention !== undefined ? dataRetention : settings.dataRetention;
    settings.currency = currency !== undefined ? currency : settings.currency;

    const updatedSettings = await settings.save();
    
    await createAuditLog('Updated global system settings', req.user._id, 'settings_updated');

    res.json({ settings: updatedSettings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/export
// @desc    Export subscriptions to CSV file
// @access  Private/Admin
router.get('/export', async (req, res) => {
  try {
    const subscriptions = await Subscription.find({});
    
    // Construct CSV Header
    let csv = 'ID,Name,Category,Cost,Billing,Seats,Next Renewal,Status,Score,Currency,Usage,Website,Notes\n';
    
    // Construct CSV Rows
    subscriptions.forEach(sub => {
      const id = sub._id.toString();
      const name = (sub.name || '').replace(/"/g, '""');
      const category = (sub.category || '').replace(/"/g, '""');
      const cost = sub.cost || 0;
      const billing = sub.billing || 'Monthly';
      const seats = sub.seats || '';
      const renewal = sub.nextRenewal ? new Date(sub.nextRenewal).toISOString().split('T')[0] : '';
      const status = sub.status || 'active';
      const score = sub.score || '';
      const currency = (sub.currency || '₹ INR').replace(/"/g, '""');
      const usage = (sub.usage || 'Medium').replace(/"/g, '""');
      const website = (sub.website || '').replace(/"/g, '""');
      const notes = (sub.notes || '').replace(/"/g, '""').replace(/\n/g, ' ');

      csv += `"${id}","${name}","${category}",${cost},"${billing}","${seats}","${renewal}","${status}","${score}","${currency}","${usage}","${website}","${notes}"\n`;
    });

    await createAuditLog('Exported subscriptions data to CSV', req.user._id, 'data_exported');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="subscriptions.csv"');
    res.status(200).send(csv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
