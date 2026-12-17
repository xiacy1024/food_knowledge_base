

from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI
from langgraph.graph import StateGraph, END

import os
api_key = os.getenv("MODEL_API_KEY", "")   # deepseek
base_url = os.getenv("MODEL_BASE_URL", "")  #
model_name = os.getenv("MODEL_NAME", "")

llm = ChatOpenAI(
    model = model_name, openai_api_key = api_key, openai_api_base = base_url,
    temperature=0.1, max_tokens=2048,
    # extra_body={"enable_thinking": False}  # qwen
    extra_body = {"thinking": {"type": "disabled"}}# deepseek
)

embedding_model_path = '../../../work/models/shibing624/text2vec-base-chinese'


