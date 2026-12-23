# 城迹内容维护

2026-10-29：20城，每城40个地点、30种风味，共800地点、600种风味，另有60条有出处的店家线索。

`src/data/catalog-expansion.json` 是在旧版302景点、200美食后追加的记录。已发布条目的索引用于收藏、行程、笔记和分享链接；更新正文或资料时保留原有数组顺序，新增内容继续追加，不要按名称重新排序。

`src/data/catalog-photo-manifest.json` 记录新增资料照片的出处。照片随 `assets/catalog/assets-catalog-*.zip` 打包，构建无需联网下载。没有已核对照片的条目显示分类图标；不能拿其他地点或不同菜品的照片代替。

地点背景来源与当前票务核实分开。新地点的价格、日期票、淡旺季、预约、营业时间及附加费用未确认时保持待核实。已核实的补丁放入 `src/data/catalog-visit-overrides.json`，附官方来源与实际查阅日期；原有票务补丁仍在 `src/data/admission-overrides.json`。

验证：从仓库根目录运行 `bash build.sh`，构建在追加热门城市之前自动执行 `tools/tests/check_catalog.py`。该检查验证各城数量、名称唯一、资料字段、闭馆标记及照片是否进入发布归档。
