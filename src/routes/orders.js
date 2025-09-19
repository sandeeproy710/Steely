const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { PutCommand, ScanCommand, GetCommand, UpdateCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { ddbDoc } = require('../awsClient');
const { adjustStock } = require('../utils/stockManager');  // reusable stock function

const router = express.Router();
const TABLE_NAME = process.env.ORDERS_TABLE || 'Orders';

// Create new order with stock deduction
router.post('/', async (req, res) => {
  try {
    const { userId, items, totalPrice } = req.body;
    if (!userId || !items || !Array.isArray(items) || items.length === 0 || !totalPrice) {
      return res.status(400).json({ error: 'userId, items (non-empty array), and totalPrice are required' });
    }

    // Deduct stock for each product ordered
    for (const item of items) {
      if (!item.productId || typeof item.quantity !== 'number') {
        return res.status(400).json({ error: 'Each item must have productId and quantity' });
      }
      await adjustStock(item.productId, -item.quantity);  // decrease stock
    }

    const newOrder = {
      orderId: uuidv4(),
      userId,
      items,
      totalPrice,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await ddbDoc.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: newOrder
    }));

    res.status(201).json(newOrder);
  } catch (err) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
});

// Get all orders
router.get('/', async (req, res) => {
  try {
    const data = await ddbDoc.send(new ScanCommand({ TableName: TABLE_NAME }));
    res.json(data.Items || []);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get order by orderId
router.get('/:orderId', async (req, res) => {
  try {
    const data = await ddbDoc.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { orderId: req.params.orderId }
    }));

    if (!data.Item) return res.status(404).json({ error: 'Order not found' });
    res.json(data.Item);
  } catch (err) {
    console.error('Error fetching order:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Update order status (e.g., Processing, Shipped, Delivered, Cancelled)
router.put('/:orderId/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const params = {
      TableName: TABLE_NAME,
      Key: { orderId: req.params.orderId },
      UpdateExpression: 'SET #status = :status, updatedAt = :updatedAt',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':status': status,
        ':updatedAt': new Date().toISOString()
      },
      ReturnValues: 'ALL_NEW'
    };

    const data = await ddbDoc.send(new UpdateCommand(params));
    res.json({ message: 'Order status updated', order: data.Attributes });
  } catch (err) {
    console.error('Error updating order status:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Delete order (optional)
router.delete('/:orderId', async (req, res) => {
  try {
    await ddbDoc.send(new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { orderId: req.params.orderId }
    }));
    res.json({ message: 'Order deleted successfully' });
  } catch (err) {
    console.error('Error deleting order:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
