const express = require('express');
const { adjustStock } = require('../utils/stockManager'); // Import reusable function

const router = express.Router();

// Update stock quantity: Pass `change` in body (positive or negative integer)
router.put('/:productId', async (req, res) => {
  const { productId } = req.params;
  const { change } = req.body; // e.g. +10 or -3

  if (typeof change !== 'number') {
    return res.status(400).json({ error: '`change` must be a number' });
  }

  try {
    const updatedProduct = await adjustStock(productId, change);
    res.json({ message: 'Stock updated successfully', product: updatedProduct });
  } catch (err) {
    console.error('Error updating stock:', err);
    res.status(400).json({ error: err.message || 'Server error' });
  }
});

module.exports = router;
