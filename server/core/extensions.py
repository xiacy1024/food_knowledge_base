
from flask import Flask, request, g

from utils.response import fail, ok
from utils.db_utils import *
from utils.file_parse_utils import parse_file

import docx
import pymupdf

from smart_agent.recipe_utils import recipe_info_extract
from smart_agent.food_item_utils import extract_food_item_knowledge_info, extract_food_item_info
from smart_agent.smart_answer import smart_answer_pipeline
app = Flask(__name__)

#@app.errorhandler(Exception)
def handle_error(error):
    if isinstance(error, HTTPException):
        status = error.code or 500
        message = str(error.description) if status < 500 else '服务器内部错误'
        return fail(message, status, status)
    return fail('服务器内部错误', 500, 500)

@app.route('/api/get_recipe_by_category', methods=['GET'])
def get_recipe_by_category():
    category = request.args.get('category', type = str)
    if category is None:
        return fail("category is required", 400, 400)
    rows = execute_sql("select * from recipe where category_name =?", (category,))
    result = [dict(row) for row in rows]
    return ok(result)

@app.route('/api/add_recipe', methods=['POST'])
def add_recipe():
    body = request.get_json(silent=True) or {}
    name = body.get("name", "")
    category = body.get("category", "")
    if not name or not category:
        return fail("name and category are required", 400, 400)
    params = (name, category, body.get("main_ingredient_requirement", ""), body.get("ingredient_all", ""),
              body.get("cooking_main_method", ""), body.get("cooking_steps", ""),
              body.get("cooking_time", 0), body.get("precaution", ""), body.get("taste", ""))
    insert_sql = """ insert into recipe (
        name, category_name, main_ingredient_requirement, ingredient_all,
      cooking_main_method, cooking_steps, cooking_time, precaution, taste )
      values(?, ?, ?, ?, ?, ?, ?, ?, ?)"""
    result = insert_data_by_sql(insert_sql, params)
    return ok(result)

def _parse_text_for_llm(text):
    """图片会返回 OCR 行列表，转为纯文本供菜谱/食品条目提取使用。"""
    if isinstance(text, list):
        return "\n".join(
            str(item.get("text", "")) if isinstance(item, dict) else str(item)
            for item in text
        )
    return text or ""


@app.route('/api/upload_recipe_file', methods=['POST'])
def upload_recipe_file():
    f = request.files.get("file")
    name = request.form.get("name", "").strip()
    category = request.form.get("category", "").strip()
    err, text = parse_file(f)
    if err:
        return fail(err, 400, 400)
    text = _parse_text_for_llm(text)

    recipe_name, category_name, main_ingredient_requirement, ingredient_all,\
        cooking_main_method, cooking_steps, cooking_time, precaution, taste = recipe_info_extract(name, category, text)
    return ok({
        "main_ingredient_requirement": main_ingredient_requirement,
        "ingredient_all": ingredient_all,
        "cooking_main_method": cooking_main_method,
        "cooking_steps": cooking_steps,
        "cooking_time": cooking_time,
        "precaution": precaution,
        "taste": taste
    })

@app.route('/api/upload_food_item_file', methods=['POST'])
def upload_food_item_file():
    f = request.files.get("file")
    err, text = parse_file(f)
    if err:
        return fail(err, 400, 400)
    text = _parse_text_for_llm(text)

    food_item_list = extract_food_item_info(text)["items"]
    return ok(food_item_list)

@app.route('/api/get_food_item_knowledge', methods=['GET'])
def get_food_item_knowledge():
    knowledge_id = request.args.get('knowledge_id', type=int)
    select_sql = "select * from food_item_knowledge"
    if knowledge_id:
        rows = execute_sql(select_sql + " where id = ?", (knowledge_id,))
    else:
        rows = execute_sql(select_sql)
    result = [dict(row) for row in rows]
    return ok(result)

@app.route('/api/add_food_item_list', methods=['POST'])
def add_food_item_list():
    food_item_list = request.get_json(silent=True) or []
    insert_sql = """ insert into food_item ( name, ingredient_category, item_type, quantity, knowledge_id )
      values(?, ?, ?, ?, ?)"""
    params = [ (item["name"], item["category"], item["type"], item["quantity"], item["knowledge_id"]) for item in food_item_list]
    result = insert_data_by_sql(insert_sql, params)
    return ok(result)

@app.route('/api/parse_image_file', methods=['POST'])
def parse_image_file():
    f = request.files.get("file")
    err, text = parse_file(f)
    if err:
        return fail(err, 400, 400)

    return ok(text)

@app.route('/api/extract_food_item_knowledge', methods=['POST'])
def extract_food_item_knowledge():
    text = request.get_json(silent=True) or []
    food_item_list = extract_food_item_knowledge_info(text)
    return ok(food_item_list)

@app.route('/api/add_food_item_knowledge', methods=['POST'])
def add_food_item_knowledge():
    body = request.get_json(silent=True) or []
    body = body[0]
    name = body.get("name", "")
    category = body.get("ingredient_category", "")
    if not name or not category:
        return fail("name and category are required", 400, 400)
    params = (name, category, body.get("item_type", ""), body.get("ingredient_feature", ""),
              body.get("quantity", ""), body.get("description", ""),
              body.get("recommended_recipe", ""))
    insert_sql = """ insert into food_item_knowledge (
        name, ingredient_category, item_type, ingredient_feature, quantity, 
        description, recommended_recipe ) values (?, ?, ?, ?, ?, ?, ?)"""
    result = insert_data_by_sql(insert_sql, params)

    return ok(result)

@app.route('/api/get_food_item', methods=['GET'])
def get_food_item():
    select_sql = "select * from food_item"
    rows = execute_sql(select_sql)
    result = [dict(row) for row in rows]
    return ok(result)

@app.route('/api/smart_answer', methods=['GET'])
def smart_answer():
    current_page = request.args.get('current_page', type=str)
    current_id = request.args.get('current_id', type=int)
    category = request.args.get('category', type=str)
    question = request.args.get('question', type=str)
    answer = smart_answer_pipeline(current_page, current_id, category, question)
    print(answer)
    return ok(answer)
