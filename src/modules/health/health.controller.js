export function getHealth(req, res) {
  res.status(200).json({
    success: true,
    message: 'Server running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
}

export default { getHealth };
