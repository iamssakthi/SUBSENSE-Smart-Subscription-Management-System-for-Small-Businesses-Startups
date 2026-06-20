const request = require('supertest');
const app = require('../server');
const mongoose = require('mongoose');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const AuditLog = require('../models/AuditLog');
const Settings = require('../models/Settings');

let token;
let subscriptionId;
let userId;

// Setup & Teardown
beforeAll(async () => {
  // Wait for MongoDB to connect before clearing
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
  }
  // Clear collections before running tests
  await User.deleteMany({});
  await Subscription.deleteMany({});
  await AuditLog.deleteMany({});
  await Settings.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();
});

describe('AUTH', () => {
  it('TC-01: POST /api/auth/register → send {name, email, password, role, company} → expect 201, save userId', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
        role: 'user',
        company: 'Test Inc'
      });
    
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('user');
    expect(res.body.user).toHaveProperty('_id');
    userId = res.body.user._id;
  });

  it('TC-02: POST /api/auth/login → correct credentials → expect 200, save token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test@example.com',
        password: 'password123'
      });
    
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('token');
    token = res.body.token;
  });

  it('TC-03: POST /api/auth/login → wrong password → expect 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test@example.com',
        password: 'wrongpassword'
      });
    
    expect(res.statusCode).toEqual(401);
  });

  it('TC-04: POST /api/auth/register → missing fields → expect 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Missing Fields User'
      });
    
    expect(res.statusCode).toEqual(400);
  });
});

