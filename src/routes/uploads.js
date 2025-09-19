// src/routes/uploads.js
const express = require('express');
const router = express.Router();
const { PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { s3 } = require('../awsClient');

router.post('/presign', async (req, res) => {
  const { filename, contentType } = req.body;
  const key = `products/${Date.now()}_${filename}`;
  const cmd = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    ContentType: contentType
  });
  try {
    const url = await getSignedUrl(s3, cmd, { expiresIn: 600 }); // 10 min
    res.json({ url, key });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not create presigned URL' });
  }
});

module.exports = router;
