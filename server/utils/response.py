
from flask import jsonify

SUCCESS = 0

def ok(data=None, message='success'):
    return jsonify({"code": SUCCESS, "message": message, "data": data})

def fail(message, code=1, status=400):
    return jsonify({"code": code, "message": message, "data": None}), status
