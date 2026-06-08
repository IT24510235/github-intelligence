const API_URL = 'http://localhost:8000';

// App state
let currentMode = 'both';
let currentUser = null;
let authToken = localStorage.getItem('devinsights_token') || null;

// DOM elements
const githubInput = document.getElementById('githubInput');
const linkedinInput = document.getElementById('linkedinInput');
const githubTokenInput = document.getElementById('githubTokenInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const resultsDiv = document.getElementById('results');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const profileContainer = document.getElementById('profileContainer');
const crossPlatformContainer = document.getElementById('crossPlatformContainer');
const aiInsightsPanel = document.getElementById('aiInsightsPanel');
const interviewQuestionsPanel = document.getElementById('interviewQuestionsPanel');
const exportBtn = document.getElementById('exportBtn');
const shareBtn = document.getElementById('shareBtn');

// Token toggles
const toggleTokenBtn = document.getElementById('toggleTokenBtn');
const tokenCollapsible = document.getElementById('tokenCollapsible');
const tokenChevron = document.getElementById('tokenChevron');

// Auth elements
const authBtn = document.getElementById('authBtn');
const loggedInUserControls = document.getElementById('loggedInUserControls');
const userNameDisplay = document.getElementById('userNameDisplay');
const logoutBtn = document.getElementById('logoutBtn');
const historyBtn = document.getElementById('historyBtn');
const authModal = document.getElementById('authModal');
const closeAuthModalBtn = document.getElementById('closeAuthModalBtn');
const authTabLogin = document.getElementById('authTabLogin');
const authTabRegister = document.getElementById('authTabRegister');
const authNameField = document.getElementById('authNameField');
const authNameInput = document.getElementById('authNameInput');
const authEmailInput = document.getElementById('authEmailInput');
const authPasswordInput = document.getElementById('authPasswordInput');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authAlert = document.getElementById('authAlert');
const authAlertText = document.getElementById('authAlertText');
const authForm = document.getElementById('authForm');

// History elements
const historySidebar = document.getElementById('historySidebar');
const closeHistoryBtn = document.getElementById('closeHistoryBtn');
const historyListContainer = document.getElementById('historyListContainer');

// Listeners
document.addEventListener('DOMContentLoaded', initializeApp);
analyzeBtn.addEventListener('click', analyzeProfile);
exportBtn.addEventListener('click', () => window.print());

// Token input toggle listener
toggleTokenBtn.addEventListener('click', () => {
    const isHidden = tokenCollapsible.classList.contains('hidden');
    if (isHidden) {
        tokenCollapsible.classList.remove('hidden');
        tokenChevron.classList.add('rotate-180');
    } else {
        tokenCollapsible.classList.add('hidden');
        tokenChevron.classList.remove('rotate-180');
    }
});

// Auth modal actions
authBtn.addEventListener('click', () => showAuthModal(true));
closeAuthModalBtn.addEventListener('click', () => showAuthModal(false));
authTabLogin.addEventListener('click', () => setAuthTab('login'));
authTabRegister.addEventListener('click', () => setAuthTab('register'));
authForm.addEventListener('submit', handleAuthSubmit);
logoutBtn.addEventListener('click', handleLogout);

// History actions
historyBtn.addEventListener('click', toggleHistorySidebar);
closeHistoryBtn.addEventListener('click', toggleHistorySidebar);

// Initialize application state
async function initializeApp() {
    // Restore saved token from local storage if any
    const savedToken = localStorage.getItem('github_personal_token');
    if (savedToken) {
        githubTokenInput.value = savedToken;
    }

    // Check user auth token status
    if (authToken) {
        await fetchUserProfile();
    }

    // Read URL parameters for automatic analysis
    const params = new URLSearchParams(window.location.search);
    const githubParam = params.get('github');
    const linkedinParam = params.get('linkedin');
    const modeParam = params.get('mode');

    if (modeParam) {
        setMode(modeParam);
    }

    if (githubParam || linkedinParam) {
        if (githubParam) githubInput.value = githubParam;
        if (linkedinParam) linkedinInput.value = linkedinParam;
        await analyzeProfile();
    }
}

// Mode Selection Handler
function setMode(mode) {
    currentMode = mode;
    
    // Update button visual styles
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
        btn.classList.add('text-slate-400', 'hover:text-slate-200');
    });

    const activeBtn = document.getElementById(`mode${mode.charAt(0).toUpperCase() + mode.slice(1)}`);
    if (activeBtn) {
        activeBtn.classList.remove('text-slate-400', 'hover:text-slate-200');
        activeBtn.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
    }

    // Toggle fields visibility based on mode
    const githubField = document.getElementById('githubFieldContainer');
    const linkedinField = document.getElementById('linkedinFieldContainer');
    const tokenField = document.getElementById('tokenSection');

    if (mode === 'github') {
        githubField.classList.remove('hidden');
        tokenField.classList.remove('hidden');
        linkedinField.classList.add('hidden');
    } else if (mode === 'linkedin') {
        githubField.classList.add('hidden');
        tokenField.classList.add('hidden');
        linkedinField.classList.remove('hidden');
    } else {
        githubField.classList.remove('hidden');
        tokenField.classList.remove('hidden');
        linkedinField.classList.remove('hidden');
    }
}

