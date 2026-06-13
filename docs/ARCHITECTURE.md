# 架构说明

## 概览

当前项目是一个单文件静态 Web 应用，核心由四部分组成：

- 基础穿孔参数面板
- 渐变穿孔参数面板
- Canvas 预览渲染
- DXF 文本生成

本地预览由 `serve-local.cjs` 提供静态文件服务，也可以直接打开 `index.html` 使用。

## 数据流

```text
用户输入
  -> state 基础参数更新
  -> 孔洞几何计算
  -> 可选 gradientState 渐变尺寸计算
  -> Canvas 绘制
  -> 指标更新
  -> DXF 导出
```

## 工作流状态

页面顶部的步骤导航只负责切换面板显示：

- `basic`：显示基础穿孔参数面板。
- `gradient`：显示渐变效果面板。

Canvas 预览始终保持可见。切换步骤不会清空当前孔洞数据，也不会重置视图。

## 核心模块

虽然目前代码都在 `index.html` 中，但逻辑上可以分为：

- 参数同步：读取表单输入，更新 `state`。
- 几何计算：计算孔面积、开孔率、孔中心、旋转角度。
- 渐变计算：使用 `applyGradientToSizes(baseSize, holesData, gradientConfig)` 为每个孔生成实际尺寸。
- Canvas 渲染：根据 `state.holes`、孔型和渐变状态绘制预览。
- DXF 导出：把当前孔洞几何转换为 DXF 实体；开启渐变时，会先为每个孔生成对应尺寸再导出。

## 渐变穿孔

渐变功能是独立叠加层。关闭渐变时，绘制逻辑使用基础孔尺寸；开启渐变时，先根据孔洞坐标和渐变配置计算每个孔的尺寸，再由渐变绘制函数绘制到 Canvas。

当前支持的渐变类型：

- 从上到下
- 从左到右
- 径向中心扩散
- 正弦波纹

## DXF 输出

DXF 生成以当前穿孔数据为准，包含两个图层：

- `PANEL_OUTLINE`
- `PERFORATIONS`

区域划分、图片轮廓、边界线和标注图层不属于当前版本。

## 测试

当前测试位于 `tests/gradient.test.cjs`、`tests/dxf.test.cjs` 和 `tests/server.test.cjs`，用于验证渐变尺寸计算、DXF 输出和本地服务路径安全。

运行：

```bash
npm test
```

## 后续可演进方向

- 将 CSS、JavaScript 拆分到 `src/` 目录。
- 增加更多示例参数预设。
- 增加 SVG 或 PNG 预览导出。
- 在保持两步工作流稳定的前提下，再评估是否加入新的高级功能。
