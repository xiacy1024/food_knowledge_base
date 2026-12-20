
import os
from openai import OpenAI
from vanna.legacy.chromadb import ChromaDB_VectorStore
from vanna.legacy.openai import OpenAI_Chat

from base_utils import *
from utils.create_table_sql import *
import os

from base_utils import get_abs_path, DB_PATH

class LocalVanna(ChromaDB_VectorStore, OpenAI_Chat):
    def __init__(self):
        ChromaDB_VectorStore.__init__(self, config={"path": get_abs_path('./')})
        OpenAI_Chat.__init__(self,
            client = OpenAI(api_key = os.getenv("MODEL_API_KEY", ""), base_url = os.getenv("MODEL_BASE_URL", "")),
            config = {"model": os.getenv("MODEL_NAME", "")}
        )

vn = LocalVanna()
vn.connect_to_sqlite(DB_PATH)

for create_sql in [create_recipe_table, create_food_item_table, create_food_item_knowledge_table]:
    vn.train(ddl = create_sql)
vn.train(documentation="""
recipe.category_name, food_item.ingredient_category, food_item_knowledge.ingredient_category都是食品类别，值为鸡肉、鸭肉、牛肉、羊肉、猪肉
food_item.item_type, food_item_knowledge.item_type表示食物类型(生食、半成品、熟食、其它)，如果搜索的是生食的话需指定item_type='生食'
food_item.knowledge_id → food_item_knowledge.id
recipe.ingredient_all, recipe.cooking_steps, recipe.precaution, food_item_knowledge.description, food_item_knowledge.recommended_recipe都是长文本字段，当限定返回简略信息的时候不要返回该列信息
""")