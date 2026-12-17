
from pathlib import Path
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

from core.extensions import app

import logging
import os

if __name__ == '__main__':
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8000))
    debug = os.getenv("FLASK_DEBUG", "0") == "1"
    debug = 1
    logging.basicConfig(level=logging.DEBUG if debug else logging.INFO)
    app.run(debug=debug, host=host, port=port, threaded=True)