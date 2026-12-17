
MAX_UPLOAD_SIZE = 10 * 1024 * 1024

import os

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
        pass
    else:
        return "文件格式必须是txt, docx, pdf或图片", ""

    return None, text