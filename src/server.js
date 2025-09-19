// src/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const productsRouter = require('./routes/products');
const uploadsRouter = require('./routes/uploads');
const categoryRouter = require('./routes/category')
const ordersRouter = require('./routes/orders')
const stockRouter = require('./routes/stock')
const authRoutes = require('./routes/auth');
const { authMiddleware, adminMiddleware } = require('./middleware/auth');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/products', productsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/products/stock', stockRouter)
app.use('/api/auth', authRoutes);


const PORT = process.env.PORT || 5000;
app.listen(PORT, ()=> console.log(`Server running on http://localhost:${PORT}`));
