
from langchain_core.embeddings import Embeddings
from smart_agent.base import embedding_model_path
class LocalSentenceTransformerEmbeddings(Embeddings):

    def __init__(self, model_path: str, device: str = "cpu"):
        # 本地路径加载，不发起任何网络请求
        self.model = SentenceTransformer(model_path, device=device)
        self.normalize = True

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        vectors = self.model.encode(texts, normalize_embeddings=self.normalize, show_progress_bar=False)
        return vectors.tolist()

    def embed_query(self, text: str) -> List[float]:
        vector = self.model.encode(text, normalize_embeddings=self.normalize, show_progress_bar=False)
        return vector[0].tolist()

embedding_model = LocalSentenceTransformerEmbeddings(
    model_path=embedding_model_path,
    device="cpu"
)