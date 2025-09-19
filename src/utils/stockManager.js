const { GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { ddbDoc } = require('../awsClient');
const TABLE = process.env.PRODUCTS_TABLE || 'Products';

async function adjustStock(productId, change) {
  // Get current stock
  const getParams = { TableName: TABLE, Key: { productId } };
  const productData = await ddbDoc.send(new GetCommand(getParams));
  if (!productData.Item) {
    throw new Error(`Product ${productId} not found`);
  }

  const currentStock = productData.Item.stock || 0;
  const newStock = currentStock + change; // `change` can be positive or negative

  if (newStock < 0) {
    throw new Error(`Insufficient stock for product ${productId}`);
  }

  // Update stock
  const updateParams = {
    TableName: TABLE,
    Key: { productId },
    UpdateExpression: 'SET stock = :stock',
    ExpressionAttributeValues: { ':stock': newStock },
    ReturnValues: 'ALL_NEW'
  };

  const updated = await ddbDoc.send(new UpdateCommand(updateParams));
  return updated.Attributes;
}

module.exports = { adjustStock };