# 照片到三维头

绘约有两条头模路径。

## 内置雕塑

没有 `HEAD_3D_API_URL`，或当前访客没有登录身份时，肖像不会上传。浏览器会：

1. 按缩放、左右、上下裁切肖像。
2. 把正面贴到雕塑头的前面，侧面和后脑用采样到的肤色接上。
3. 用同一张图的亮度做很轻的凹凸。
4. 取脸颊颜色给脖子和耳朵，取发色给可选的三维发型。
5. 把头装到可坐、可挥手的身体上。

点「体验示例人物」会用内置的林晓舟和周予白，不需要自己找照片。

## 外部重建

服务端只把请求转发到环境变量里的地址，不会采用访客提交的网址。

| 变量 | 作用 |
| --- | --- |
| `HEAD_3D_API_URL` | 完整的 POST 地址，例如 `https://gpu.example/reconstruct` |
| `HEAD_3D_API_KEY` | 可选。有值时以 `Authorization: Bearer` 发送 |

请求 JSON：

```json
{ "imageBase64": "<不含 data: 前缀>", "mimeType": "image/jpeg", "fileName": "portrait" }
```

响应二选一：

- `Content-Type: model/gltf-binary` 的 glB
- `{ "glbBase64": "..." }`

失败、超时或返回不是 glB 时，页面继续用雕塑头模。登录用户每分钟最多 8 次。未登录的请求直接走内置路径，避免公开链接消耗额度。

`workers/head_reconstruction_worker.py` 是一台 FastAPI 工人。它现在返回一个合法的小 glB，用来核对契约。把 `reconstruct_image()` 换成 DECA、Tripo、Meshy 或你自己的模型即可。GPU 机器必须能从发布后的服务器访问到（HTTPS 隧道或公网地址）。

```bash
pip install -r workers/requirements.txt
python workers/head_reconstruction_worker.py --self-test
python workers/head_reconstruction_worker.py
```

然后把 `HEAD_3D_API_URL` 设为 `http://127.0.0.1:8099/reconstruct`。发布到网上时改成隧道的 HTTPS 地址。密钥写在应用的密钥设置里，不要写进仓库。
