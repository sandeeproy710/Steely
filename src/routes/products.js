// src/routes/products.js
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { PutCommand, ScanCommand, GetCommand, UpdateCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { ddbDoc } = require('../awsClient');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const TABLE = process.env.TABLE_PRODUCTS;

router.get('/', async (req, res) => {
  try {
    const data = await ddbDoc.send(new ScanCommand({ TableName: TABLE }));
    res.json(data.Items || []);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error in fetching' });
  }
});

router.get('/:id', async (req,res) => {
  try {
    const data = await ddbDoc.send(new GetCommand({
      TableName: TABLE,
      Key: { productId: req.params.id }
    }));
    if (!data.Item) return res.status(404).json({ error: 'Not found' });
    res.json(data.Item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  // admin-only in future; for now simple
  const { name, category, price, stock, description, images } = req.body;
  console.log(req.body);
  const product = {
    productId: uuidv4(),
    name,
    category,
    price,
    stock,
    description,
    images: images || [],
    createdAt: new Date().toISOString()
  };
  try {
    await ddbDoc.send(new PutCommand({ TableName: TABLE, Item: product }));
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    const { id } = req.params; // from URL
    const { name, price } = req.body; // from request body

    try {
        // Check inputs
        if (!name || !price) {
            return res.status(400).json({ error: "name and price are required" });
        }

        const params = {
            TableName: "Products", // change if table name is different
            Key: { productId: String(id) }, // must match PK name & type
            UpdateExpression: "SET #n = :n, #p = :p",
            ExpressionAttributeNames: {
                "#n": "name",
                "#p": "price"
            },
            ExpressionAttributeValues: {
                ":n": name,
                ":p": price
            },
            ReturnValues: "ALL_NEW"
        };

        const result = await ddbDoc.send(new UpdateCommand(params));

        res.json({
            message: "Product updated successfully",
            updatedItem: result.Attributes
        });
    } catch (err) {
        console.error("DynamoDB Update Error:", err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE product by ID with existence check
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
    const { id } = req.params;

    try {
        // Step 1: Check if product exists
        const getParams = {
            TableName: TABLE,
            Key: { productId: id }
        };

        const data = await ddbDoc.send(new GetCommand(getParams));

        if (!data.Item) {
            return res.status(404).json({ message: `Product with ID ${id} does not exist` });
        }

        // Step 2: Delete the product
        const deleteParams = {
            TableName: TABLE,
            Key: { productId: id }
        };

        await ddbDoc.send(new DeleteCommand(deleteParams));

        res.json({ message: `Product with ID ${id} deleted successfully` });

    } catch (err) {
        console.error('Error deleting product:', err);
        res.status(500).json({ error: 'Error deleting product' });
    }
});

  
module.exports = router;
