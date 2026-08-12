const { notImplemented } = require('./_lib/http');

module.exports = async function handler(req, res) {
  if (req.method === 'POST') {
    return notImplemented(res);
  }
  res.setHeader('Allow', 'POST');
  return notImplemented(res);
};
