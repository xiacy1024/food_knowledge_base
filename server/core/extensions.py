
from flask import Flask, request, g

from utils.response import fail, ok
from utils.db_utils import *
from utils.file_parse_utils import parse_file

import docx
import pymupdf

from smart_agent.recipe_utils import recipe_info_extract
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

@app.route('/api/upload_recipe_file', methods=['POST'])
def upload_recipe_file():
    f = request.files.get("file")
    name = request.form.get("name", "").strip()
    category = request.form.get("category", "").strip()
    err, text = parse_file(f)
    if err:
        return fail(err, 400, 400)

    recipe_name, category_name, main_ingredient_requirement, ingredient_all,\
        cooking_main_method, cooking_steps, cooking_time, precaution, taste = recipe_info_extract(name, category, text)
    print(main_ingredient_requirement, ingredient_all,\
        cooking_main_method, cooking_steps, cooking_time, precaution, taste)
    return ok({
        "main_ingredient_requirement": main_ingredient_requirement,
        "ingredient_all": ingredient_all,
        "cooking_main_method": cooking_main_method,
        "cooking_steps": cooking_steps,
        "cooking_time": cooking_time,
        "precaution": precaution,
        "taste": taste
    })