// Global reset to clear search form
function resetApp() {
    githubInput.value = '';
    linkedinInput.value = '';
    resultsDiv.classList.add('hidden');
    // Clear URL query parameters
    window.history.pushState({}, document.title, window.location.pathname);
}

// Main Analyze Runner
async function analyzeProfile() {
    const githubUsername = githubInput.value.trim();
    const linkedinUsername = linkedinInput.value.trim();
    const githubToken = githubTokenInput.value.trim();

    // Store token locally if entered
    if (githubToken) {
        localStorage.setItem('github_personal_token', githubToken);
    } else {
        localStorage.removeItem('github_personal_token');
    }

    if (currentMode === 'both' && (!githubUsername || !linkedinUsername)) {
        alert('Please enter both GitHub and LinkedIn usernames for full alignment analysis.');
        return;
    }
    if (currentMode === 'github' && !githubUsername) {
        alert('Please enter a GitHub username.');
        return;
    }
    if (currentMode === 'linkedin' && !linkedinUsername) {
        alert('Please enter a LinkedIn username.');
        return;
    }

    showLoading(true);
    resultsDiv.classList.add('hidden');
    crossPlatformContainer.classList.add('hidden');
    profileContainer.innerHTML = '';
    aiInsightsPanel.innerHTML = '';
    interviewQuestionsPanel.innerHTML = '';

    try {
        let githubData = null;
        let linkedinData = null;

        // Fetch profile data based on mode
        if (currentMode === 'both' || currentMode === 'github') {
            updateLoadingText(`Fetching GitHub details for "${githubUsername}"...`);
            let url = `/api/github/${githubUsername}`;
            if (githubToken) {
                url += `?token=${encodeURIComponent(githubToken)}`;
            }
            githubData = await postAPI(url);
        }

        if (currentMode === 'both' || currentMode === 'linkedin') {
            updateLoadingText(`Fetching LinkedIn credentials for "${linkedinUsername}"...`);
            linkedinData = await postAPI(`/api/linkedin/${linkedinUsername}`);
        }

        // Save search to database (only if user is logged in)
        if (currentUser) {
            await saveSearchToHistory(githubUsername, linkedinUsername);
        }

        // Render standard Profile Info
        renderProfiles(githubData, linkedinData);

        // Fetch Cross-Platform alignment
        if (currentMode === 'both' && githubData && linkedinData) {
            updateLoadingText('Computing profile consistency and alignment metrics...');
            const compareResult = await postAPI('/api/compare', {
                github_username: githubUsername,
                linkedin_username: linkedinUsername
            });
            renderCrossPlatformCard(compareResult);
        }

        // Fetch and Render AI insights via Gemini
        if (githubData) {
            updateLoadingText(`Requesting Gemini AI analysis for ${githubData.name}...`);
            const aiData = await fetchAIInsights(githubUsername);
            if (aiData && aiData.ai_insights) {
                displayAIInsights(aiData.ai_insights);
            } else {
                displayAIInsights(fallbackAIInsights(githubData));
            }

            updateLoadingText('Generating interview prep questions...');
            const aiQuestions = await fetchAIQuestions(githubUsername);
            if (aiQuestions && aiQuestions.questions) {
                displayAIQuestions(aiQuestions.questions);
            } else {
                displayAIQuestions(githubData.interview_questions || []);
            }
        } else if (linkedinData) {
            // Limited fallback for LinkedIn only
            displayAIInsights({
                summary: `${linkedinData.name} is a software specialist with headline: "${linkedinData.headline}"`,
                strengths: [
                    "Strong professional presence",
                    `Broad network with ${linkedinData.connections}+ connections`,
                    `Specialist skills including: ${linkedinData.skills.slice(0, 3).join(', ')}`
                ],
                weaknesses: [
                    "Detailed technical code reviews require a connected GitHub profile"
                ],
                estimated_experience_level: "Mid to Senior (Inferred)",
                would_hire: "Yes - profile indicates solid background",
                best_role: linkedinData.headline || "Software Engineer",
                unique_insight: "Validate coding profile by connecting their GitHub repository data."
            });

            // Mock basic questions for LinkedIn profile
            displayAIQuestions([
                `Tell me about your experience working at ${linkedinData.experience[0]?.company || 'your previous company'}.`,
                `How do you keep your skills in ${linkedinData.skills.slice(0, 2).join(' and ')} up to date?`,
                "Describe a project you worked on that required cross-functional collaboration.",
                "How do you resolve technical disagreements within a software team?",
                "What is your preferred development lifecycle methodology?"
            ]);
        }

        resultsDiv.classList.remove('hidden');
    } catch (err) {
        console.error(err);
        alert(`Analysis Error: ${err.message}`);
    } finally {
        showLoading(false);
    }
}

