const { notImplemented } = require('./_lib/http');

module.exports = async function handler(req, res) {
  const allowed = ['GET', 'POST', 'DELETE'];
  if (!allowed.includes(req.method)) {
    res.setHeader('Allow', allowed.join(', '));
    return notImplemented(res);
  }
  return notImplemented(res);
};
