-- metrics: una muestra cada 5 min (CPU %, RAM %, disco raíz en bytes). Se guardan 30 días.
-- site_requests: peticiones por sitio y hora, contadas en su access.log de Nginx. 30 días.
CREATE TABLE IF NOT EXISTS metrics (
  ts         INTEGER PRIMARY KEY,
  cpu        REAL,
  mem        REAL,
  disk_used  INTEGER,
  disk_total INTEGER
);

CREATE TABLE IF NOT EXISTS site_requests (
  hour   INTEGER NOT NULL,
  domain TEXT NOT NULL,
  count  INTEGER NOT NULL DEFAULT 0,
  errors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (hour, domain)
);
