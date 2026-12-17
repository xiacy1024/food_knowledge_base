import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

from base_utils import *


def imread_unicode(path):
    """Windows 下 cv2.imread 无法读取中文路径，改用二进制方式解码。"""
    return cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)


def _center_of(box):
    """取文字框中心点作为该行文字的位置 (x, y)。"""
    pts = np.asarray(box, dtype=float).reshape(-1, 2)
    return round(float(pts[:, 0].mean()), 1), round(float(pts[:, 1].mean()), 1)


def info_extract_food():
    """按 1/2/3/4.jpg 顺序识别商品图，返回结构化结果。

    返回格式：{图片编号: [{"x", "y", "text", "score"}, ...], ...}
    每张图内的文字行按从上到下（中心 Y 升序，同行按 X 升序）排列。
    """
    engine = RapidOCR()
    results = {}

    for idx in [1, 2, 3, 4]:
        pic_path = get_abs_path("data/food_item/崇明童子鸡/%d.jpg" % idx)
        img = imread_unicode(pic_path)
        if img is None:
            print(f"无法读取图片: {pic_path}")
            results[idx] = []
            continue

        out, _ = engine(img)
        lines = []
        for box, text, score in (out or []):
            x, y = _center_of(box)
            lines.append({"x": x, "y": y, "text": text, "score": round(float(score), 3)})

        lines.sort(key=lambda item: (item["y"], item["x"]))
        results[idx] = lines

        print(f"===== 图 {idx}（{len(lines)} 行）=====")
        for item in lines:
            print(f"{item['x']:>7}  {item['y']:>7}  {item['score']:.2f}  {item['text']}")

    return results


def info_extract_food_v2():
    pass
