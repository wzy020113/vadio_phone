# 影视检索台

一个可以直接部署到 GitHub Pages 的纯前端影视搜索页面。

## 功能

- 使用公开影视资料接口搜索剧集、电影，展示海报、年份、评分和简介。
- 搜索结果可直接跳转到爱奇艺、腾讯视频、优酷、哔哩哔哩的站内搜索。
- 保留原项目的 `https://jx.xmflv.cc/?url=` 视频解析入口。
- 接口不可用时使用内置片单，页面仍然可以正常打开和浏览。

## 部署

把 `index.html`、`styles.css` 和 `app.js` 放到 GitHub 仓库根目录，在仓库的 Settings → Pages 中选择 `Deploy from a branch`，分支选择 `main` 和 `/ (root)` 即可。

本项目不需要安装依赖，也不需要启动后端服务。
