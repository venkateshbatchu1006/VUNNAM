const readOnlyMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const demoAuthenticationPaths = new Set(['/auth/login', '/auth/logout']);

export function createDemoReadOnlyMiddleware(enabled) {
  return (req, res, next) => {
    if (
      !enabled
      || readOnlyMethods.has(req.method)
      || (req.method === 'POST' && demoAuthenticationPaths.has(req.path))
    ) return next();
    return res.status(503).json({ message: 'This demo API is read-only and does not accept submissions.' });
  };
}
