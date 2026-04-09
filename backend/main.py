from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware  # 
import shutil, os



import uuid
from datetime import datetime


documents = {}
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@app.post("/upload")
async def upload(file: UploadFile = File(...)):
    doc_id = str(uuid.uuid4())

    file_location = f"uploads/{doc_id}_{file.filename}"
    
    with open(file_location, "wb") as f:
        f.write(await file.read())

    documents[doc_id] = {
        "id": doc_id,
        "filename": file.filename,
        "file_size": 0,
        "status": "uploaded",
        "created_at": str(datetime.now()),
        "result": None
    }

    return documents[doc_id]

@app.get("/documents")
def list_documents():
    return list(documents.values())

@app.get("/documents/{doc_id}")
def get_document(doc_id: str):
    return documents.get(doc_id)

@app.post("/documents/{doc_id}/result")
def update_result(doc_id: str, result: dict):
    if doc_id in documents:
        documents[doc_id]["result"] = result
        documents[doc_id]["status"] = "processed"
    return documents[doc_id]    

@app.post("/documents/{doc_id}/finalize")
def finalize(doc_id: str):
    if doc_id in documents:
        documents[doc_id]["status"] = "completed"
    return documents[doc_id]

@app.post("/documents/{doc_id}/retry")
def retry(doc_id: str):
    if doc_id in documents:
        documents[doc_id]["status"] = "processing"
    return documents[doc_id]

@app.get("/progress/{doc_id}")
def progress(doc_id: str):
    return {"progress": 100}

@app.delete("/documents/{doc_id}")
def delete_document(doc_id: str):
    if doc_id not in documents:
        return {"error": "Document not found"}

    filename = documents[doc_id]["filename"]
    file_path = os.path.join(UPLOAD_DIR, f"{doc_id}_{filename}")

    # file delete karo (agar exist karti hai)
    if os.path.exists(file_path):
        os.remove(file_path)

    # memory se bhi delete karo
    del documents[doc_id]

    return {"message": "Document deleted successfully"}