CREATE SCHEMA IF NOT EXISTS vunnam_private;
REVOKE ALL ON SCHEMA vunnam_private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS vunnam_private.departments (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vunnam_private.doctors (
  id text PRIMARY KEY,
  name text NOT NULL,
  qualification text NOT NULL DEFAULT '',
  department text NOT NULL,
  timings text NOT NULL DEFAULT '',
  photo_url text NOT NULL DEFAULT '',
  is_placeholder boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS doctors_active_department_name_idx
  ON vunnam_private.doctors (is_active, department, name);

CREATE TABLE IF NOT EXISTS vunnam_private.appointments (
  id text PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  patient_id text UNIQUE,
  token_number text UNIQUE,
  patient_name text NOT NULL,
  age integer CHECK (age IS NULL OR age BETWEEN 0 AND 120),
  gender text NOT NULL DEFAULT '',
  phone text NOT NULL,
  email text NOT NULL DEFAULT '',
  department text NOT NULL,
  doctor text NOT NULL DEFAULT '',
  appointment_date date NOT NULL,
  time text NOT NULL,
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS appointments_created_at_idx
  ON vunnam_private.appointments (created_at DESC);
CREATE INDEX IF NOT EXISTS appointments_status_department_date_idx
  ON vunnam_private.appointments (status, department, appointment_date);

CREATE TABLE IF NOT EXISTS vunnam_private.messages (
  id text PRIMARY KEY,
  name text NOT NULL,
  contact text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_created_at_idx
  ON vunnam_private.messages (created_at DESC);

CREATE TABLE IF NOT EXISTS vunnam_private.admins (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS admins_email_case_insensitive_idx
  ON vunnam_private.admins (lower(email));

ALTER TABLE vunnam_private.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE vunnam_private.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE vunnam_private.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE vunnam_private.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE vunnam_private.admins ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA vunnam_private FROM PUBLIC, anon, authenticated;
