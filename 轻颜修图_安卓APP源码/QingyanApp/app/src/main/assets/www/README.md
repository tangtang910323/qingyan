# 📷 轻颜修图 - 手机修图APP

一个功能完整、界面精美的纯前端手机修图应用，无需后端，可直接在手机浏览器中使用或打包为APP。

## ✨ 功能特性

### 🎨 滤镜效果（12款）
原图、黑白、复古、暖阳、冷调、清新、胶片、日系、赛博、褪色、浓郁、冷白

### ☀️ 参数调节
- **亮度** -100 ~ 100
- **对比度** -100 ~ 100
- **饱和度** -100 ~ 100
- **色温** -100 ~ 100
- **锐化** 0 ~ 100

### 🔄 变换操作
- 左/右旋转90°
- 水平/垂直翻转

### ✂️ 裁剪功能
- 自由裁剪
- 预设比例：1:1、4:3、3:4、16:9、9:16
- 拖拽调整裁剪区域
- 九宫格辅助线

### 📱 其他
- 支持拍照 & 相册导入
- 双指缩放预览
- 高品质导出（JPEG 92%）
- PWA支持，可添加到主屏幕

## 🚀 使用方式

### 方式一：直接打开
将项目部署到任意静态服务器，手机浏览器访问即可。

### 方式二：本地运行
```bash
cd photo-editor
python3 -m http.server 8080
```
手机与电脑同一网络下，访问 `http://电脑IP:8080`

### 方式三：打包为APP
使用 [WebViewGold](https://www.webviewgold.com/) 或 [Apache Cordova](https://cordova.apache.org/) 打包为原生APP。

## 📁 项目结构
```
photo-editor/
├── index.html      # 主页面
├── style.css       # 样式文件
├── app.js          # 核心逻辑
├── manifest.json   # PWA配置
└── README.md       # 说明文档
```

## 🛠️ 技术栈
- 纯 HTML5 + CSS3 + JavaScript（零依赖）
- Canvas API 图像处理
- CSS Filter 实时预览
- Touch Events 手势支持
- PWA 离线支持

## 📝 浏览器兼容
- iOS Safari 12+
- Android Chrome 70+
- 微信内置浏览器
- 支持所有现代浏览器
