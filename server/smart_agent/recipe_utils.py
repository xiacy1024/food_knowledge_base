from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from langchain_community.retrievers import BM25Retriever
from pydantic import BaseModel, Field
import jieba

from base_utils import get_abs_path
from smart_agent.base import llm

global info_retrieve_dic

RETRIEVE_RECIPE = "recipe"
RETRIEVE_TASTE = "taste"
RETRIEVE_INGREDIENT = "ingredient"

info_retrieve_dic = {}

for info_type in [RETRIEVE_RECIPE, RETRIEVE_TASTE, RETRIEVE_INGREDIENT]:
    tokenizer = jieba.Tokenizer()
    word_path = get_abs_path("data/word/%s.txt" % info_type)
    tokenizer.load_userdict(word_path)

    def tokenizer_func(text):
        if isinstance(text, (list, tuple)):
            text = " ".join(text)
        return [t for t in tokenizer.lcut(" ".join(text)) if t.strip()]

    with open(word_path, "r", encoding="utf-8") as f:
        bm25_tokens = [line.strip() for line in f if line.strip()]
    info_retrieve_dic[info_type] = { "tokenizer_func": tokenizer_func, "bm25_tokens": bm25_tokens }

def extract(doc_all_line, retrieve_key, parent_chunk_size, parent_chunk_overlap, child_chunk_size, child_chunk_overlap, bm_k = 0, vector_k = 0):
    parent_splitter = RecursiveCharacterTextSplitter(chunk_size = parent_chunk_size, chunk_overlap = parent_chunk_overlap)
    parent_chunks = parent_splitter.split_documents([Document(page_content = doc_all_line)])
    preprocess_func = info_retrieve_dic[retrieve_key]["tokenizer_func"]
    bm25_tokens = info_retrieve_dic[retrieve_key]["bm25_tokens"]
    if child_chunk_size == None or child_chunk_overlap == None:
        retriever = BM25Retriever.from_documents(parent_chunks, preprocess_func = preprocess_func, k=bm_k)
        return [ doc.page_content for doc in retriever.invoke(bm25_tokens)]
    else:
        child_splitter = RecursiveCharacterTextSplitter(chunk_size=child_chunk_size, chunk_overlap=child_chunk_overlap)
        parent_text_dic = {}
        all_child_docs = []
        for parent_idx, parent in enumerate(parent_chunks):
            parent_text_dic[parent_idx] = parent.page_content
            child_chunks = child_splitter.split_documents([parent])
            for child in child_chunks:
                child.metadata["parent_idx"] = parent_idx
            all_child_docs.extend(child_chunks)
        retriever = BM25Retriever.from_documents(all_child_docs, preprocess_func=preprocess_func, k=bm_k)
        retriever_parent_idx_list = [ doc.metadata["parent_idx"] for doc in retriever.invoke(bm25_tokens) ]
        retriever_parent_idx_list = list(set(retriever_parent_idx_list))
        if vector_k != 0:
            from smart_agent.langchain_embedding_utils import embedding_model
            from langchain_chroma import Chroma
            from langchain_classic.retrievers import EnsembleRetriever
            child_vectorstore = Chroma.from_documents(
                all_child_docs,
                embedding_model,
                collection_name="children",
            )
            vector_retriever = child_vectorstore.as_retriever(search_kwargs={"k": 5})
            retriever = EnsembleRetriever(
                retrievers=[retriever, vector_retriever],
                weights=[0.9, 0.1],
            )
        retriever_parent_idx_list = [doc.metadata["parent_idx"] for doc in retriever.invoke(bm25_tokens)]
        retriever_parent_idx_list = list(set(retriever_parent_idx_list))

        return [ parent_text_dic[parent_idx] for parent_idx in retriever_parent_idx_list ]

def extract_recipe_info(text_list, prompt) -> dict:
    base_prompt = "直接输出结果，不要保留背景信息。"
    messages = [
        {"role": "system", "content": prompt},
        {"role": "user", "content": f"{base_prompt}原文本如下：\n{'\n'.join(text_list)}"},
    ]
    result = llm.invoke(messages)
    return result.text

with open("smart_agent/prompt/recipe.prompt", 'r', encoding='utf-8') as f:
    recipe_template_str = f.read()

def extract_cooking_method_info(text_list):
    class CookingMethodOutput(BaseModel):
        main_ingredient_requirement: str = Field(description = "主料描述")
        ingredient_all: str = Field(description = "菜品的原料信息")
        cooking_main_method: str = Field(description = "主要烹调方法")
        cooking_steps: str = Field(description = "制作菜品的详细步骤")
        cooking_time: int = Field(description = "制作时长")
        precaution: str = Field(description = "注意事项或制作要点")

    messages = [
        {"role": "system", "content": recipe_template_str},
        {"role": "user", "content": str(text_list)},
    ]
    structured_llm = llm.with_structured_output(CookingMethodOutput, method="function_calling")
    result = structured_llm.invoke(messages)
    return result.model_dump()

def recipe_info_extract(recipe_name, category_name, recipe_all_line):  # data/recipe_清蒸鸡

    cooking_method_text_list = extract(recipe_all_line, RETRIEVE_RECIPE,
            1000, 100, 200,20, 5)
    result = extract_cooking_method_info(cooking_method_text_list)
    main_ingredient_requirement = result.get("main_ingredient_requirement", "")
    ingredient_all = result.get("ingredient_all", "")
    cooking_main_method = result.get("cooking_main_method", "")
    cooking_steps = result.get("cooking_steps", "")
    cooking_time = result.get("cooking_time", 20)
    precaution = result.get("precaution", "")

    taste_text_list = extract(recipe_all_line, RETRIEVE_TASTE,
            100, 10, None,None, 5)
    taste = extract_recipe_info(taste_text_list, "从输入文本列表里提取菜品口味特点，不要有其它信息，概括到20字以内。如果没有口味信息就返回空字符串")

    ingredient_text_list = extract(recipe_all_line, RETRIEVE_INGREDIENT,
            100, 10, 50, 10, 5)
    main_ingredient_requirement = extract_recipe_info(ingredient_text_list + [main_ingredient_requirement, cooking_steps, precaution],
             f"从输入文本列表里提取对{category_name}食材的要求，不需要辅材或调味料信息，不要有其他信息，概括到20字以内。如果没有就返回空字符串")

    params = (recipe_name, category_name, main_ingredient_requirement, ingredient_all,
              cooking_main_method, cooking_steps, cooking_time, precaution, taste)

    return params