
from smart_agent.base import *
from smart_agent.vanna_utils import vn
from pydantic import field_validator
from typing import TypedDict, List, Dict, Any

class AgentState(TypedDict):
    current_page: str
    current_id: int
    current_food_type: str
    question: str
    food_type: str
    ingredient: str
    recipe: str
    ingredient_detail: int
    match: int
    ingredient_row_data: List[Dict[str, Any]]
    recipe_row_data: List[Dict[str, Any]]
    answer: str

with open("smart_agent/prompt/intent.prompt", 'r', encoding='utf-8') as f:
    intent_template_str = f.read()

import json
import re

class IntentOutput(BaseModel):
    food_type: str = Field(description="食材类型")
    ingredient: str = Field(description="当前食材原料id")
    recipe: str = Field(description="当前菜谱id")
    ingredient_detail: int = Field(description="是否需要食材原料细节")
    match: int = Field(description="是否需要食材和菜品匹配")

    @field_validator("food_type")
    @classmethod
    def check_type(cls, v):
        return v if v in {"鸡肉","鸭肉","牛肉","羊肉","猪肉","其它"} else "其它"

    @field_validator("ingredient", "recipe")
    @classmethod
    def check_id(cls, v):
        if v in ("none", "all"):
            return v
        return v if re.fullmatch(r"\d{1,10}", v) else "none"


intent_structured_llm = llm.with_structured_output(IntentOutput, method="function_calling")

def intent_node(state: AgentState) -> dict:
    input_str = json.dumps({
        "current_page": state["current_page"],
        "current_id": state["current_id"],
        "current_food_type": state["current_food_type"],
        "question": state["question"]
    },  ensure_ascii=False)

    messages = [
        {"role": "system", "content": intent_template_str},
        {"role": "user", "content": f"请处理以下 JSON 数据：\n{input_str}"},
    ]

    result = intent_structured_llm.invoke(messages).model_dump()
    print("intent------------------------------------")
    print(result)
    return result

def vanna_query_node(state: AgentState):
    safe_id = lambda x: x if x in ("none", "all") or re.fullmatch(r"\d{1,10}", x) else "none"

    food_type, ingredient, recipe = state["food_type"], safe_id(state["ingredient"]), safe_id(state["recipe"])
    ingredient_detail, match = state["ingredient_detail"], state["match"]

    food_type_hint = f", 食材类型：{food_type}" if food_type != "其它" else ""

    def get_id_hint(table_name, filter_type):
        if filter_type == "all":
            return "只要简略信息，不要返回长文本列"
        else:
            return f"限定{table_name}.id = {filter_type}"

    ingredient_base_prompt = "查找食材原料以及食材原料知识库信息" if ingredient_detail or match else "查找食材原料基本信息"

    def parse_vn_res(prompt):
        sql = vn.generate_sql(prompt)
        df = vn.run_sql(sql)
        if df is None or df.empty:
            return "无匹配结果"
        return df.to_markdown(index=False)[:8000]

    ingredient_res = ""
    if ingredient != "none":
        ingredient_prompt = f""" {ingredient_base_prompt}, {get_id_hint("food_item", ingredient)}, {food_type_hint}。 """
        ingredient_res = parse_vn_res(ingredient_prompt)

    recipe_res = ""
    if recipe != "none":
        recipe_prompt = f"查找菜品信息表, {get_id_hint("recipe", recipe)}, {food_type_hint}。"
        recipe_res = parse_vn_res(recipe_prompt)
    return {"ingredient_row_data": ingredient_res, "recipe_row_data": recipe_res}


class AnswerOutput(BaseModel):
    answer: str = Field(description = "答案")

answer_structured_llm = llm.with_structured_output(AnswerOutput, method="function_calling")

def answer_node(state: AgentState) -> dict:
    input_str = json.dumps({
        "ingredient_row_data": state["ingredient_row_data"],
        "recipe_row_data": state["recipe_row_data"],
        "question": state["question"]
    },  ensure_ascii=False)

    prompt = """输入内容中有question表示用户的提问，ingredient_row_data表示原料信息，recipe_row_data表示菜品信息，根据这些已知回答用户的问题。如果无法得出答案就说明，不要编造信息"""
    messages = [
        {"role": "system", "content": prompt },
        {"role": "user", "content": f"请处理以下 JSON 数据：\n{input_str}"},
    ]

    result = answer_structured_llm.invoke(messages).model_dump()
    return result

builder = StateGraph(AgentState)
builder.add_node("intent", intent_node)
builder.add_node("vanna_query", vanna_query_node)
builder.add_node("answer", answer_node)

builder.add_edge("__start__", "intent")
builder.add_edge("intent", "vanna_query")
builder.add_edge("vanna_query", "answer")
builder.add_edge("answer", END)

graph = builder.compile()

def smart_answer_pipeline(current_page, current_id, current_food_type, question):
    result = graph.invoke({
        "current_page": current_page,
        "current_id": current_id,
        "current_food_type": current_food_type,
        "question": question
    })
    return result["answer"]