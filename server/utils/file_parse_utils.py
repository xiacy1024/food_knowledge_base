
MAX_UPLOAD_SIZE = 10 * 1024 * 1024

import os
import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR
engine = RapidOCR()

import docx
import pymupdf

def parse_file(f):
    if not f:
        return "没有收到文件", ""
    ext = os.path.splitext(f.filename)[1].lower()
    if f.content_length and f.content_length > MAX_UPLOAD_SIZE:
        return "文件过大，请控制在 10MB 以内", ""

    if ext == ".txt":
        raw = f.read()
        text = None
        for enc in ("utf-8", "gbk", "gb18030", "utf-16"):
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue

    elif ext == ".docx":
        f.stream.seek(0)
        document = docx.Document(f.stream)
        text = "\n".join(p.text for p in document.paragraphs)

    elif ext == ".pdf":
        f.stream.seek(0)
        pdf_bytes = f.read()
        with pymupdf.open(stream=pdf_bytes, filetype="pdf") as pdf:
            text = "\n".join(page.get_text() for page in pdf)

    elif ext in [".jpg", ".jpeg", ".png"]:
        f.stream.seek(0)
        img = cv2.imdecode(np.frombuffer(f.stream.read(), np.uint8), cv2.IMREAD_COLOR)
        out, _ = engine(img)
        if not out:
            return "图片解析失败", ""
        lines = []
        for box, text, score in out:
            pts = np.asarray(box, dtype=float).reshape(-1, 2)
            x, y = round(float(pts[:, 0].mean()), 1), round(float(pts[:, 1].mean()), 1)
            lines.append({"x": x, "y": y, "text": text, "score": round(float(score), 3)})

        lines.sort(key=lambda item: (item["y"], item["x"]))
        text = lines
    else:
        return "文件格式必须是txt, docx, pdf或图片", ""

    return None, text