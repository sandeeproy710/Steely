const express = require('express');
const { PutCommand, GetCommand, ScanCommand, DeleteCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { ddbDoc } = require('../awsClient');

const router = express.Router();
const TABLE_NAME = process.env.CATEGORIES_TABLE;


// Create category
router.post('/', async (req, res) => {
  try {
    const { categoryId, name, description } = req.body;
    if (!categoryId || !name) {
      return res.status(400).json({ error: 'categoryId and name are required' });
    }

    const category = {
      categoryId,
      name,
      description: description || '',
      createdAt: new Date().toISOString()
    };

    const params = {
      TableName: TABLE_NAME,
      Item: category
    };

    await ddbDoc.send(new PutCommand(params));
    res.status(201).json({ message: 'Category created successfully', category });
  } catch (err) {
    console.error('Error creating category:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get all categories
router.get('/', async (req, res) => {
  try {
    const params = { TableName: TABLE_NAME };
    const data = await ddbDoc.send(new ScanCommand(params));
    res.json(data.Items || []);
  } catch (err) {
    console.error('Error fetching categories:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get category by categoryId
router.get('/:categoryId', async (req, res) => {
  try {
    const params = {
      TableName: TABLE_NAME,
      Key: { categoryId: req.params.categoryId }
    };
    const data = await ddbDoc.send(new GetCommand(params));
    if (!data.Item) return res.status(404).json({ error: 'Category not found' });
    res.json(data.Item);
  } catch (err) {
    console.error('Error fetching category:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Update category
router.put('/:categoryId', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const params = {
      TableName: TABLE_NAME,
      Key: { categoryId: req.params.categoryId },
      UpdateExpression: 'SET #name = :name, description = :description',
      ExpressionAttributeNames: { '#name': 'name' },
      ExpressionAttributeValues: {
        ':name': name,
        ':description': description || ''
      },
      ReturnValues: 'ALL_NEW'
    };

    const data = await ddbDoc.send(new UpdateCommand(params));
    res.json({ message: 'Category updated successfully', updatedCategory: data.Attributes });
  } catch (err) {
    console.error('Error updating category:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Delete category
router.delete('/:categoryId', async (req, res) => {
  try {
    const params = {
      TableName: TABLE_NAME,
      Key: { categoryId: req.params.categoryId }
    };
    await ddbDoc.send(new DeleteCommand(params));
    res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    console.error('Error deleting category:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
