const { notImplemented } = require('./_lib/http');

module.exports = async function handler(req, res) {
  if (req.method === 'GET' || req.method === 'PUT') {
    return notImplemented(res);
  }
  res.setHeader('Allow', 'GET, PUT');
  return notImplemented(res);
};