describe('SUBSCRIPTIONS', () => {
  it('TC-05: POST /api/subscriptions → with token, send full subscription object → expect 201, save subscriptionId', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Netflix',
        icon: 'netflix-icon',
        category: 'Entertainment',
        cost: 15.99,
        billing: 'monthly',
        seats: 4,
        nextRenewal: '2025-01-01',
        status: 'active',
        usage: 'Medium'
      });
    
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('subscription');
    expect(res.body.subscription).toHaveProperty('_id');
    // For Medium usage (40), 4 seats (4*2 = 8), monthly cost 15.99 (penalty 0.1599)
    // 40 + 8 - 0.1599 = 47.8401 -> 48
    expect(res.body.subscription.score).toEqual(48);
    subscriptionId = res.body.subscription._id;
  });

  it('TC-06: GET /api/subscriptions → with token → expect 200, array response', async () => {
    const res = await request(app)
      .get('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('subscriptions');
    expect(Array.isArray(res.body.subscriptions)).toBeTruthy();
  });

  it('TC-07: PUT /api/subscriptions/:id → with token, update cost/status → expect 200', async () => {
    const res = await request(app)
      .put(`/api/subscriptions/${subscriptionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        cost: 17.99,
        status: 'inactive'
      });
    
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('subscription');
    expect(res.body.subscription.cost).toEqual(17.99);
    expect(res.body.subscription.status).toEqual('inactive');
    // Recalculates: 40 + 8 - 0.1799 = 47.8201 -> 48
    expect(res.body.subscription.score).toEqual(48);
  });

  it('TC-Score-01: High usage subscription calculation verification', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'High Usage Sub',
        category: 'Design',
        cost: 500,
        billing: 'Monthly',
        seats: 10,
        nextRenewal: '2025-01-01',
        status: 'active',
        usage: 'High'
      });
    
    expect(res.statusCode).toEqual(201);
    // 60 (High) + 20 (10 seats * 2) - 5 (500 cost / 100) = 75
    expect(res.body.subscription.score).toEqual(75);
  });

  it('TC-Score-02: Medium usage subscription calculation verification', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Medium Usage Sub',
        category: 'Design',
        cost: 150,
        billing: 'Monthly',
        seats: 5,
        nextRenewal: '2025-01-01',
        status: 'active',
        usage: 'Medium'
      });
    
    expect(res.statusCode).toEqual(201);
    // 40 (Medium) + 10 (5 seats * 2) - 1.5 (150 cost / 100) = 48.5 -> rounds to 49
    expect(res.body.subscription.score).toEqual(49);
  });

  it('TC-Score-03: Low usage subscription calculation verification', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Low Usage Sub',
        category: 'Design',
        cost: 100,
        billing: 'Monthly',
        seats: 2,
        nextRenewal: '2025-01-01',
        status: 'active',
        usage: 'Low'
      });
    
    expect(res.statusCode).toEqual(201);
    // 20 (Low) + 4 (2 seats * 2) - 1 (100 cost / 100) = 23
    expect(res.body.subscription.score).toEqual(23);
  });

  it('TC-Overlap-01: GET /api/subscriptions/overlap → no token → expect 401', async () => {
    const res = await request(app)
      .get('/api/subscriptions/overlap');
    expect(res.statusCode).toEqual(401);
  });

  it('TC-Overlap-02: GET /api/subscriptions/overlap → with token → expect 200, correct overlap details', async () => {
    const res = await request(app)
      .get('/api/subscriptions/overlap')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('totalOverlaps');
    expect(res.body).toHaveProperty('overlapGroups');
    
    expect(res.body.totalOverlaps).toEqual(1);
    expect(res.body.overlapGroups.length).toEqual(1);
    
    const group = res.body.overlapGroups[0];
    expect(group.category).toEqual('Design');
    expect(group.overlapCount).toEqual(3);
    expect(group.totalMonthlyCost).toEqual(750);
    expect(group.potentialSavings).toEqual(100);
    expect(group.recommendation).toEqual('Multiple subscriptions detected in the Design category. Consider reviewing lower ROI tools.');
    
    expect(group.subscriptions.length).toEqual(3);
    group.subscriptions.forEach(sub => {
      expect(sub).toHaveProperty('id');
      expect(sub).toHaveProperty('name');
      expect(sub).toHaveProperty('score');
      expect(sub).toHaveProperty('monthlyCost');
    });
  });

  it('TC-08: GET /api/subscriptions → no token → expect 401', async () => {
    const res = await request(app)
      .get('/api/subscriptions');
    
    expect(res.statusCode).toEqual(401);
  });

  it('TC-09: DELETE /api/subscriptions/:id → with token → expect 200', async () => {
    const res = await request(app)
      .delete(`/api/subscriptions/${subscriptionId}`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.statusCode).toEqual(200);
  });
});

describe('AUDIT LOGS', () => {
  it('TC-10: POST /api/auditlogs → with token → expect 201', async () => {
    const res = await request(app)
      .post('/api/auditlogs')
      .set('Authorization', `Bearer ${token}`)
      .send({
        action: 'Manual log entry test',
        type: 'test_action'
      });
    
    expect(res.statusCode).toEqual(201);
  });

  it('TC-11: GET /api/auditlogs → with token → expect 200, array', async () => {
    const res = await request(app)
      .get('/api/auditlogs')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.statusCode).toEqual(200);
    expect(Array.isArray(res.body)).toBeTruthy();
  });

  it('TC-12: POST /api/auditlogs → no token → expect 401', async () => {
    const res = await request(app)
      .post('/api/auditlogs')
      .send({
        action: 'Unauthorized test log',
        type: 'test_action'
      });
    
    expect(res.statusCode).toEqual(401);
  });
});

describe('SETTINGS', () => {
  it('TC-13: GET /api/settings → with token → expect 200', async () => {
    const res = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.statusCode).toEqual(200);
  });

  it('TC-14: PUT /api/settings → with token, update {emailAlerts, slackAlerts, twoFactor, currency} → expect 200', async () => {
    const res = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        emailAlerts: true,
        slackAlerts: true,
        twoFactor: true,
        currency: 'EUR'
      });
    
    expect(res.statusCode).toEqual(200);
    expect(res.body.emailAlerts).toBe(true);
    expect(res.body.slackAlerts).toBe(true);
    expect(res.body.twoFactor).toBe(true);
    expect(res.body.currency).toBe('EUR');
  });

  it('TC-15: GET /api/settings → no token → expect 401', async () => {
    const res = await request(app)
      .get('/api/settings');
    
    expect(res.statusCode).toEqual(401);
  });
});
