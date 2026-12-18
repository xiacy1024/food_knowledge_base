
from smart_agent.base import llm
from pydantic import BaseModel, Field

with open("smart_agent/prompt/food_item_knowledge.prompt", 'r', encoding='utf-8') as f:
    food_item_knowledge_template_str = f.read()

with open("smart_agent/prompt/food_item.prompt", 'r', encoding='utf-8') as f:
    food_item_template_str = f.read()

def extract_food_item_knowledge_info(text_list):
    class FoodItemKnowledgeOutput(BaseModel):
        ingredient_feature: str = Field(description = "食材特征描述")
        quantity: str = Field(description = "食材数量")
        category: str = Field(description = "食材类别")
        type: str = Field(description = "食材类型")
        description: str = Field(description = "原料信息描述")
        recommended_recipe: str = Field(description = "推荐做法")

    messages = [
        {"role": "system", "content": food_item_knowledge_template_str},
        {"role": "user", "content": str(text_list)},
    ]
    structured_llm = llm.with_structured_output(FoodItemKnowledgeOutput, method="function_calling")
    result = structured_llm.invoke(messages)
    return result.model_dump()

def extract_food_item_info(text_list):
    class FoodItemOutput(BaseModel):
        name: str = Field(description = "食物名称")
        category: str = Field(description = "食品类别")
        type: str = Field(description = "食品类型")
        quantity: str = Field(description = "食品数量")

    class FoodItemListOutput(BaseModel):
        items: list[FoodItemOutput]

    messages = [
        {"role": "system", "content": food_item_template_str},
        {"role": "user", "content": str(text_list)},
    ]
    structured_llm = llm.with_structured_output(FoodItemListOutput, method="function_calling")
    result = structured_llm.invoke(messages)
    return result.model_dump()