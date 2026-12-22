
from pathlib import Path
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

from base_utils import *

from utils.db_utils import *
from utils.create_table_sql import *

def create_table():
    for create_sql in [create_recipe_table, create_food_item_table, create_food_item_knowledge_table]:
        execute_sql(create_sql)

def init_food_item_data():
    insert_sql = "insert into food_item(name, ingredient_category, item_type, quantity, knowledge_id) values (?,?,?,?,?)"
    params = [ ('童子鸡', '鸡肉', '生食', None, 1), ('老母鸡', '鸡肉', '生食', None, 2), ('鸡腿块', '鸡肉', '生食', None, 3)]
    insert_data_by_sql(insert_sql, params)

def extract_recipe():
    from server.smart_agent.recipe_utils import recipe_info_extract
    recipe_name_dic = {
        "鸡肉": ["荷叶清蒸鸡", "白斩鸡", "豉油鸡", "鸡汤", "黄焖鸡"]
    }
    for category_name in recipe_name_dic.keys():
        recipe_list = recipe_name_dic[category_name]
        for recipe_name in recipe_list:
            recipe_path = get_abs_path("data/recipe/%s/%s" % (category_name, recipe_name))
            with open(recipe_path, 'r', encoding='utf-8') as f:
                recipe_all_line = f.read()

            params = recipe_info_extract(recipe_name, category_name, recipe_all_line)
            insert_sql = """ insert into recipe (
                name, category_name, main_ingredient_requirement, ingredient_all,
              cooking_main_method, cooking_steps, cooking_time, precaution, taste )
              values(?, ?, ?, ?, ?, ?, ?, ?, ?)"""
            insert_data_by_sql(insert_sql, params)

def extract_food_item():
    import cv2
    import numpy as np
    from rapidocr_onnxruntime import RapidOCR

    from smart_agent.food_item_utils import extract_food_item_knowledge_info

    engine = RapidOCR()

    food_item_knowledge_dic = {"鸡肉": {"崇明童子鸡": 4, "老母鸡": 3, "鸡腿块": 4}, "羊肉": {"羊肉片": 3}, "猪肉": {"猪腿肉": 3}}
    # {"鸡肉": {"崇明童子鸡": 4, "老母鸡": 3, "鸡腿块": 4}, "羊肉": {"羊肉片": 3}, "猪肉": {"猪腿肉": 3}}
    for category_name in food_item_knowledge_dic.keys():
        food_item_dic = food_item_knowledge_dic[category_name]
        for food_item_name in food_item_dic.keys():
            food_file_cnt = food_item_dic[food_item_name]
            lines_all = []
            for idx in range(1, 1 + food_file_cnt):
                file_name = get_abs_path("data/food_item/%s/%s/%d.jpg" % (category_name, food_item_name, idx))
                print(file_name)
                img = cv2.imdecode(np.fromfile(file_name, dtype=np.uint8), cv2.IMREAD_COLOR)
                out, _ = engine(img)

                lines = []
                for box, text, score in (out or []):
                    pts = np.asarray(box, dtype=float).reshape(-1, 2)
                    x, y = round(float(pts[:, 0].mean()), 1), round(float(pts[:, 1].mean()), 1)
                    lines.append({"x": x, "y": y, "text": text, "score": round(float(score), 3)})

                lines.sort(key=lambda item: (item["y"], item["x"]))
                lines_all.extend(lines)
            food_item_knowledge_info = extract_food_item_knowledge_info(lines_all)
            insert_sql = """ insert into food_item_knowledge (name, ingredient_category, 
                        item_type, ingredient_feature, quantity, description, recommended_recipe) 
                        values (?, ?, ?, ?, ?, ?, ?)"""
            params = (food_item_name, category_name, 1, food_item_knowledge_info["ingredient_feature"],
                      food_item_knowledge_info["quantity"], food_item_knowledge_info["description"], food_item_knowledge_info["recommended_recipe"])
            insert_data_by_sql(insert_sql, params)


if __name__ == '__main__':
    create_table()
    init_food_item_data()
    # extract_recipe()
    # extract_food_item()


# info_extract_food()