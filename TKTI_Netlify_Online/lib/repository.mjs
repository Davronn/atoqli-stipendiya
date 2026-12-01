// Only the server imports this module. All values use parameterized queries.
export function createRepository(db) {
  return {
    async health() {
      await db.sql`SELECT id FROM tkti_registrations LIMIT 1`;
    },
    async hit(key, bucket) {
      const rows = await db.sql`INSERT INTO tkti_rate_limits(key_hash,bucket,hits)
        VALUES (${key},${bucket},1)
        ON CONFLICT(key_hash,bucket) DO UPDATE SET hits=tkti_rate_limits.hits+1
        RETURNING hits`;
      return Number(rows[0].hits);
    },
    async cleanup(now) {
      await db.sql`DELETE FROM tkti_sessions WHERE expires_at < ${now}`;
      // All buckets use the same 60-second unit; retain only the last two days.
      await db.sql`DELETE FROM tkti_rate_limits WHERE bucket < ${Math.floor(now/60000)-2880}`;
    },
    async addSession(hash, fingerprint, expires) {
      await db.sql`INSERT INTO tkti_sessions(token_hash,password_fingerprint,expires_at)
        VALUES (${hash},${fingerprint},${expires})`;
    },
    async hasSession(hash, fingerprint, now) {
      const rows=await db.sql`SELECT token_hash FROM tkti_sessions
        WHERE token_hash=${hash} AND password_fingerprint=${fingerprint} AND expires_at>${now}`;
      return rows.length>0;
    },
    async removeSession(hash) {
      await db.sql`DELETE FROM tkti_sessions WHERE token_hash=${hash}`;
    },
    async insert(data, now, date) {
      const rows=await db.sql`INSERT INTO tkti_registrations
        (full_name,faculty,student_group,scholarship,phone,created_at_ms,date_string)
        VALUES (${data.fullName},${data.faculty},${data.group},${data.scholarship},${data.phone},${now},${date})
        ON CONFLICT(phone,scholarship) DO NOTHING RETURNING id`;
      return rows[0]?.id ?? null;
    },
    async list() {
      const rows=await db.sql`SELECT id,full_name,faculty,student_group,scholarship,phone,created_at_ms,date_string
        FROM tkti_registrations ORDER BY id DESC LIMIT 10001`;
      if(rows.length>10000) throw new Error('ADMIN_EXPORT_LIMIT');
      return rows.map(row=>({id:Number(row.id),fullName:row.full_name,faculty:row.faculty,group:row.student_group,
        scholarship:row.scholarship,phone:row.phone,createdAtMs:Number(row.created_at_ms),dateString:row.date_string}));
    },
    async remove(id) {
      const rows=await db.sql`DELETE FROM tkti_registrations WHERE id=${id} RETURNING id`;
      return rows.length>0;
    }
  };
}
