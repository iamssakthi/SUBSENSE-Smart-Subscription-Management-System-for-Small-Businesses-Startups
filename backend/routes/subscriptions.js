const express = require('express');
const router = express.Router();
const Subscription = require('../models/Subscription');
const AuditLog = require('../models/AuditLog');
const { protect } = require('../middleware/auth');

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

// @route   GET /api/subscriptions
// @desc    Get all subscriptions
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const subscriptions = await Subscription.find({});
    res.json({ subscriptions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/subscriptions/stats
// @desc    Get subscription statistics
// @access  Private
router.get('/stats', protect, async (req, res) => {
  try {
    const subscriptions = await Subscription.find({});
    
    let totalMonthly = 0;
    const categories = new Set();
    let totalScore = 0;
    let scoredCount = 0;
    let atRisk = 0;
    let renewingSoon = 0;
    const categorySpends = {};

    const now = new Date();
    const tenDaysFromNow = new Date();
    tenDaysFromNow.setDate(now.getDate() + 10);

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

      totalMonthly += monthlyCost;

      if (sub.category) {
        categories.add(sub.category);
        categorySpends[sub.category] = (categorySpends[sub.category] || 0) + monthlyCost;
      }

      if (sub.score != null) {
        totalScore += sub.score;
        scoredCount++;
        if (sub.score < 50) {
          atRisk++;
        }
      }

      if (sub.nextRenewal) {
        const renewalDate = new Date(sub.nextRenewal);
        if (renewalDate >= now && renewalDate <= tenDaysFromNow) {
          renewingSoon++;
        }
      }
    });

    const avgScore = scoredCount > 0 ? Math.round(totalScore / scoredCount) : 0;
    
    const spendByCategory = Object.keys(categorySpends).map(cat => {
      const percentage = totalMonthly > 0 ? Math.round((categorySpends[cat] / totalMonthly) * 100) : 0;
      return {
        name: cat,
        amount: Math.round(categorySpends[cat]),
        percentage
      };
    });

    // Fetch audit logs for recent activity
    const logs = await AuditLog.find({})
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentActivity = logs.map(l => {
      let type = 'info';
      if (l.type && l.type.includes('delete')) type = 'danger';
      if (l.type && l.type.includes('update')) type = 'warn';
      if (l.type && l.type.includes('create')) type = 'success';
      
      const userName = l.user ? l.user.name : 'System';
      return {
        text: `${userName} - ${l.action}`,
        time: new Date(l.createdAt).toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        type
      };
    });

    res.json({
      totalMonthly: Math.round(totalMonthly),
      totalCount: subscriptions.length,
      categoryCount: categories.size,
      avgScore,
      atRisk,
      renewingSoon,
      spendChange: '+4% from last month',
      spendByCategory,
      recentActivity
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/subscriptions/overlap
// @desc    Get overlapping subscriptions by category
// @access  Private
router.get('/overlap', protect, async (req, res) => {
  try {
    const subscriptions = await Subscription.find({ status: { $in: ['active', 'Active'] } });

    // Group by category
    const categoryGroups = {};
    subscriptions.forEach(sub => {
      if (!sub.category) return;
      const category = sub.category.trim();
      if (!categoryGroups[category]) {
        categoryGroups[category] = [];
      }
      categoryGroups[category].push(sub);
    });

    const overlapGroups = [];
    let totalOverlaps = 0;

    for (const [category, subs] of Object.entries(categoryGroups)) {
      if (subs.length > 1) {
        totalOverlaps++;

        // Map subscriptions to required response fields and compute monthlyCost
        const mappedSubs = subs.map(sub => {
          const cost = sub.cost || 0;
          const billing = (sub.billing || 'Monthly').toLowerCase();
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

          const roundedMonthlyCost = Math.round(monthlyCost * 100) / 100;

          return {
            id: sub._id,
            name: sub.name,
            score: sub.score,
            monthlyCost: roundedMonthlyCost
          };
        });

        // Calculate totalMonthlyCost & potentialSavings (lowest score cost)
        let totalMonthlyCost = 0;
        let lowestScoreSub = null;

        mappedSubs.forEach(sub => {
          totalMonthlyCost += sub.monthlyCost;
          const currentScore = sub.score !== undefined && sub.score !== null ? sub.score : 100;
          const lowestScoreVal = lowestScoreSub !== null && lowestScoreSub.score !== undefined && lowestScoreSub.score !== null ? lowestScoreSub.score : 100;
          
          if (lowestScoreSub === null || currentScore < lowestScoreVal) {
            lowestScoreSub = sub;
          }
        });

        const potentialSavings = lowestScoreSub ? lowestScoreSub.monthlyCost : 0;

        overlapGroups.push({
          category,
          subscriptions: mappedSubs,
          overlapCount: subs.length,
          totalMonthlyCost: Math.round(totalMonthlyCost * 100) / 100,
          potentialSavings: Math.round(potentialSavings * 100) / 100,
          recommendation: `Multiple subscriptions detected in the ${category} category. Consider reviewing lower ROI tools.`
        });
      }
    }

    res.json({
      totalOverlaps,
      overlapGroups
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/subscriptions/:id
// @desc    Get single subscription
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);
    if (subscription) {
      res.json({ subscription });
    } else {
      res.status(404).json({ message: 'Subscription not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/subscriptions
// @desc    Create a new subscription
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { 
      name, icon, category, cost, billing, seats, 
      nextRenewal, status, currency, usage, website, notes, notify 
    } = req.body;

    const subscription = new Subscription({
      name,
      icon: icon || '📦',
      category,
      cost,
      billing,
      seats,
      nextRenewal,
      status: status || 'active',
      currency,
      usage,
      website,
      notes,
      notify
    });


    const createdSubscription = await subscription.save();
    
    // Log the action
    await createAuditLog(`Created subscription: ${name}`, req.user._id, 'subscription_created');

    res.status(201).json({ subscription: createdSubscription });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   PUT /api/subscriptions/:id
// @desc    Update a subscription
// @access  Private
router.put('/:id', protect, async (req, res) => {
  try {
    const { 
      name, icon, category, cost, billing, seats, 
      nextRenewal, status, currency, usage, website, notes, notify 
    } = req.body;

    const subscription = await Subscription.findById(req.params.id);

    if (subscription) {
      subscription.name = name !== undefined ? name : subscription.name;
      subscription.icon = icon !== undefined ? icon : subscription.icon;
      subscription.category = category !== undefined ? category : subscription.category;
      subscription.cost = cost !== undefined ? cost : subscription.cost;
      subscription.billing = billing !== undefined ? billing : subscription.billing;
      subscription.seats = seats !== undefined ? seats : subscription.seats;
      subscription.nextRenewal = nextRenewal !== undefined ? nextRenewal : subscription.nextRenewal;
      subscription.status = status !== undefined ? status : subscription.status;
      subscription.currency = currency !== undefined ? currency : subscription.currency;
      subscription.usage = usage !== undefined ? usage : subscription.usage;
      subscription.website = website !== undefined ? website : subscription.website;
      subscription.notes = notes !== undefined ? notes : subscription.notes;
      subscription.notify = notify !== undefined ? notify : subscription.notify;


      const updatedSubscription = await subscription.save();

      // Log the action
      await createAuditLog(`Updated subscription: ${subscription.name}`, req.user._id, 'subscription_updated');

      res.json({ subscription: updatedSubscription });
    } else {
      res.status(404).json({ message: 'Subscription not found' });
    }
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   DELETE /api/subscriptions/:id
// @desc    Delete a subscription
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);

    if (subscription) {
      const subName = subscription.name;
      await subscription.deleteOne();
      
      // Log the action
      await createAuditLog(`Deleted subscription: ${subName}`, req.user._id, 'subscription_deleted');

      res.json({ message: 'Subscription removed' });
    } else {
      res.status(404).json({ message: 'Subscription not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
