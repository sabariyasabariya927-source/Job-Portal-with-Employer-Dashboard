USE jobportal;

ALTER TABLE users
ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users
ADD COLUMN verification_token VARCHAR(255);
DESCRIBE users;
USE jobportal;

UPDATE users
SET is_verified = TRUE
WHERE Email IN (
    'admin@gmail.com',
    'rahul@gmail.com',
    'priya@gmail.com',
    'hr@abc.com'
);
SELECT userid, Name, Email, Role, is_verified
FROM users;
SELECT Email, is_verified
FROM users;