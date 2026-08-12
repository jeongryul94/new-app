const { notImplemented } = require('./_lib/http');

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    return notImplemented(res);
  }
  res.setHeader('Allow', 'GET');
  return notImplemented(res);
};
