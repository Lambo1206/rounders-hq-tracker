const { pullAllAnalytics } = require('../../api/analytics');

exports.handler = async function () {
  try {
    const payload = await pullAllAnalytics();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message })
    };
  }
};
