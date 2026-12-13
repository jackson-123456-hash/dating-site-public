# 和我约会吧 💌

一张用 React 和 Vite 制作的中文约会邀请卡。选择日期、时间和想吃的食物，核对后复制安排发给对方。默认不上传选择结果，复制功能需要 HTTPS 或 localhost 和浏览器剪贴板权限。

## 本地运行

使用 Node.js 22.12+ 或 24，在项目根目录执行：

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。用 `npm run lint` 检查代码，用 `npm run build` 生成静态站点到 `dist/`。

## 可选的 CloudBase 提交服务

1. 在自己的 CloudBase 环境建立 `date_responses` 集合，禁止客户端直接读写，为 `submissionId` 创建唯一索引。
2. 在 `cloudfunctions/submit-date` 安装依赖并部署 Node HTTP 服务，使用运行环境提供的身份。入口为 `node index.js`，默认端口 9000。设置服务端 `ALLOWED_ORIGINS` 为前端来源，多个来源用逗号分隔，不带路径和末尾斜杠。默认仅允许 http://localhost:5173。
3. 将根目录的 `.env.example` 复制为 `.env.local`，把 `VITE_SUBMIT_URL` 设为自己的 HTTPS 服务地址，重启开发服务器或重新构建。此地址会出现在前端代码中，请勿包含密钥。
4. 启用后，确认按钮会提交日期、时间、菜单、空昵称和去重标识，服务端记录提交时间。请告知参与者数据用途和保存期限。来源检查不能替代身份验证，正式使用前请在网关配置访问控制和限流。

留空 `VITE_SUBMIT_URL` 即可独立使用前端。
