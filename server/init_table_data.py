
from pathlib import Path
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[0] / ".env")

from base_utils import *

from utils.db_utils import *
from utils.create_table_sql import *

def create_table():
    for create_sql in [create_recipe_table, create_food_item_table, create_food_item_knowledge_table]:
        execute_sql(create_sql)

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

if __name__ == '__main__':
    create_table()
    extract_recipe()

# info_extract_food()