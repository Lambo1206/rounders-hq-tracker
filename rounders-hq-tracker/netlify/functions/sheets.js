const sheetsHandler = require('../../api/sheets');

exports.handler = async function (event) {
  let statusCode = 200;
  const headers = { 'Content-Type': 'application/json' };
  let responseBody = '';

  const req = {
    method: event.httpMethod,
    body: event.body || ''
  };

  const res = {
    setHeader(k, v) { headers[k] = v; },
    status(code) {
      statusCode = code;
      return this;
    },
    json(obj) {
      responseBody = JSON.stringify(obj);
      return this;
    }
  };

  await sheetsHandler(req, res);
  return { statusCode, headers, body: responseBody };
};
