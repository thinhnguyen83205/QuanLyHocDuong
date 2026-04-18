const { randomUUID } = require('crypto');

/** @type {import('express').RequestHandler} */
function requestContext(req, res, next) {
  const reqId = req.headers['x-request-id'] ? String(req.headers['x-request-id']) : randomUUID();
  req.id = reqId;
  res.setHeader('x-request-id', reqId);
  next();
}

module.exports = { requestContext };
