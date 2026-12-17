# 照片到三维头

绘约有多条头模路径，按密钥自动选择。

## 内置写实雕塑

没有商业密钥、也没有 `HEAD_3D_API_URL` 时，肖像不会上传。浏览器会：

1. 按缩放、左右、上下裁切肖像。
2. 把正面柔和贴到解剖雕塑头（颅骨 / 下颌 / 鼻梁 / 耳位 / 颈根），侧面用肤色接上，避免硬边。
3. 用亮度做凹凸与粗糙度贴图。
4. 取脸颊颜色给脖子和耳朵，取发色做分层三维发型。
5. 把头装到写实可坐、可挥手的身体上。

## 商业 Image-to-3D（优先）

在应用 Secrets 卡片填写其一即可（公开站点也可用，有速率限制）：

| 变量 | 作用 |
| --- | --- |
| `TRIPO_API_KEY` | Tripo3D v3（`https://openapi.tripo3d.ai/v3`）：`POST /files` → `file_token` → `POST /generation/image-to-model` → 轮询 `/tasks/{id}` → 下载 `model_url` |
| `MESHY_API_KEY` | Meshy v1：`/openapi/v1/image-to-3d` → 轮询 → 下载 GLB |
| `HEAD_3D_API_URL` | 自定义 POST 地址（第三选择） |
| `HEAD_3D_API_KEY` | 可选 Bearer |

优先级：`TRIPO_API_KEY` → `MESHY_API_KEY` → `HEAD_3D_API_URL` → 内置写实头。

自定义适配器请求 JSON：

```json
{ "imageBase64": "<不含 data: 前缀>", "mimeType": "image/jpeg", "fileName": "portrait" }
```

响应二选一：

- `Content-Type: model/gltf-binary` 的 glB
- `{ "glbBase64": "..." }`

服务端会轮询商业任务至完成（最长约三分钟），避免过早超时。失败时页面继续用内置写实头模。每位调用方每分钟最多 4 次。

`workers/head_reconstruction_worker.py` 仍可用于自建 GPU 契约测试。
