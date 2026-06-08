import os
from dotenv import load_dotenv
load_dotenv()

import google.generativeai as genai
from typing import Dict, Any, List

# Configure Gemini
def setup_gemini(api_key: str = None):
    if api_key is None:
        api_key = os.getenv("GEMINI_API_KEY", "YOUR_API_KEY_HERE")
    genai.configure(api_key=api_key)
    return genai.GenerativeModel('gemini-1.5-flash')

model = setup_gemini()

async def generate_ai_insights(github_data: Dict[str, Any], linkedin_data: Dict[str, Any] = None) -> Dict[str, Any]:
    """Generate real AI insights about a developer"""
    
    # Build prompt
    prompt = f"""
You are a senior technical recruiter analyzing a developer's GitHub profile. Provide honest, specific insights.

GitHub Profile:
- Name: {github_data.get('name', 'Unknown')}
- Username: {github_data.get('username', 'Unknown')}
- Bio: {github_data.get('bio', 'No bio')}
- Top Language: {github_data.get('top_language', 'Unknown')}
- Total Repos: {github_data.get('repos', 0)}
- Total Stars Received: {github_data.get('total_stars', 0)}
- Followers: {github_data.get('followers', 0)}
- Following: {github_data.get('following', 0)}
- Activity Score: {github_data.get('activity_score', 0)}/100
- Account Age: {github_data.get('joined_year', 'Unknown')}

Based on this data, provide the following in JSON format ONLY (no other text):

{{
    "summary": "One sentence describing this developer's level and focus (e.g., 'Senior Python developer with strong open source contributions')",
    "strengths": ["3 specific technical or professional strengths"],
    "weaknesses": ["2-3 areas for improvement"],
    "estimated_experience_level": "Entry/Junior/Mid/Senior/Principal",
    "would_hire": "Yes/No - and why in one sentence",
    "best_role": "What job title fits them best (e.g., 'Frontend Engineer', 'Data Scientist')",
    "unique_insight": "One non-obvious observation about their coding style or patterns"
}}

Be honest and specific. Don't be generic. If data is limited, say so.
"""
    
    try:
        response = model.generate_content(prompt)
        import json
        # Extract JSON from response
        text = response.text
        # Find JSON block
        start = text.find('{')
        end = text.rfind('}') + 1
        if start != -1 and end != 0:
            json_str = text[start:end]
            insights = json.loads(json_str)
        else:
            insights = fallback_insights(github_data)
    except Exception as e:
        print(f"AI error: {e}")
        insights = fallback_insights(github_data)
    
    return insights

async def generate_interview_questions(github_data: Dict[str, Any]) -> List[str]:
    """Generate personalized interview questions based on their actual repos"""
    
    prompt = f"""
You are a technical interviewer. Based on this developer's GitHub profile, generate 5 specific interview questions.

Developer: {github_data.get('name', 'Unknown')}
Top Language: {github_data.get('top_language', 'Unknown')}
Bio: {github_data.get('bio', 'No bio')}
Total Repos: {github_data.get('repos', 0)}
Stars Received: {github_data.get('total_stars', 0)}

Generate 5 questions that are:
1. Specific to their tech stack
2. Challenging but fair
3. Related to actual skills they might have
4. Not generic "tell me about yourself"

Return ONLY a JSON array of 5 strings, like:
["Question 1", "Question 2", "Question 3", "Question 4", "Question 5"]
"""
    
    try:
        response = model.generate_content(prompt)
        import json
        text = response.text
        start = text.find('[')
        end = text.rfind(']') + 1
        if start != -1 and end != 0:
            json_str = text[start:end]
            questions = json.loads(json_str)
            return questions[:5]
    except Exception as e:
        print(f"Question generation error: {e}")
    
    # Fallback questions
    return [
        f"Tell me about your experience with {github_data.get('top_language', 'programming')}.",
        "Describe a challenging bug you fixed recently.",
        "How do you approach learning new technologies?",
        "What's your preferred development workflow?",
        "Where do you see yourself in 2 years?"
    ]

async def compare_developers(dev1: Dict[str, Any], dev2: Dict[str, Any]) -> Dict[str, Any]:
    """AI-powered comparison of two developers"""
    
    prompt = f"""
Compare these two developers for a hiring decision:

DEVELOPER A:
- Name: {dev1.get('name', 'Unknown')}
- Top Language: {dev1.get('top_language', 'Unknown')}
- Repos: {dev1.get('repos', 0)}
- Stars: {dev1.get('total_stars', 0)}
- Followers: {dev1.get('followers', 0)}
- Bio: {dev1.get('bio', 'No bio')[:100]}

DEVELOPER B:
- Name: {dev2.get('name', 'Unknown')}
- Top Language: {dev2.get('top_language', 'Unknown')}
- Repos: {dev2.get('repos', 0)}
- Stars: {dev2.get('total_stars', 0)}
- Followers: {dev2.get('followers', 0)}
- Bio: {dev2.get('bio', 'No bio')[:100]}

Provide JSON output:
{{
    "better_candidate": "A or B",
    "reason": "Why they are better (1 sentence)",
    "a_strengths": ["2 strengths of Developer A"],
    "b_strengths": ["2 strengths of Developer B"],
    "recommendation": "One sentence advice for the hiring manager"
}}
"""
    
    try:
        response = model.generate_content(prompt)
        import json
        text = response.text
        start = text.find('{')
        end = text.rfind('}') + 1
        if start != -1 and end != 0:
            json_str = text[start:end]
            return json.loads(json_str)
    except Exception as e:
        print(f"Compare error: {e}")
    
    return {
        "better_candidate": "A" if dev1.get('activity_score', 0) > dev2.get('activity_score', 0) else "B",
        "reason": "Based on activity metrics",
        "a_strengths": ["Active contributor"],
        "b_strengths": ["Consistent activity"],
        "recommendation": "Interview both candidates"
    }

def fallback_insights(github_data):
    """Fallback when AI is unavailable"""
    activity = github_data.get('activity_score', 0)
    if activity >= 70:
        level = "Mid to Senior"
        hire = "Yes - strong activity patterns"
    elif activity >= 40:
        level = "Junior to Mid"
        hire = "Yes - potential to grow"
    else:
        level = "Entry Level"
        hire = "Maybe - depends on portfolio quality"
    
    return {
        "summary": f"{github_data.get('top_language', 'Software')} developer with {github_data.get('repos', 0)} repositories",
        "strengths": ["Has GitHub presence", "Shows consistent activity"],
        "weaknesses": ["Limited data for deep analysis", "Add more context for better insights"],
        "estimated_experience_level": level,
        "would_hire": hire,
        "best_role": f"{github_data.get('top_language', 'Software')} Developer",
        "unique_insight": "Consider adding more detailed project descriptions"
    }