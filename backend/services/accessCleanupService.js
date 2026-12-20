const db = require('../config/db');

/**
 * Service to clean up expired access rules
 * Removes access rules where expiry_time has passed
 */
exports.cleanupExpiredAccess = async () => {
  try {
    const [result] = await db.query(
      'DELETE FROM access_rules WHERE expiry_time IS NOT NULL AND expiry_time < NOW()'
    );
    console.log(`[AccessCleanup] Cleaned up ${result.affectedRows || 0} expired access rules`);
    return {
      success: true,
      deleted: result.affectedRows || 0,
      timestamp: new Date().toISOString()
    };
  } catch (err) {
    console.error('[AccessCleanup] Error cleaning up expired access:', err);
    return {
      success: false,
      error: err.message,
      timestamp: new Date().toISOString()
    };
  }
};

/**
 * Start periodic cleanup (runs every hour)
 */
exports.startPeriodicCleanup = () => {
  // Run immediately on start
  exports.cleanupExpiredAccess();
  
  // Then run every hour
  setInterval(() => {
    exports.cleanupExpiredAccess();
  }, 60 * 60 * 1000); // 1 hour
  
  console.log('[AccessCleanup] Periodic cleanup service started (runs every hour)');
};



