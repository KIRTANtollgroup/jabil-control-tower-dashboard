/**
 * Azure Functions entry point for Jabil Tracker converters
 * Deploy to Azure Functions (Consumption plan) or run locally with `func start`
 *
 * Endpoints:
 * - POST /api/convert-inbound  { fileContent: "base64", fileName: "Inbound_Tracker.xlsx" }
 * - POST /api/convert-hotboard { fileContent: "base64", fileName: "Hotboard_Tracker.xlsx" }
 * - POST /api/convert-outbound { fileContent: "base64", fileName: "Outbound_Tracker.xlsx" }
 *
 * Returns: JSON string (the sync file content)
 */

const { parseInbound } = require('../convert-inbound.js');
const { parseHotboard } = require('../convert-hotboard.js');
const { parseOutbound } = require('../convert-outbound.js');

module.exports = async function (context, req) {
  const method = req.method;
  const path = req.originalUrl || req.url;

  if (method !== 'POST') {
    context.res = {
      status: 405,
      body: { error: 'Method not allowed. Use POST.' }
    };
    return;
  }

  try {
    const { fileContent, fileName } = req.body;

    if (!fileContent) {
      context.res = { status: 400, body: { error: 'Missing fileContent (base64)' } };
      return;
    }

    // Decode base64 to buffer
    const buffer = Buffer.from(fileContent, 'base64');
    let result;

    if (path.includes('convert-inbound')) {
      result = parseInbound(buffer);
    } else if (path.includes('convert-hotboard')) {
      result = parseHotboard(buffer);
    } else if (path.includes('convert-outbound')) {
      result = parseOutbound(buffer);
    } else {
      context.res = { status: 404, body: { error: 'Unknown endpoint' } };
      return;
    }

    context.res = {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result, null, 2)
    };
  } catch (error) {
    context.log.error('Conversion error:', error);
    context.res = {
      status: 500,
      body: { error: error.message, stack: error.stack }
    };
  }
};