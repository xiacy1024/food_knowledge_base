
from base_utils import *
import sqlite3
from contextlib import closing

def get_conn():
    conn = sqlite3.connect(get_abs_path(DB_PATH), timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 30000")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA synchronous = NORMAL")
    return conn

def execute_sql(sql, params=()):
    with closing(get_conn()) as conn:
        with conn:
            cur = conn.execute(sql, params)
            return cur.fetchall()

def insert_data_by_sql(sql, params=()):
    with closing(get_conn()) as conn:
        with conn:
            cursor = conn.cursor()
            if isinstance(params, list):
                cursor.executemany(sql, params)
            else:
                cursor.execute(sql, params)
            return cursor.lastrowid