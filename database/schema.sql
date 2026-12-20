CREATE DATABASE IF NOT EXISTS docguard
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE docguard;

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE files (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    owner_id BIGINT UNSIGNED NOT NULL,
    filename VARCHAR(255) NOT NULL,
    originalname VARCHAR(255) NOT NULL,
    storage_mode VARCHAR(50) DEFAULT 'local',
    file_size_bytes BIGINT UNSIGNED DEFAULT 0,
    signature_hash VARCHAR(255),
    signature_algorithm VARCHAR(100),
    watermark_applied BOOLEAN DEFAULT FALSE,
    watermark_email VARCHAR(255),
    encryption_algorithm VARCHAR(100),
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_verified_at DATETIME,

    FOREIGN KEY (owner_id)
        REFERENCES users(id)
        ON DELETE RESTRICT
);



CREATE TABLE access_rules (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    role ENUM('read', 'download', 'share') NOT NULL,
    expiry_time DATETIME,
    geo_lat DECIMAL(10,8),
    geo_lon DECIMAL(11,8),
    geo_radius_m INT UNSIGNED,
    is_location_restricted BOOLEAN DEFAULT FALSE,
    allowed_locations JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE CASCADE
);



CREATE TABLE access_requests (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    owner_email VARCHAR(255) NOT NULL,
    requester_email VARCHAR(255) NOT NULL,
    role ENUM('read', 'download', 'share') NOT NULL,
    message TEXT,
    expiry_time DATETIME,
    geo_lat DECIMAL(10,8),
    geo_lon DECIMAL(11,8),
    geo_radius_m INT UNSIGNED,
    is_location_restricted BOOLEAN DEFAULT FALSE,
    allowed_locations JSON,
    status ENUM('pending', 'approved', 'denied')
        DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE CASCADE
);



CREATE TABLE logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255),
    action VARCHAR(100) NOT NULL,
    file_id BIGINT UNSIGNED,
    status VARCHAR(50),
    ip_address VARCHAR(45),
    user_agent VARCHAR(1000),
    metadata_json JSON,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE SET NULL
);





CREATE TABLE feedback (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    reply TEXT,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    replied_at DATETIME
);




CREATE TABLE document_signatures (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    signature_hash VARCHAR(255) NOT NULL,
    signature_algorithm VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE CASCADE
);




CREATE TABLE document_watermarks (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    watermark_email VARCHAR(255),
    watermark_type VARCHAR(100) DEFAULT 'visible',
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE CASCADE
);




CREATE TABLE document_verifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    verified_by VARCHAR(255) NOT NULL,
    signature_valid BOOLEAN DEFAULT FALSE,
    watermark_detected BOOLEAN DEFAULT FALSE,
    encryption_confirmed BOOLEAN DEFAULT FALSE,
    verification_details JSON,
    verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE CASCADE
);


CREATE TABLE evaluation_results (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED,
    metric_key VARCHAR(100) NOT NULL,
    metric_value DECIMAL(14,4) NOT NULL,
    meta JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE SET NULL
);




CREATE TABLE user_location_access (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    file_id BIGINT UNSIGNED NOT NULL,
    access_type VARCHAR(50) NOT NULL,
    access_lat DECIMAL(10,8),
    access_lon DECIMAL(11,8),
    allowed BOOLEAN DEFAULT FALSE,
    reason TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE CASCADE
);




CREATE TABLE storage_settings (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value VARCHAR(255)
);

INSERT INTO storage_settings (setting_key, setting_value)
VALUES ('storage_mode', 'local')
ON DUPLICATE KEY UPDATE setting_key = VALUES(setting_key);




CREATE TABLE security_alerts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    fingerprint VARCHAR(190) NOT NULL UNIQUE,
    anomaly_type VARCHAR(100) NOT NULL,
    severity ENUM('critical', 'high', 'medium', 'low')
        DEFAULT 'medium',
    subject VARCHAR(255) NOT NULL,
    user_email VARCHAR(255),
    ip_address VARCHAR(45),
    file_id BIGINT UNSIGNED,
    description TEXT,
    risk_score INT DEFAULT 0,
    occurrence_count INT UNSIGNED DEFAULT 1,
    evidence_json JSON,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    status ENUM('open', 'acknowledged', 'resolved')
        DEFAULT 'open',
    resolved_by VARCHAR(255),
    resolved_at DATETIME,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (file_id)
        REFERENCES files(id)
        ON DELETE SET NULL
);




CREATE INDEX idx_files_owner_id
ON files(owner_id);

CREATE INDEX idx_access_rules_file_id
ON access_rules(file_id);

CREATE INDEX idx_access_rules_user_email
ON access_rules(user_email);

CREATE INDEX idx_access_requests_status
ON access_requests(status);

CREATE INDEX idx_logs_timestamp
ON logs(timestamp);

CREATE INDEX idx_logs_user_email
ON logs(user_email);

CREATE INDEX idx_evaluation_metric_date
ON evaluation_results(metric_key, created_at);

CREATE INDEX idx_security_alerts_status
ON security_alerts(status, severity);


ALTER TABLE document_signatures
ADD COLUMN verified_count INT UNSIGNED NOT NULL DEFAULT 0,
ADD COLUMN last_verified_at DATETIME NULL;