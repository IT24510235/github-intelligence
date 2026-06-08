from typing import Dict, Any

async def fetch_linkedin_profile(username: str) -> Dict[str, Any]:
    # Extract username from URL if full URL provided
    if 'linkedin.com/in/' in username:
        parts = username.split('/in/')
        if len(parts) > 1:
            username = parts[1].split('/')[0].split('?')[0]
    
    # Format name from username
    name_parts = username.replace('-', ' ').split()
    formatted_name = ' '.join([p.capitalize() for p in name_parts])
    
    # Mock data (LinkedIn API requires OAuth approval)
    return {
        "username": username,
        "name": formatted_name,
        "avatar": f"https://ui-avatars.com/api/?name={formatted_name.replace(' ', '+')}&background=0a66c2&color=fff&size=128",
        "headline": "Software Developer",
        "location": "Remote",
        "connections": 350,
        "skills": ["JavaScript", "Python", "React", "Node.js", "Git", "APIs"],
        "experience": [
            {"title": "Software Engineer", "company": "Tech Corp", "period": "2022-Present"}
        ],
        "url": f"https://linkedin.com/in/{username}"
    }