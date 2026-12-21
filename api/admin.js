const { sendJson } = require('../backend/requests');
module.exports = (request, response) => sendJson(response, 401, { code: 'unauthorized' });
