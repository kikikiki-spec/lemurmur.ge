const { configured, sendJson } = require('../backend/requests');
module.exports = (request, response) => sendJson(response, 200, { requests: configured(process.env), admin: false, ai: false, payments: false, tracking: false });
