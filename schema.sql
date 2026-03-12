-- 数据库：请先创建一个数据库，如 ecet
-- CREATE DATABASE ecet;

-- 用户表：存手机号和角色
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  phone         VARCHAR(32) UNIQUE NOT NULL,
  role          VARCHAR(16) NOT NULL DEFAULT 'user', -- 'user' | 'admin'
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMP
);

-- 消息表：存提问 / 私讯 / AI 回复
CREATE TABLE IF NOT EXISTS messages (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  type       VARCHAR(16) NOT NULL,       -- 'ask' | 'chat'
  from_role  VARCHAR(16) NOT NULL,       -- 'user' | 'assistant' | 'admin'
  content    TEXT NOT NULL,
  meta       JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

