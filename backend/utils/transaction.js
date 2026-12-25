const RETRYABLE_CODES = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);

const runWithRetry = async (db, fn, maxRetries = 2) => {
  let attempt = 0;
  while (true) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      if (result && result.status && result.status >= 400) {
        await conn.rollback();
        return result;
      }
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback().catch(() => {});
      if (RETRYABLE_CODES.has(err.code) && attempt < maxRetries) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 40 * attempt));
        continue;
      }
      throw err;
    } finally {
      conn.release();
    }
  }
};

const isLockError = (err) => RETRYABLE_CODES.has(err?.code);

module.exports = { runWithRetry, isLockError };
