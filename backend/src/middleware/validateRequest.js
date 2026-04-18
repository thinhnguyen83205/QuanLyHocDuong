/** @typedef {(payload: any, req?: import('express').Request) => any} ValidatorFn */

/**
 * @param {ValidatorFn} validator
 * @param {'body'|'query'|'params'} [source='body']
 * @returns {import('express').RequestHandler}
 */
function validateRequest(validator, source = 'body') {
  return (req, _res, next) => {
    const payload = source === 'query' ? req.query : source === 'params' ? req.params : req.body;
    const parsed = validator(payload, req);
    if (source === 'query') req.query = parsed;
    else if (source === 'params') req.params = parsed;
    else req.body = parsed;
    next();
  };
}

module.exports = { validateRequest };
