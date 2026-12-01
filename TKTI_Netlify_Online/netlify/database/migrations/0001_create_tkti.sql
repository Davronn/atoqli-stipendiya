CREATE TABLE IF NOT EXISTS tkti_registrations (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  faculty VARCHAR(160) NOT NULL,
  student_group VARCHAR(40) NOT NULL,
  scholarship VARCHAR(100) NOT NULL,
  phone VARCHAR(13) NOT NULL,
  created_at_ms BIGINT NOT NULL,
  date_string VARCHAR(10) NOT NULL,
  UNIQUE(phone, scholarship)
);

CREATE TABLE IF NOT EXISTS tkti_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  password_fingerprint CHAR(64) NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS tkti_rate_limits (
  key_hash CHAR(64) NOT NULL,
  bucket BIGINT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(key_hash, bucket)
);

CREATE INDEX IF NOT EXISTS tkti_sessions_expiry ON tkti_sessions(expires_at);
CREATE INDEX IF NOT EXISTS tkti_rate_limits_bucket ON tkti_rate_limits(bucket);
