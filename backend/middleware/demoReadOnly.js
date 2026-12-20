const readOnlyMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function createDemoReadOnlyMiddleware(enabled) {
  return (req, res, next) => {
    if (!enabled || readOnlyMethods.has(req.method)) return next();
    return res.status(503).json({ message: 'This demo API is read-only and does not accept submissions.' });
  };
}
