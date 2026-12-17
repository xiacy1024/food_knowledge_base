
create_ingredient_type_table = """
    CREATE TABLE IF NOT EXISTS ingredient (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        name          text NOT NULL,       -- 鸡肉、鸭肉、猪肉、羊肉、牛肉等
        category          text
    )
"""

create_recipe_table = """
    -- 菜品信息表
    CREATE TABLE IF NOT EXISTS recipe (
        id                                  INTEGER PRIMARY KEY AUTOINCREMENT,
        name                                text NOT NULL,
        category_name                       text,          -- 鸡肉、鸭肉、猪肉、羊肉、牛肉等
        main_ingredient_requirement         text,          -- 主料描述，包括种类、月龄、部位等
        ingredient_all                      text,
        cooking_main_method                 text,
        cooking_steps                       text,
        cooking_time                        INTEGER,       -- 分钟数
        precaution                          text,   
        taste                               text           -- 味道描述
    )
"""

create_food_item_table = """
    -- 食物基本信息表
    create table IF NOT EXISTS food_item(
        id                     INTEGER PRIMARY KEY AUTOINCREMENT,
        name                   text,            --  食物名称
        quantity               text,            --  食物数量
        item_type              integer,         -- 1 食材(原料)  2 半成品   3 熟食   
        ingredient_category    text,            -- 鸡肉、鸭肉、羊肉、牛肉、猪肉
        knowledge_id           integer          --  food_item_knowledge表中的id
    )
"""

create_food_item_knowledge_table = """
    -- 食物知识库信息表
    create table IF NOT EXISTS food_item_knowledge(
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,   
        name                  text,  
        ingredient_category   text,    -- 鸡肉、鸭肉、羊肉、牛肉、猪肉
        item_type             text,    -- 1 食材  2 半成品   3 熟食
        ingredient_feature    text,    -- 月龄、品种、部位等
        taste                 text,    -- 口味
        description           text,    
        recommended_recipe    text     -- 推荐做法
    )
"""