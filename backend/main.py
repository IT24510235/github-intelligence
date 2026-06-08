from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from database import engine, Base
from models import User, SearchHistory
from auth import get_password_hash, verify_password, create_access_token, get_current_user, get_db
from github_api import fetch_github_profile
from linkedin_api import fetch_linkedin_profile
from ai_service import generate_ai_insights, generate_interview_questions, compare_developers

# Create database tables
Base.metadata.create_all(bind=engine)

# Initialize FastAPI app
app = FastAPI(title="DevInsights API", version="1.0.0", description="Developer Intelligence Platform")

# CORS middleware (allows frontend to call backend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response Models
class UserCreate(BaseModel):
    email: str
    password: str
    name: str

class CompareRequest(BaseModel):
    github_username: str
    linkedin_username: str

class SearchSaveRequest(BaseModel):
    github_username: str
    linkedin_username: Optional[str] = None

class Token(BaseModel):
    access_token: str
    token_type: str

# Root endpoint
@app.get("/")
async def root():
    return {
        "name": "DevInsights API",
        "version": "1.0.0",
        "status": "running",
        "endpoints": [
            "POST /api/github/{username}",
            "POST /api/linkedin/{username}",
            "POST /api/compare",
            "POST /register",
            "POST /token"
        ]
    }

# Health check
@app.get("/health")
async def health():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

# GitHub Profile Endpoint
@app.post("/api/github/{username}")
async def get_github_profile(username: str, token: Optional[str] = None):
    try:
        result = await fetch_github_profile(username, token)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# LinkedIn Profile Endpoint
@app.post("/api/linkedin/{username}")
async def get_linkedin_profile(username: str):
    try:
        result = await fetch_linkedin_profile(username)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# Compare Profiles Endpoint
@app.post("/api/compare")
async def compare_profiles(request: CompareRequest):
    try:
        github_data = await fetch_github_profile(request.github_username)
        linkedin_data = await fetch_linkedin_profile(request.linkedin_username)
        
        # Calculate match score
        match_score = 0
        
        # Name match (50 points)
        github_name = github_data['name'].lower().split(' ')[0] if github_data['name'] else ""
        linkedin_name = linkedin_data['name'].lower().split(' ')[0] if linkedin_data['name'] else ""
        if github_name and linkedin_name and github_name == linkedin_name:
            match_score += 50
        
        # Tech stack match (50 points)
        github_lang = github_data.get('top_language', '').lower()
        linkedin_skills = [s.lower() for s in linkedin_data.get('skills', [])]
        if github_lang and any(github_lang in skill for skill in linkedin_skills):
            match_score += 50
        
        # Recommendations based on match score
        recommendations = []
        if match_score < 40:
            recommendations.append("Update your LinkedIn skills to match your GitHub activity")
            recommendations.append("Ensure both profiles have consistent professional information")
        elif match_score < 70:
            recommendations.append("Your profiles are fairly consistent. Add GitHub projects to LinkedIn")
        else:
            recommendations.append("Excellent profile consistency! Recruiters will find you easily")
        
        return {
            "github": github_data,
            "linkedin": linkedin_data,
            "match_score": match_score,
            "recommendations": recommendations,
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# User Registration
@app.post("/register")
async def register_user(user: UserCreate, db: Session = Depends(get_db)):
    # Check if user exists
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user
    hashed_password = get_password_hash(user.password)
    db_user = User(
        email=user.email,
        hashed_password=hashed_password,
        name=user.name
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    return {"message": "User created successfully", "user_id": db_user.id, "email": db_user.email}

# User Login (get access token)
@app.post("/token", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=30)
    )
    return {"access_token": access_token, "token_type": "bearer"}

# Get current user profile
@app.get("/api/user/profile")
async def get_user_profile(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "name": current_user.name,
        "created_at": current_user.created_at.isoformat()
    }

# Save search history
@app.post("/api/search/save")
async def save_search_history(
    request: SearchSaveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    search = SearchHistory(
        user_id=current_user.id,
        github_username=request.github_username,
        linkedin_username=request.linkedin_username or "",
        searched_at=datetime.utcnow()
    )
    db.add(search)
    db.commit()
    
    return {"message": "Search saved successfully"}

# Get search history
@app.get("/api/search/history")
async def get_search_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    limit: int = 10
):
    history = db.query(SearchHistory).filter(
        SearchHistory.user_id == current_user.id
    ).order_by(SearchHistory.searched_at.desc()).limit(limit).all()
    
    return [
        {
            "id": h.id,
            "github": h.github_username,
            "linkedin": h.linkedin_username,
            "date": h.searched_at.isoformat()
        }
        for h in history
    ]

# Run the app (for local development)
# Add this new endpoint after your existing endpoints
@app.post("/api/ai/insights/{username}")
async def get_ai_insights(username: str):
    """Get AI-powered insights about a developer"""
    try:
        # Fetch GitHub data first
        github_data = await fetch_github_profile(username)
        
        # Generate AI insights
        insights = await generate_ai_insights(github_data)
        
        return {
            "developer": github_data['username'],
            "ai_insights": insights,
            "generated_by": "Gemini AI",
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/ai/questions/{username}")
async def get_interview_questions(username: str):
    """Generate personalized interview questions"""
    try:
        github_data = await fetch_github_profile(username)
        questions = await generate_interview_questions(github_data)
        
        return {
            "developer": github_data['username'],
            "questions": questions,
            "generated_by": "Gemini AI"
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/ai/compare")
async def ai_compare(request: CompareRequest):
    """AI-powered comparison of two developers"""
    try:
        dev1 = await fetch_github_profile(request.github_username)
        dev2 = await fetch_github_profile(request.linkedin_username)
        
        comparison = await compare_developers(dev1, dev2)
        
        return {
            "developer_a": dev1['username'],
            "developer_b": dev2['username'],
            "comparison": comparison,
            "generated_by": "Gemini AI"
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# Run the app (for local development)
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)