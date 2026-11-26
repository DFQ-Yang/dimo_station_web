-- 长短链接服务数据库：存储短码/长码与目标长链接的映射
create database if not exists myweb_db;

CREATE Table if not exists myweb_db.short_link_table(
    id int(11) NOT NULL AUTO_INCREMENT,
    short_link varchar(255) NOT NULL,
    long_link varchar(255) NOT NULL,
    created_at datetime NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS myweb_db.online_message_table(
    code VARCHAR(6) NOT NULL,
    message TEXT NOT NULL,
    created_at datetime NOT NULL,
    expires_at datetime NOT NULL,
    one_time tinyint(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS myweb_db.file_transfer_table(
    code VARCHAR(8) NOT NULL UNIQUE,
    fileName VARCHAR(255) NOT NULL,
    fileSize BIGINT NOT NULL,
    fileType VARCHAR(255) NOT NULL,
    expires_at datetime NOT NULL,
    status tinyint(1) NOT NULL DEFAULT 0,
    INDEX (code),
    PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
