import httpx
from datetime import datetime, timezone
from typing import Dict, Any, Optional

async def fetch_github_profile(username: str, token: Optional[str] = None) -> Dict[str, Any]:
    headers = {}
    if token:
        headers["Authorization"] = f"token {token}"
    
    async with httpx.AsyncClient() as client:
        # Fetch user data
        user_response = await client.get(f"https://api.github.com/users/{username}", headers=headers)
        
        if user_response.status_code == 404:
            raise Exception(f"GitHub user '{username}' not found")
        if user_response.status_code != 200:
            raise Exception(f"GitHub API error: {user_response.status_code}")
        
        user_data = user_response.json()
        
        # Fetch repositories
        repos_response = await client.get(
            f"https://api.github.com/users/{username}/repos?per_page=100&sort=updated",
            headers=headers
        )
        repos_data = repos_response.json() if repos_response.status_code == 200 else []
        
        # Calculate language distribution
        languages = {}
        total_stars = 0
        for repo in repos_data:
            if repo.get('language'):
                lang = repo['language']
                languages[lang] = languages.get(lang, 0) + 1
            total_stars += repo.get('stargazers_count', 0)
        
        top_language = max(languages.items(), key=lambda x: x[1])[0] if languages else "Unknown"
        
        # Calculate activity score - fixed timezone issue
        recent_repos = 0
        now_utc = datetime.now(timezone.utc)
        
        for repo in repos_data:
            if repo.get('updated_at'):
                updated_str = repo['updated_at']
                if updated_str.endswith('Z'):
                    updated_str = updated_str.replace('Z', '+00:00')
                updated_date = datetime.fromisoformat(updated_str)
                days_diff = (now_utc - updated_date).days
                if days_diff < 90:
                    recent_repos += 1
        
        activity_score = min(100, int(
            (user_data.get('public_repos', 0) * 0.2) +
            (user_data.get('followers', 0) * 0.3) +
            (total_stars * 0.3) +
            (recent_repos * 0.2)
        ))
        
        # Handle join date - fixed timezone
        created_at_str = user_data['created_at']
        if created_at_str.endswith('Z'):
            created_at_str = created_at_str.replace('Z', '+00:00')
        joined_date = datetime.fromisoformat(created_at_str)
        
        # Calculate percentile ranking
        ranking = calculate_percentile(
            user_data.get('followers', 0),
            user_data.get('public_repos', 0),
            total_stars
        )
        
        # Calculate health score
        health = calculate_health_score(repos_data)
        
        # Generate interview questions
        questions = generate_interview_questions(repos_data, top_language)
        
        return {
            "username": user_data['login'],
            "name": user_data.get('name') or user_data['login'],
            "avatar": user_data['avatar_url'],
            "bio": user_data.get('bio') or "No bio provided",
            "location": user_data.get('location') or "Unknown",
            "followers": user_data['followers'],
            "following": user_data['following'],
            "repos": user_data['public_repos'],
            "top_language": top_language,
            "total_stars": total_stars,
            "activity_score": activity_score,
            "joined_year": joined_date.year,
            "url": user_data['html_url'],
            "ranking": ranking,
            "health": health,
            "interview_questions": questions
        }

def calculate_percentile(followers: int, repos: int, stars: int) -> Dict[str, Any]:
    """Calculate developer percentile ranking compared to GitHub averages"""
    avg_followers = 50
    avg_repos = 15
    avg_stars = 20
    
    follower_score = min(100, (followers / avg_followers) * 100) if avg_followers else 0
    repo_score = min(100, (repos / avg_repos) * 100) if avg_repos else 0
    star_score = min(100, (stars / avg_stars) * 100) if avg_stars else 0
    
    overall = (follower_score + repo_score + star_score) / 3
    
    if overall >= 80:
        rank = "Top 10% Developer"
    elif overall >= 60:
        rank = "Top 25% Developer"
    elif overall >= 40:
        rank = "Average Developer"
    else:
        rank = "Getting Started"
    
    return {"score": round(overall), "rank": rank}

def calculate_health_score(repos: list) -> Dict[str, Any]:
    """Calculate activity health score based on recent commits"""
    from datetime import datetime, timezone
    
    now = datetime.now(timezone.utc)
    recent_activity = 0
    
    if not repos:
        return {"health": 0, "status": "💤 No repositories found"}
    
    for repo in repos:
        updated_str = repo.get('updated_at', '')
        if updated_str:
            if updated_str.endswith('Z'):
                updated_str = updated_str.replace('Z', '+00:00')
            updated = datetime.fromisoformat(updated_str)
            months_inactive = (now - updated).days / 30
            
            if months_inactive < 1:
                recent_activity += 3
            elif months_inactive < 3:
                recent_activity += 2
            elif months_inactive < 6:
                recent_activity += 1
    
    health = min(100, (recent_activity / len(repos)) * 100 if repos else 0)
    
    if health > 70:
        status = "🔥 Very Active - Great candidate"
    elif health > 40:
        status = "📈 Moderately Active"
    else:
        status = "💤 Low Activity - May be inactive"
    
    return {"health": round(health), "status": status}

def generate_interview_questions(repos: list, top_language: str) -> list:
    """Generate personalized interview questions based on repos"""
    questions = []
    
    # Pick their top repo by stars
    if repos:
        top_repo = max(repos, key=lambda x: x.get('stargazers_count', 0))
        repo_name = top_repo.get('name', '')
        repo_desc = top_repo.get('description', '')
        
        if repo_name:
            questions.append(f"Tell me about your project '{repo_name}'. What problem does it solve?")
            questions.append(f"What was the hardest bug you fixed in {repo_name}?")
        
        if repo_desc:
            questions.append(f"Your repo description says: '{repo_desc[:100]}...' Can you elaborate on the technical challenges?")
    
    # Language-specific questions
    language_questions = {
        "Python": "How do you handle memory management and async operations in Python?",
        "JavaScript": "Explain closures, promises, and how you've used them in your projects.",
        "TypeScript": "How do you use TypeScript interfaces vs types? Give a real example.",
        "Java": "Explain OOP principles with examples from your code.",
        "Go": "How do you handle concurrency and goroutines in Go?",
        "React": "Explain your component architecture and state management approach.",
        "Django": "How do you structure Django projects for scalability?"
    }
    
    if top_language in language_questions:
        questions.append(language_questions[top_language])
    
    # Add general questions if we don't have enough
    if len(questions) < 3:
        questions.append("How do you approach code reviews and testing?")
        questions.append("Describe your development workflow from idea to deployment.")
    
    return questions[:5]