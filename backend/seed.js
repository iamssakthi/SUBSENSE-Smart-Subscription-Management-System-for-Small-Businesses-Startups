const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Subscription = require('./models/Subscription');
const Settings = require('./models/Settings');
const AuditLog = require('./models/AuditLog');

dotenv.config();

const seedData = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/subsense';
    console.log(`Connecting to database: ${mongoUri}`);
    
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB. Clearing old data...');
    await User.deleteMany({});
    await Subscription.deleteMany({});
    await Settings.deleteMany({});
    await AuditLog.deleteMany({});

    console.log('Creating users...');
    // Create Gowtham (Admin)
    const adminUser = await User.create({
      name: 'Gowtham Kumar',
      email: 'gowtham@company.com',
      password: 'password123',
      role: 'Admin',
      company: 'Acme Corp',
      status: 'active'
    });

    // Create Aditi (Manager)
    const managerUser = await User.create({
      name: 'Aditi Sharma',
      email: 'aditi@company.com',
      password: 'password123',
      role: 'Manager',
      company: 'Acme Corp',
      status: 'active'
    });

    console.log('Creating settings...');
    await Settings.create({
      emailAlerts: true,
      slackAlerts: true,
      twoFactor: false,
      weeklyReport: true,
      dataRetention: 90,
      currency: 'INR'
    });

    console.log('Creating subscriptions...');
    const now = new Date();
    
    const figRenewal = new Date();
    figRenewal.setDate(now.getDate() + 3);

    const slackRenewal = new Date();
    slackRenewal.setDate(now.getDate() + 7);

    const notionRenewal = new Date();
    notionRenewal.setDate(now.getDate() + 15);

    const hubRenewal = new Date();
    hubRenewal.setDate(now.getDate() + 2);

    const zoomRenewal = new Date();
    zoomRenewal.setDate(now.getDate() + 12);

    const linearRenewal = new Date();
    linearRenewal.setDate(now.getDate() + 18);

    const loomRenewal = new Date();
    loomRenewal.setDate(now.getDate() + 5);

    const subsData = [
      {
        name: 'Figma',
        icon: '🎨',
        category: 'Design',
        cost: 45,
        billing: 'Monthly',
        seats: 5,
        nextRenewal: figRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'High',
        website: 'https://figma.com',
        notes: 'Used by product design team'
      },
      {
        name: 'Slack',
        icon: '💬',
        category: 'Communication',
        cost: 87,
        billing: 'Monthly',
        seats: 12,
        nextRenewal: slackRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'High',
        website: 'https://slack.com',
        notes: 'Company-wide chat tool'
      },
      {
        name: 'Notion',
        icon: '📝',
        category: 'Productivity',
        cost: 32,
        billing: 'Monthly',
        seats: 8,
        nextRenewal: notionRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'Medium',
        website: 'https://notion.so',
        notes: 'Internal documentation wiki'
      },
      {
        name: 'HubSpot',
        icon: '📊',
        category: 'CRM',
        cost: 120,
        billing: 'Monthly',
        seats: 2,
        nextRenewal: hubRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'Low',
        website: 'https://hubspot.com',
        notes: 'Used by marketing team but usage is low, need review'
      },
      {
        name: 'Zoom',
        icon: '📹',
        category: 'Communication',
        cost: 54,
        billing: 'Monthly',
        seats: 4,
        nextRenewal: zoomRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'High',
        website: 'https://zoom.us',
        notes: 'Client video conferencing'
      },
      {
        name: 'Linear',
        icon: '📐',
        category: 'Productivity',
        cost: 28,
        billing: 'Monthly',
        seats: 6,
        nextRenewal: linearRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'High',
        website: 'https://linear.app',
        notes: 'Issue tracking and project management'
      },
      {
        name: 'Loom',
        icon: '🎥',
        category: 'Video',
        cost: 18,
        billing: 'Monthly',
        seats: 3,
        nextRenewal: loomRenewal,
        status: 'active',
        currency: '₹ INR',
        usage: 'Medium',
        website: 'https://loom.com',
        notes: 'Screen recording tool for quick shares'
      }
    ];

    const subs = [];
    for (const item of subsData) {
      const sub = new Subscription(item);
      await sub.save();
      subs.push(sub);
    }


    console.log('Creating audit logs...');
    await AuditLog.insertMany([
      {
        action: 'Added Figma subscription',
        user: adminUser._id,
        type: 'subscription_created',
        createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000)
      },
      {
        action: 'Added Slack subscription',
        user: adminUser._id,
        type: 'subscription_created',
        createdAt: new Date(now.getTime() - 20 * 60 * 60 * 1000)
      },
      {
        action: 'Added Notion subscription',
        user: adminUser._id,
        type: 'subscription_created',
        createdAt: new Date(now.getTime() - 15 * 60 * 60 * 1000)
      },
      {
        action: 'Added HubSpot subscription',
        user: adminUser._id,
        type: 'subscription_created',
        createdAt: new Date(now.getTime() - 10 * 60 * 60 * 1000)
      },
      {
        action: 'Updated Figma subscription seats',
        user: managerUser._id,
        type: 'subscription_updated',
        createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000)
      }
    ]);

    console.log('Database seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
};

seedData();
