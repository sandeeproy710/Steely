// src/routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { ScanCommand, PutCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const { ddbDoc } = require('../awsClient');

const USERS_TABLE = process.env.USERS_TABLE || 'Users';
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (!JWT_SECRET) {
  console.warn('Warning: JWT_SECRET is not set in environment variables');
}

// Helper: find user by email (small-scale / dev: scan; in prod use GSI on email)
async function findUserByEmail(email) {
  const params = {
    TableName: USERS_TABLE,
    // small table: scan with filter
    FilterExpression: 'email = :email',
    ExpressionAttributeValues: { ':email': email }
  };
  const res = await ddbDoc.send(new ScanCommand(params));
  return (res.Items && res.Items.length) ? res.Items[0] : null;
}

// Register route
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'name, email and password are required' });
    }

    // Check if user exists
    const existing = await findUserByEmail(email.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = {
      userId: uuidv4(),
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: role === 'ADMIN' ? 'ADMIN' : 'USER',
      createdAt: new Date().toISOString()
    };

    await ddbDoc.send(new PutCommand({ TableName: USERS_TABLE, Item: user }));

    // Do not return passwordHash
    delete user.passwordHash;
    res.status(201).json({ message: 'User registered', user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Could not register user' });
  }
});

// Login route
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });

    const user = await findUserByEmail(email.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.passwordHash || '');
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    // Sign JWT (store minimal info)
    const payload = { sub: user.userId, role: user.role, email: user.email };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // Do not send passwordHash back
    delete user.passwordHash;
    res.json({ message: 'Login successful', token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Could not login' });
  }
});

module.exports = router;
