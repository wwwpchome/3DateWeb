"""GPU-side photo-to-head worker for 绘约.

Point HEAD_3D_API_URL at this process, for example
http://127.0.0.1:8099/reconstruct after:

  pip install -r workers/requirements.txt
  python workers/head_reconstruction_worker.py

Optional HEAD_3D_API_KEY is checked as a Bearer token.

The published app calls this URL from the server, so a home GPU must be
reachable over HTTPS (a tunnel or a public host). This file returns a valid
tiny glTF so the contract can be tested before you replace reconstruct_image()
with DECA, Tripo, Meshy, or your own model. The response is model/gltf-binary.

  python workers/head_reconstruction_worker.py --self-test
"""

from __future__ import annotations

import json
import os
import struct
import sys


def triangle_glb() -> bytes:
    positions = [0.0, 0.22, 0.06, -0.09, 0.04, 0.02, 0.09, 0.04, 0.02]
    blob = struct.pack("<9f", *positions)
    document = {
        "asset": {"version": "2.0", "generator": "portrait-date-worker"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": "Head"}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        "accessors": [{
            "bufferView": 0,
            "componentType": 5126,
            "count": 3,
            "type": "VEC3",
            "min": [-0.09, 0.04, 0.02],
            "max": [0.09, 0.22, 0.06],
        }],
        "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(blob)}],
        "buffers": [{"byteLength": len(blob)}],
    }
    payload = json.dumps(document, separators=(",", ":")).encode("utf-8")
    while len(payload) % 4:
        payload += b" "
    while len(blob) % 4:
        blob += b"\x00"
    chunks = struct.pack("<I", len(payload)) + b"JSON" + payload
    chunks += struct.pack("<I", len(blob)) + b"BIN\x00" + blob
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks


def reconstruct_image(image_base64: str, mime_type: str) -> bytes:
    """Replace this stub with a real photo-to-mesh call.

    image_base64 is the portrait without a data-URL prefix. Return glB bytes.
    """
    if len(image_base64) < 16:
        raise ValueError("image required")
    _ = mime_type
    return triangle_glb()


def self_test() -> None:
    data = triangle_glb()
    if data[:4] != b"glTF":
        raise SystemExit("glb magic missing")
    rebuilt = reconstruct_image("a" * 32, "image/jpeg")
    if rebuilt[:4] != b"glTF":
        raise SystemExit("reconstruct_image did not return a glb")
    sys.stdout.write(f"ok {len(data)}\n")


def serve() -> None:
    try:
        import uvicorn
        from fastapi import FastAPI, Header, HTTPException
        from fastapi.responses import Response
    except ImportError:
        sys.stderr.write("Install fastapi and uvicorn: pip install -r workers/requirements.txt\n")
        raise SystemExit(1)

    app = FastAPI()

    @app.post("/reconstruct")
    async def reconstruct(payload: dict, authorization: str | None = Header(default=None)):
        expected = os.environ.get("HEAD_3D_API_KEY", "").strip()
        if not expected:
            raise HTTPException(status_code=503, detail="set HEAD_3D_API_KEY before serving")
        if authorization != f"Bearer {expected}":
            raise HTTPException(status_code=401, detail="unauthorized")
        image = payload.get("imageBase64")
        mime = str(payload.get("mimeType") or "image/jpeg")
        if not isinstance(image, str):
            raise HTTPException(status_code=400, detail="image required")
        try:
            body = reconstruct_image(image, mime)
        except ValueError as error:
            raise HTTPException(status_code=400, detail="bad image") from error
        return Response(content=body, media_type="model/gltf-binary")

    port = int(os.environ.get("PORT", "8099"))
    uvicorn.run(app, host="127.0.0.1", port=port)


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    else:
        serve()
