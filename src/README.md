# 城迹

[首页地图](map/explorer-ui.js) · [旅行攻略](guides/) · [城市数据](data/) · [照片展示](photos/) · [离线缓存](runtime/service-worker.js)

在仓库根目录运行 `bash build.sh`。Windows 也可用 `python tools/build.py`。构建需要 Python、Node.js 和 Pillow，缺少 Pillow 时会尝试安装。构建和检查通过后，用 `python -m http.server 8000 --directory dist` 预览。

[原始资源](../assets/)按内容分包，基础页面和旧版脚本保存在 [base](../assets/base/) 下的三个编号压缩包中。构建时按原文件名顺序解压，再生成页面。修改攻略时请保留已有条目的顺序，避免影响收藏与分享链接。

[构建流程](../tools/build.py) · [自动检查](../tools/tests/) · [维护文档](../tools/docs/)
