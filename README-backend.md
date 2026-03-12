## ECET 后端（最小可用版）

这个目录包含一个最小的 Node.js + Express + PostgreSQL 后端，用来配合你的 `index_ecet_deploy_v4.html`：

- 提供 **手机号 + OTP 登录** 接口
- 提供 **消息保存 + 调用 Anthropic** 的接口
- 把所有提问 / 私讯 / AI 回复写进数据库，方便后台统计与查看

---

## 一、环境准备

1. 安装 Node.js（推荐 18+）
2. 安装 PostgreSQL，并创建一个数据库，例如：

```sql
CREATE DATABASE ecet;
```

3. 在本目录下复制环境变量文件：

```bash
cd ecet-backend
copy .env.example .env   # Windows PowerShell / CMD
```

4. 编辑 `.env`：

- `DATABASE_URL` 改成你自己的 PostgreSQL 连接字符串  
- `ANTHROPIC_API_KEY` 填入你的 Anthropic API Key

示例（本机 PostgreSQL）：

```env
DATABASE_URL=postgres://postgres:你的密码@localhost:5432/ecet
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

5. 初始化表结构：

使用 psql 之类的工具执行本目录的 `schema.sql`：

```bash
psql -d ecet -f schema.sql
```

---

## 二、安装依赖并启动服务

在 `ecet-backend` 目录运行：

```bash
npm install
npm start
```

看到输出类似：

```text
ECET backend listening on port 4000
```

表示后端已经跑在 `http://localhost:4000`。

> 开发阶段，OTP 代码固定为 `123456`，方便你测试。上线前请在 `server.js` 里改成随机 6 位并接入真实短信。

---

## 三、和前端 HTML 对接

你的 `index_ecet_deploy_v4.html` 里已经有：

```js
const BACKEND_BASE = '';
```

这表示 **HTML 和后端在同一个域名** 时，前端会请求：

- `POST /auth/request-otp`
- `POST /auth/verify-otp`
- `POST /api/messages`

### 在本机测试

1. 确保后端在 `http://localhost:4000` 运行。
2. 用浏览器直接打开 `index_ecet_deploy_v4.html`（本地文件或放到本机简单 HTTP 服务器）。
3. 第一次点击「提问」或 Chat 时：
   - 会弹出「请输入手机号码」 → 再弹出「请输入 6 位验证码」  
   - 目前验证码为 `123456`（后端会在控制台打印）
4. 登录成功后，所有提问 / 私讯都会经过后端并写进 `messages` 表。

### 部署到线上

1. 把 `ecet-backend` 部署到一台服务器（VPS / Render / Railway / Heroku 等），保证：

- Node.js 可以运行  
- PostgreSQL 可连接

2. 假设你的后端最终域名是：`https://api.ecet.sg`  
   - 把 HTML 中的：

```js
const BACKEND_BASE = '';
```

   改成：

```js
const BACKEND_BASE = 'https://api.ecet.sg';
```

3. 把更新后的 `index_ecet_deploy_v4.html` 上传到你的网站或静态空间（Netlify、S3 等）。

---

## 四、后续可以扩展的方向

后端已经具备最关键的几个基础：

- `users` 表：可以增加字段（姓名、机构、国家等）
- `messages` 表：可以按 `type`、`from_role`、`meta` 统计与查询

你可以在此基础上继续加：

- `GET /admin/messages`：按用户查看历史对话
- `GET /admin/stats`：看有多少用户、消息量、活跃度
- `POST /admin/messages/reply`：以 `from_role = 'admin'` 写入官方回复

这些扩展不会破坏现在的前端逻辑，可以逐步增加。

