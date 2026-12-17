# 绘约

两张肖像，一场可以接管的立体约会。人物在街角咖啡馆、日落公园长椅和烛光餐厅里坐下、说话、做动作。没有密钥也能完整体验：内置写实头模与 PBR 场地、写实身体；填写 `TRIPO_API_KEY` 或 `MESHY_API_KEY` 后可用商业 Image-to-3D；对白默认是内置剧本，也可接 xAI Grok。

线上地址：https://hui-yue.apps.grok.bot

## 功能

- 上传 JPG / PNG / WebP 肖像，或一键「体验示例人物」
- 内置解剖写实 3D 头模（柔和贴图、分层发型）；配置密钥后走商业 Image-to-3D（Tripo → Meshy → 自建适配器）
- 写实坐姿身体：衣料 PBR、肩颈、手指，动作含挥手、点头、喝一杯、害羞、送花/比心、靠近
- 三座 PBR 场地（街角咖啡馆、日落公园长椅、烛光餐厅），带 Bloom / SMAA 与分场地环境光
- 自动约会（初次见面 / 暧昧约会 / 老友重逢 / 情侣纪念日）与手动台词、动作接管
- 可载入自定义 Blender 场景 `.glb`，以及人物头/身 `.glb`

## 本地

```bash
npm install
npm test
npm run dev
```

打开后点「体验示例人物」，或上传肖像。右侧可换场地、性格、自动约会和手动台词。

自建头模工人（可选，仅本机或可被服务端访问的 HTTPS 地址）：

```bash
pip install -r workers/requirements.txt
export HEAD_3D_API_KEY=your-local-secret   # 工人进程必填
python workers/head_reconstruction_worker.py --self-test
python workers/head_reconstruction_worker.py
```

然后把本机的 `HEAD_3D_API_URL` 指到 `http://127.0.0.1:8099/reconstruct`。**公开发布的站点无法直接访问你电脑上的 `127.0.0.1`**，线上要用隧道或公网 HTTPS。

## 可选密钥

只在服务端读取。没有密钥时开箱可用内置写实头与内置中文剧本。

### 头模（优先顺序）

1. `TRIPO_API_KEY` — Tripo3D v3，基址 `https://openapi.tripo3d.ai/v3`（`POST /files` → `file_token` → `POST /generation/image-to-model` → 轮询 `/tasks/{id}`）。可选 `TRIPO_MODEL`，默认 `v3.1-20260211`。
2. `MESHY_API_KEY` — Meshy Image-to-3D。
3. `HEAD_3D_API_URL` — 自建 / 适配器完整 POST 地址；`HEAD_3D_API_KEY` 为可选 Bearer（自建工人进程则必填该密钥）。
4. 以上皆无 → 内置写实头模。

公开站点在配置了上述密钥后也会走商业/外部重建（有速率限制）。失败时退回内置头，并返回脱敏后的错误信息。

### 对白（优先顺序）

1. `XAI_API_KEY` — xAI Grok；默认基址 `https://api.x.ai/v1`，可用 `XAI_BASE_URL` 覆盖；模型默认 `grok-3-mini`，可用 `XAI_MODEL` 覆盖。
2. `OPENAI_API_KEY` — OpenAI 或兼容 Chat Completions；默认 `https://api.openai.com/v1`，可用 `OPENAI_BASE_URL`；模型默认 `gpt-4o-mini`，可用 `OPENAI_MODEL`。
3. 以上皆无，或访客未通过身份校验 → 内置中文剧本。

云端对白只对已识别登录身份的请求开放；未登录仍用内置剧本。公开应用若绑定的是团队密钥，需改为个人密钥或把应用设为 private / team 后才能真正注入。

状态标签：头模为「Tripo3D 写实头模」「Meshy 写实头模」「外部三维重建」「内置写实头模」；对白为「xAI Grok 对白」「云端对白」「内置对白」。

## Blender 与文档

- 场景/角色约定：[docs/blender-workflow.md](docs/blender-workflow.md)
- 导出脚本：`blender/export_venue_template.py`（页面也可「载入 Blender 场景 .glb」）
- 照片重建契约与工人说明：[docs/head-reconstruction.md](docs/head-reconstruction.md)