// API POST Helper
async function postAPI(endpoint, body = null) {
    const headers = {
        'Content-Type': 'application/json'
    };
    if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
    }

    const options = {
        method: 'POST',
        headers: headers
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_URL}${endpoint}`, options);
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Internal server error');
    }
    return await response.json();
}

// Fetch AI insights
async function fetchAIInsights(username) {
    try {
        const response = await fetch(`${API_URL}/api/ai/insights/${username}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(authToken && { 'Authorization': `Bearer ${authToken}` })
            }
        });
        if (response.ok) {
            return await response.json();
        }
    } catch (err) {
        console.error('Failed to fetch AI insights:', err);
    }
    return null;
}

// Fetch AI questions
async function fetchAIQuestions(username) {
    try {
        const response = await fetch(`${API_URL}/api/ai/questions/${username}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(authToken && { 'Authorization': `Bearer ${authToken}` })
            }
        });
        if (response.ok) {
            return await response.json();
        }
    } catch (err) {
        console.error('Failed to fetch AI questions:', err);
    }
    return null;
}

// Profile cards renderer
function renderProfiles(github, linkedin) {
    if (github && linkedin) {
        profileContainer.className = 'grid grid-cols-1 md:grid-cols-2 gap-8';
        profileContainer.innerHTML = renderGithubCard(github) + renderLinkedinCard(linkedin);
    } else if (github) {
        profileContainer.className = 'grid grid-cols-1 max-w-2xl mx-auto';
        profileContainer.innerHTML = renderGithubCard(github);
    } else if (linkedin) {
        profileContainer.className = 'grid grid-cols-1 max-w-2xl mx-auto';
        profileContainer.innerHTML = renderLinkedinCard(linkedin);
    }
}

// Render Github Card UI
function renderGithubCard(data) {
    const healthPercent = data.health?.health ?? 0;
    const rankName = data.ranking?.rank ?? 'Developer';
    const rankScore = data.ranking?.score ?? 0;

    return `
        <div class="glass-card p-6 md:p-8 animate-fade-in flex flex-col justify-between">
            <div>
                <!-- Header -->
                <div class="flex items-center gap-4 mb-6">
                    <img src="${data.avatar}" class="w-16 h-16 rounded-2xl border border-slate-700 bg-slate-800" alt="${data.username}">
                    <div>
                        <h3 class="text-xl font-bold text-white tracking-tight">${escapeHtml(data.name)}</h3>
                        <p class="text-slate-400 text-sm flex items-center gap-1.5 mt-0.5">
                            <i class="fab fa-github text-slate-500"></i>
                            <span>@${escapeHtml(data.username)}</span>
                        </p>
                    </div>
                </div>

                <!-- Bio -->
                <p class="text-slate-300 text-sm leading-relaxed mb-6 italic">"${escapeHtml(data.bio)}"</p>

                <!-- Key Metrics Grid -->
                <div class="grid grid-cols-3 gap-4 text-center mb-6 py-4 bg-slate-950/45 rounded-2xl border border-slate-850">
                    <div>
                        <div class="text-xl font-extrabold text-indigo-400">${data.repos}</div>
                        <div class="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Repositories</div>
                    </div>
                    <div>
                        <div class="text-xl font-extrabold text-indigo-400">${data.followers}</div>
                        <div class="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Followers</div>
                    </div>
                    <div>
                        <div class="text-xl font-extrabold text-indigo-400">${data.total_stars}</div>
                        <div class="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Total Stars</div>
                    </div>
                </div>

                <!-- Stats Rows -->
                <div class="space-y-4">
                    <!-- Activity Progress Bar -->
                    <div>
                        <div class="flex justify-between text-xs mb-1.5">
                            <span class="text-slate-400 font-medium">Activity Score</span>
                            <span class="text-indigo-400 font-bold">${data.activity_score}/100</span>
                        </div>
                        <div class="w-full bg-slate-950 rounded-full h-2">
                            <div class="bg-indigo-500 h-2 rounded-full shadow-lg shadow-indigo-500/20" style="width: ${data.activity_score}%"></div>
                        </div>
                    </div>

                    <!-- Health Progress Bar -->
                    <div>
                        <div class="flex justify-between text-xs mb-1.5">
                            <span class="text-slate-400 font-medium">Commit Health Score</span>
                            <span class="text-emerald-400 font-bold">${healthPercent}%</span>
                        </div>
                        <div class="w-full bg-slate-950 rounded-full h-2">
                            <div class="bg-emerald-500 h-2 rounded-full shadow-lg shadow-emerald-500/20" style="width: ${healthPercent}%"></div>
                        </div>
                        <p class="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                            <i class="fas fa-signal"></i>
                            <span>${escapeHtml(data.health?.status || 'Active')}</span>
                        </p>
                    </div>

                    <!-- Extra indicators -->
                    <div class="grid grid-cols-2 gap-3 pt-2 text-xs">
                        <div class="p-2.5 bg-slate-950/30 border border-slate-850 rounded-xl">
                            <span class="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Top Technology</span>
                            <span class="text-slate-200 font-bold flex items-center gap-1.5 mt-0.5">
                                <i class="fas fa-code-branch text-indigo-400"></i>
                                ${escapeHtml(data.top_language)}
                            </span>
                        </div>
                        <div class="p-2.5 bg-slate-950/30 border border-slate-850 rounded-xl">
                            <span class="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Joined Year</span>
                            <span class="text-slate-200 font-bold flex items-center gap-1.5 mt-0.5">
                                <i class="fas fa-calendar-alt text-indigo-400"></i>
                                ${data.joined_year}
                            </span>
                        </div>
                    </div>

                    <!-- Percentile Ranking badge -->
                    <div class="p-3 bg-indigo-950/15 border border-indigo-900/20 rounded-xl flex items-center justify-between">
                        <div class="flex items-center gap-2">
                            <i class="fas fa-trophy text-amber-400"></i>
                            <span class="text-xs font-semibold text-slate-300">${escapeHtml(rankName)}</span>
                        </div>
                        <span class="text-xs bg-indigo-900/30 text-indigo-300 font-bold px-2 py-0.5 rounded-lg border border-indigo-800/25">Percentile: ${rankScore}%</span>
                    </div>

                </div>
            </div>

            <!-- External link -->
            <div class="mt-6 pt-4 border-t border-slate-850">
                <a href="${data.url}" target="_blank" class="block w-full py-2.5 bg-slate-950/60 hover:bg-slate-950 border border-slate-800 rounded-xl text-center text-indigo-400 hover:text-indigo-300 text-xs font-semibold transition">
                    <i class="fab fa-github mr-1.5"></i> View GitHub profile <i class="fas fa-arrow-right ml-1"></i>
                </a>
            </div>
        </div>
    `;
}

// Render LinkedIn Card UI (Mocked data template)
function renderLinkedinCard(data) {
    return `
        <div class="glass-card p-6 md:p-8 animate-fade-in flex flex-col justify-between">
            <div>
                <!-- Header -->
                <div class="flex items-center gap-4 mb-6">
                    <img src="${data.avatar}" class="w-16 h-16 rounded-2xl border border-slate-700 bg-slate-800" alt="${data.username}">
                    <div>
                        <h3 class="text-xl font-bold text-white tracking-tight">${escapeHtml(data.name)}</h3>
                        <p class="text-slate-400 text-sm flex items-center gap-1.5 mt-0.5">
                            <i class="fab fa-linkedin text-blue-500"></i>
                            <span>${escapeHtml(data.headline)}</span>
                        </p>
                    </div>
                </div>

                <!-- Details List -->
                <div class="space-y-4 mb-6">
                    <div class="flex items-center gap-2 text-xs text-slate-400">
                        <i class="fas fa-map-marker-alt text-slate-500 w-4"></i>
                        <span>Location: <strong class="text-slate-300">${escapeHtml(data.location)}</strong></span>
                    </div>
                    <div class="flex items-center gap-2 text-xs text-slate-400">
                        <i class="fas fa-users text-slate-500 w-4"></i>
                        <span>Connections: <strong class="text-slate-300">${data.connections}+</strong></span>
                    </div>
                    <div class="flex items-center gap-2 text-xs text-slate-400">
                        <i class="fas fa-link text-slate-500 w-4"></i>
                        <span>URL: <strong class="text-slate-300 truncate max-w-[200px] inline-block align-bottom">${escapeHtml(data.url)}</strong></span>
                    </div>
                </div>

                <!-- Skills list section -->
                <div class="mb-6">
                    <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">Core Skills Matrix</span>
                    <div class="flex flex-wrap gap-1.5">
                        ${data.skills.map(skill => `
                            <span class="px-2.5 py-1 bg-slate-950/50 border border-slate-850 rounded-lg text-xs text-slate-300 font-medium">
                                ${escapeHtml(skill)}
                            </span>
                        `).join('')}
                    </div>
                </div>

                <!-- Experience section -->
                <div>
                    <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">Professional Experience</span>
                    <div class="space-y-3">
                        ${data.experience.map(exp => `
                            <div class="p-3 bg-slate-950/30 border border-slate-850 rounded-xl">
                                <div class="flex justify-between items-start">
                                    <h4 class="text-xs font-bold text-white">${escapeHtml(exp.title)}</h4>
                                    <span class="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono">${escapeHtml(exp.period)}</span>
                                </div>
                                <p class="text-[11px] text-slate-400 mt-1">${escapeHtml(exp.company)}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>

            <!-- External link -->
            <div class="mt-6 pt-4 border-t border-slate-850">
                <a href="${data.url}" target="_blank" class="block w-full py-2.5 bg-slate-950/60 hover:bg-slate-950 border border-slate-800 rounded-xl text-center text-blue-400 hover:text-blue-300 text-xs font-semibold transition">
                    <i class="fab fa-linkedin-in mr-1.5"></i> View LinkedIn profile <i class="fas fa-arrow-right ml-1"></i>
                </a>
            </div>
        </div>
    `;
}

// Render Consistency Check Card
function renderCrossPlatformCard(data) {
    const score = data.match_score || 0;
    const recommendations = data.recommendations || [];

    let statusColorClass = 'text-red-400 bg-red-950/25 border-red-900/30';
    let progressColorClass = 'bg-red-500 shadow-red-500/20';
    let statusText = 'Low profile consistency - update requested';

    if (score >= 75) {
        statusColorClass = 'text-emerald-400 bg-emerald-950/25 border-emerald-900/30';
        progressColorClass = 'bg-emerald-500 shadow-emerald-500/20';
        statusText = 'Excellent cross-platform consistency!';
    } else if (score >= 40) {
        statusColorClass = 'text-amber-400 bg-amber-950/25 border-amber-900/30';
        progressColorClass = 'bg-amber-500 shadow-amber-500/20';
        statusText = 'Fair consistency - minor tweaks recommended';
    }

    crossPlatformContainer.innerHTML = `
        <div class="glass-card p-6 md:p-8 animate-fade-in border border-slate-800">
            <h3 class="text-base font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                <i class="fas fa-arrows-spin text-indigo-400"></i>
                Cross-Platform Profile Alignment
            </h3>
            
            <div class="grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
                <!-- Circular/Progress Score -->
                <div class="md:col-span-1 text-center border-b md:border-b-0 md:border-r border-slate-800 pb-4 md:pb-0 md:pr-6">
                    <div class="inline-block relative">
                        <span class="text-3xl font-extrabold text-white">${score}%</span>
                        <span class="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Match Index</span>
                    </div>
                </div>

                <!-- Consistency bars & Recommendations -->
                <div class="md:col-span-3 space-y-4">
                    <div class="w-full">
                        <div class="w-full bg-slate-950 rounded-full h-2.5">
                            <div class="h-2.5 rounded-full shadow-lg ${progressColorClass}" style="width: ${score}%"></div>
                        </div>
                    </div>
                    
                    <div class="p-3 rounded-xl border flex items-center gap-2 text-xs ${statusColorClass}">
                        <i class="fas fa-info-circle"></i>
                        <span class="font-medium">${statusText}</span>
                    </div>

                    <div>
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">Alignment Actions</span>
                        <ul class="space-y-1.5">
                            ${recommendations.map(rec => `
                                <li class="text-xs text-slate-350 flex items-start gap-2">
                                    <i class="fas fa-chevron-right text-indigo-500 text-[9px] mt-1"></i>
                                    <span>${escapeHtml(rec)}</span>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    `;
    crossPlatformContainer.classList.remove('hidden');
}

// Display AI insights card
function displayAIInsights(insights) {
    const summary = insights.summary || 'No summary generated.';
    const strengths = insights.strengths || [];
    const weaknesses = insights.weaknesses || [];
    const exp = insights.estimated_experience_level || 'Mid';
    const BestRole = insights.best_role || 'Developer';
    const wouldHire = insights.would_hire || 'N/A';
    const unique = insights.unique_insight || '';

    const html = `
        <div class="glass-card p-6 md:p-8 animate-fade-in flex flex-col justify-between h-full">
            <div>
                <!-- Title -->
                <h3 class="text-lg font-bold text-white tracking-wide mb-5 flex items-center gap-2">
                    <i class="fas fa-brain text-indigo-400"></i>
                    AI-Powered Competency Analysis
                </h3>

                <!-- Summary Callout -->
                <div class="bg-indigo-950/15 border border-indigo-900/20 rounded-2xl p-4 mb-6">
                    <p class="text-sm text-indigo-200 leading-relaxed font-medium">"${escapeHtml(summary)}"</p>
                </div>

                <!-- Strengths & Weaknesses Grid -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">Key Strengths</span>
                        <ul class="space-y-2">
                            ${strengths.map(s => `
                                <li class="text-xs text-slate-300 flex items-start gap-2">
                                    <i class="fas fa-circle-check text-emerald-400 text-xs mt-0.5"></i>
                                    <span>${escapeHtml(s)}</span>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                    <div>
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">Areas for Growth</span>
                        <ul class="space-y-2">
                            ${weaknesses.map(w => `
                                <li class="text-xs text-slate-300 flex items-start gap-2">
                                    <i class="fas fa-circle-arrow-up text-amber-400 text-xs mt-0.5"></i>
                                    <span>${escapeHtml(w)}</span>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                </div>

                <!-- Experience Info -->
                <div class="grid grid-cols-2 gap-4 mb-6">
                    <div class="p-3 bg-slate-950/40 border border-slate-850 rounded-xl">
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Estimated Tier</span>
                        <span class="text-white text-sm font-bold flex items-center gap-1.5 mt-1">
                            <i class="fas fa-sliders text-indigo-400 text-xs"></i>
                            ${escapeHtml(exp)}
                        </span>
                    </div>
                    <div class="p-3 bg-slate-950/40 border border-slate-850 rounded-xl">
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Best Recommended Role</span>
                        <span class="text-white text-sm font-bold flex items-center gap-1.5 mt-1 truncate" title="${escapeHtml(BestRole)}">
                            <i class="fas fa-briefcase text-indigo-400 text-xs"></i>
                            ${escapeHtml(BestRole)}
                        </span>
                    </div>
                </div>

                <!-- Hiring evaluation -->
                <div class="p-4 bg-slate-950/50 border border-slate-850 rounded-2xl space-y-2">
                    <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Hiring Manager Evaluation</span>
                    <p class="text-xs text-slate-350 leading-relaxed">${escapeHtml(wouldHire)}</p>
                </div>
            </div>

            <!-- Unique Insight footer -->
            ${unique ? `
                <div class="mt-6 pt-4 border-t border-slate-850">
                    <p class="text-xs text-indigo-300 italic flex items-start gap-2">
                        <i class="fas fa-lightbulb text-amber-400 mt-0.5"></i>
                        <span><strong>Unique Observation:</strong> ${escapeHtml(unique)}</span>
                    </p>
                </div>
            ` : ''}
        </div>
    `;

    aiInsightsPanel.innerHTML = html;
}

// Display AI-generated interview questions
function displayAIQuestions(questions) {
    if (!questions || questions.length === 0) return;

    const html = `
        <div class="glass-card p-6 md:p-8 animate-fade-in h-full flex flex-col justify-between">
            <div>
                <h3 class="text-lg font-bold text-white tracking-wide mb-5 flex items-center gap-2">
                    <i class="fas fa-circle-question text-indigo-400"></i>
                    Interview Questions
                </h3>
                
                <p class="text-xs text-slate-400 leading-relaxed mb-4">
                    Dynamic, target prep questions based on profile details:
                </p>

                <div class="space-y-4">
                    ${questions.slice(0, 5).map((q, idx) => `
                        <div class="p-3.5 bg-slate-950/35 border border-slate-850 rounded-2xl hover:border-slate-800 transition">
                            <span class="block text-[9px] font-extrabold text-indigo-400 uppercase tracking-widest mb-1">Q${idx + 1}</span>
                            <p class="text-xs text-slate-250 leading-relaxed font-medium">${escapeHtml(q)}</p>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <p class="text-[10px] text-slate-500 mt-6 text-right font-mono">devinsights-engine v1.0</p>
        </div>
    `;

    interviewQuestionsPanel.innerHTML = html;
}

// Fallback AI Insights (Local heuristic engine)
function fallbackAIInsights(githubData) {
    const act = githubData.activity_score || 0;
    const tier = githubData.ranking?.rank || 'Mid level developer';
    
    return {
        summary: `Rule-based profile summary for ${githubData.name}. Focused primary technology: ${githubData.top_language}.`,
        strengths: [
            `Strong knowledge base in ${githubData.top_language}`,
            `Activity score sits at a healthy level of ${act}/100`,
            `Account age indicates experience since joining in ${githubData.joined_year}`
        ],
        weaknesses: [
            "Add detailed repo descriptions to your GitHub settings to refine evaluation patterns",
            "Broaden portfolio repository languages to display tech stack variety"
        ],
        estimated_experience_level: act >= 65 ? "Mid to Senior Tier" : "Junior to Mid Tier",
        would_hire: act >= 50 
            ? "Yes - the activity patterns indicate steady contributions and a clean repository setup."
            : "Review requested - low repo score indicates limited commits. Request additional portfolios.",
        best_role: `${githubData.top_language} Developer`,
        unique_insight: "This profile has a solid foundational baseline, but adding project readmes would boost evaluation metrics."
    };
}

// Shareable Profile Link generator
function shareProfile() {
    const github = githubInput.value.trim();
    const linkedin = linkedinInput.value.trim();
    
    if (!github && !linkedin) {
        alert('Please run a profile search first to generate a shareable URL.');
        return;
    }

    const shareUrl = new URL(window.location.origin + window.location.pathname);
    if (github) shareUrl.searchParams.set('github', github);
    if (linkedin) shareUrl.searchParams.set('linkedin', linkedin);
    shareUrl.searchParams.set('mode', currentMode);

    navigator.clipboard.writeText(shareUrl.toString())
        .then(() => {
            alert('Shareable URL copied to clipboard! You can share this link to load this profile directly.');
        })
        .catch(err => {
            console.error('Failed to copy shareable URL:', err);
            alert(`Copy failed. Shareable URL: ${shareUrl.toString()}`);
        });
}

// Escaping function to secure HTML string injections
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Load states toggling
function showLoading(show) {
    if (show) {
        loadingOverlay.style.display = 'flex';
    } else {
        loadingOverlay.style.display = 'none';
    }
}

function updateLoadingText(text) {
    loadingText.textContent = text;
}

// ================= AUTHENTICATION & LOGIN LOGIC =================

let currentAuthTab = 'login';

function showAuthModal(show) {
    if (show) {
        authModal.style.display = 'flex';
        setAuthTab('login');
        authAlert.classList.add('hidden');
    } else {
        authModal.style.display = 'none';
        authForm.reset();
    }
}

function setAuthTab(tab) {
    currentAuthTab = tab;
    authAlert.classList.add('hidden');
    if (tab === 'login') {
        authModalTitle.textContent = 'Access DevInsights Pro';
        authTabLogin.className = 'flex-1 py-3 text-center text-sm font-semibold border-b-2 border-indigo-500 text-white focus:outline-none';
        authTabRegister.className = 'flex-1 py-3 text-center text-sm font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 focus:outline-none';
        authNameField.classList.add('hidden');
        authSubmitBtn.textContent = 'Sign In';
    } else {
        authModalTitle.textContent = 'Create Pro Account';
        authTabRegister.className = 'flex-1 py-3 text-center text-sm font-semibold border-b-2 border-indigo-500 text-white focus:outline-none';
        authTabLogin.className = 'flex-1 py-3 text-center text-sm font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-200 focus:outline-none';
        authNameField.classList.remove('hidden');
        authSubmitBtn.textContent = 'Register Now';
    }
}

async function handleAuthSubmit(e) {
    e.preventDefault();
    authAlert.classList.add('hidden');

    const email = authEmailInput.value.trim();
    const password = authPasswordInput.value;
    const name = authNameInput.value.trim();

    try {
        if (currentAuthTab === 'register') {
            if (!name) {
                throw new Error('Please fill in your name.');
            }
            // Register flow
            await fetch(`${API_URL}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, name })
            }).then(async r => {
                if (!r.ok) {
                    const data = await r.json();
                    throw new Error(data.detail || 'Registration failed.');
                }
                return r.json();
            });

            // Auto-login after successful registration
            await performLogin(email, password);
        } else {
            // Login flow
            await performLogin(email, password);
        }
        showAuthModal(false);
    } catch (err) {
        authAlertText.textContent = err.message;
        authAlert.classList.remove('hidden');
    }
}

async function performLogin(username, password) {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    const data = await fetch(`${API_URL}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
    }).then(async r => {
        if (!r.ok) {
            const errData = await r.json();
            throw new Error(errData.detail || 'Authentication failed. Please verify credentials.');
        }
        return r.json();
    });

    authToken = data.access_token;
    localStorage.setItem('devinsights_token', authToken);
    await fetchUserProfile();
}

async function fetchUserProfile() {
    try {
        const response = await fetch(`${API_URL}/api/user/profile`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (!response.ok) {
            throw new Error('Session expired');
        }

        currentUser = await response.json();
        updateAuthUI(true);
    } catch (err) {
        console.error('Session restore failed:', err);
        handleLogout();
    }
}

function handleLogout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('devinsights_token');
    updateAuthUI(false);
    historySidebar.classList.add('translate-x-full');
}

function updateAuthUI(isLoggedIn) {
    if (isLoggedIn && currentUser) {
        authBtn.classList.add('hidden');
        loggedInUserControls.classList.remove('hidden');
        userNameDisplay.textContent = currentUser.name;
    } else {
        authBtn.classList.remove('hidden');
        loggedInUserControls.classList.add('hidden');
        userNameDisplay.textContent = '';
    }
}

// ================= HISTORY LOGIC =================

function toggleHistorySidebar() {
    const isOpen = !historySidebar.classList.contains('translate-x-full');
    if (isOpen) {
        historySidebar.classList.add('translate-x-full');
    } else {
        historySidebar.classList.remove('translate-x-full');
        fetchSearchHistory();
    }
}

async function saveSearchToHistory(github, linkedin) {
    try {
        await fetch(`${API_URL}/api/search/save`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                github_username: github,
                linkedin_username: linkedin || ""
            })
        });
    } catch (err) {
        console.error('Failed to log search to history:', err);
    }
}

async function fetchSearchHistory() {
    try {
        historyListContainer.innerHTML = '<p class="text-xs text-slate-500 text-center py-8"><i class="fas fa-spinner animate-spin"></i> Loading history...</p>';
        const response = await fetch(`${API_URL}/api/search/history`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        if (!response.ok) {
            throw new Error('Could not fetch history');
        }
        const list = await response.json();
        
        if (list.length === 0) {
            historyListContainer.innerHTML = '<p class="text-xs text-slate-500 text-center py-8">No search history found.</p>';
            return;
        }

        historyListContainer.innerHTML = list.map(item => {
            const formattedDate = new Date(item.date).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            return `
                <div class="p-3 bg-slate-950/40 hover:bg-slate-950 border border-slate-850 hover:border-slate-750 rounded-2xl cursor-pointer transition flex items-center justify-between"
                     onclick="loadHistoryItem('${escapeHtml(item.github)}', '${escapeHtml(item.linkedin)}')">
                    <div>
                        <div class="text-xs font-bold text-white flex items-center gap-1.5">
                            <i class="fab fa-github text-slate-400 text-[10px]"></i>
                            <span>${escapeHtml(item.github)}</span>
                        </div>
                        ${item.linkedin ? `
                            <div class="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                <i class="fab fa-linkedin text-blue-500 text-[10px]"></i>
                                <span>${escapeHtml(item.linkedin)}</span>
                            </div>
                        ` : ''}
                    </div>
                    <span class="text-[9px] text-slate-500 font-medium font-mono">${escapeHtml(formattedDate)}</span>
                </div>
            `;
        }).join('');

    } catch (err) {
        console.error(err);
        historyListContainer.innerHTML = '<p class="text-xs text-red-400 text-center py-8">Failed to load search history.</p>';
    }
}

function loadHistoryItem(github, linkedin) {
    githubInput.value = github;
    linkedinInput.value = linkedin;
    if (github && linkedin) {
        setMode('both');
    } else if (github) {
        setMode('github');
    } else {
        setMode('linkedin');
    }
    toggleHistorySidebar();
    analyzeProfile();
}