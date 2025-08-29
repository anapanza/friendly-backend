// server/middleware/auth.js
// Versión simple sin JWT: lee el usuario del header X-User-Id

function requireAuth(req, res, next) {
  const id =
    Number(req.header('x-user-id')) ||
    Number(req.query.userId) ||
    Number(req.body && req.body.userId);

  if (!id) {
    return res.status(401).json({ error: 'Missing X-User-Id header' });
  }
  // Si quieres, aquí podrías validar contra la BD que el user exista.
  req.user = { id };
  next();
}

module.exports = { requireAuth };
