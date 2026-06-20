const mongoose = require('mongoose');

const SubscriptionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  icon: {
    type: String,
  },
  category: {
    type: String,
  },
  cost: {
    type: Number,
  },
  billing: {
    type: String,
    enum: ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly', 'Weekly', 'monthly', 'yearly', 'weekly'],
  },
  seats: {
    type: Number,
  },
  nextRenewal: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'cancelled', 'Active', 'Review'],
  },
  score: {
    type: Number,
    min: 0,
    max: 100,
  },
  currency: {
    type: String,
    default: '₹ INR',
  },
  usage: {
    type: String,
    default: 'Medium',
  },
  website: {
    type: String,
  },
  notes: {
    type: String,
  },
  notify: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Pre-save hook to calculate deterministic ROI health score
SubscriptionSchema.pre('save', function(next) {
  // Usage Level: High = 60 pts, Medium = 40 pts, Low = 20 pts, fallback/unknown = 40 pts
  const usage = (this.usage || 'Medium').toLowerCase();
  let usagePoints = 40;
  if (usage === 'high') {
    usagePoints = 60;
  } else if (usage === 'medium') {
    usagePoints = 40;
  } else if (usage === 'low') {
    usagePoints = 20;
  }

  // Seat Contribution: seats * 2, max 20 pts
  const seats = this.seats || 0;
  const seatContribution = Math.min(seats * 2, 20);

  // Cost Penalty: Convert cost to monthly equivalent first
  const cost = this.cost || 0;
  const billing = (this.billing || 'Monthly').toLowerCase();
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

  // Cost Penalty = monthlyCost / 100, capped at 20 pts
  const costPenalty = Math.min(monthlyCost / 100, 20);

  // ROI Score = Usage Points + Seat Contribution - Cost Penalty
  const rawScore = usagePoints + seatContribution - costPenalty;
  
  // Clamp between 0 and 100, and round to nearest integer
  this.score = Math.max(0, Math.min(100, Math.round(rawScore)));

  next();
});

module.exports = mongoose.model('Subscription', SubscriptionSchema);

