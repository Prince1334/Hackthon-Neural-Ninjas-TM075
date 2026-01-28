// DOM Elements
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearChat');
const loadingIndicator = document.getElementById('loadingIndicator');
const charCount = document.getElementById('charCount');

// State
let isProcessing = false;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    adjustTextareaHeight();
    initParticles();
});

// Initialize background particles
function initParticles() {
    const canvas = document.createElement('canvas');
    canvas.id = 'bg-canvas';
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.zIndex = '0';
    canvas.style.pointerEvents = 'none';

    document.getElementById('bg-particles').appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let particles = [];
    const particleCount = 40;
    const connectionDistance = 150;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    window.addEventListener('resize', resize);
    resize();

    class Particle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.vx = (Math.random() - 0.5) * 0.5;
            this.vy = (Math.random() - 0.5) * 0.5;
            this.size = Math.random() * 2 + 1;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
            if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'; /* Lighter particles for dark theme */
            ctx.fill();
        }
    }

    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = 0; i < particles.length; i++) {
            particles[i].update();
            particles[i].draw();

            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < connectionDistance) {
                    ctx.beginPath();
                    ctx.strokeStyle = `rgba(163, 177, 138, ${0.15 * (1 - distance / connectionDistance)})`;
                    ctx.lineWidth = 1;
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.stroke();
                }
            }
        }
        requestAnimationFrame(animate);
    }
    animate();
}

// Event Listeners
function setupEventListeners() {
    sendBtn.addEventListener('click', handleSendMessage);
    clearBtn.addEventListener('click', handleClearChat);

    messageInput.addEventListener('input', () => {
        adjustTextareaHeight();
        updateCharCount();
    });

    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    });
}

// Auto-resize textarea
function adjustTextareaHeight() {
    messageInput.style.height = 'auto';
    messageInput.style.height = messageInput.scrollHeight + 'px';
}

// Update character count
function updateCharCount() {
    const count = messageInput.value.length;
    charCount.textContent = count;

    if (count > 900) {
        charCount.style.color = '#ef4444';
    } else if (count > 700) {
        charCount.style.color = '#f59e0b';
    } else {
        charCount.style.color = 'var(--text-light)';
    }
}

// Send example query
function sendExample(text) {
    messageInput.value = text;
    adjustTextareaHeight();
    updateCharCount();
    handleSendMessage();
}

// Handle send message
async function handleSendMessage() {
    const message = messageInput.value.trim();

    if (!message || isProcessing) return;

    // Hide welcome message if exists
    const welcomeMessage = document.querySelector('.welcome-message');
    if (welcomeMessage) {
        welcomeMessage.style.animation = 'fadeOut 0.3s ease-out';
        setTimeout(() => welcomeMessage.remove(), 300);
    }

    // Add user message
    addMessage(message, 'user');

    // Clear input
    messageInput.value = '';
    adjustTextareaHeight();
    updateCharCount();

    // Show loading
    isProcessing = true;
    sendBtn.disabled = true;
    loadingIndicator.classList.add('active');

    try {
        // Send to backend
        const response = await fetch('http://localhost:5000/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.success) {
            // Add bot response with classification
            addBotMessage(data.response, data.classified);
        } else {
            throw new Error(data.error || 'Unknown error occurred');
        }

    } catch (error) {
        console.error('Error:', error);
        addMessage(
            `❌ Sorry, I encountered an error: ${error.message}. Please make sure the server is running.`,
            'bot'
        );
    } finally {
        isProcessing = false;
        sendBtn.disabled = false;
        loadingIndicator.classList.remove('active');
    }
}

// Add user message
function addMessage(text, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.textContent = text;

    contentDiv.appendChild(textDiv);
    messageDiv.appendChild(contentDiv);
    chatMessages.appendChild(messageDiv);

    scrollToBottom();
}

// Add bot message with classification
function addBotMessage(text, classified) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message bot';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    // If we have valid classification data, we ONLY show that and skip the raw text
    const hasClassification = classified && classified.classified && Object.keys(classified.classified).length > 0;

    if (!hasClassification) {
        const textDiv = document.createElement('div');
        textDiv.className = 'message-text';
        textDiv.textContent = text;
        contentDiv.appendChild(textDiv);
    }

    // Add classification if available
    if (hasClassification) {
        const classificationDiv = createClassificationDisplay(classified.classified);
        contentDiv.appendChild(classificationDiv);
    }

    messageDiv.appendChild(contentDiv);
    chatMessages.appendChild(messageDiv);

    scrollToBottom();
}

// Create classification display
function createClassificationDisplay(classified) {
    const container = document.createElement('div');
    container.className = 'json-classification';

    const title = document.createElement('div');
    title.className = 'classification-title';
    title.innerHTML = `
       <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
        </svg>
        Information
    `;
    container.appendChild(title);

    // Category order for better display (Ayurvedic-specific categories first)
    const categoryOrder = ['disease_info', 'symptoms', 'precautions', 'medicines', 'diet', 'causes', 'treatment', 'prevention', 'other'];

    categoryOrder.forEach(categoryKey => {
        if (classified[categoryKey]) {
            const categoryDiv = createCategoryDisplay(categoryKey, classified[categoryKey]);
            container.appendChild(categoryDiv);
        }
    });

    return container;
}

// Create category display
function createCategoryDisplay(categoryKey, categoryData) {
    const categoryDiv = document.createElement('div');
    categoryDiv.className = 'classification-category';

    const header = document.createElement('div');
    header.className = `category-header ${categoryKey.replace('_', '-')}`;
    header.textContent = formatCategoryName(categoryKey);
    categoryDiv.appendChild(header);

    // Add key-value pairs
    Object.entries(categoryData).forEach(([key, value]) => {
        const pairDiv = document.createElement('div');
        pairDiv.className = 'key-value-pair';

        const keyDiv = document.createElement('div');
        keyDiv.className = 'json-key';
        keyDiv.textContent = formatKey(key);

        const valueDiv = document.createElement('div');
        valueDiv.className = 'json-value';
        valueDiv.textContent = formatValue(value);

        pairDiv.appendChild(keyDiv);
        pairDiv.appendChild(valueDiv);
        categoryDiv.appendChild(pairDiv);
    });

    return categoryDiv;
}

// Format category name
function formatCategoryName(key) {
    const names = {
        'disease_info': '🏥 Disease Information',
        'symptoms': '🩺 Symptoms',
        'treatment': '💊 Treatment',
        'causes': '🔬 Causes',
        'prevention': '🛡️ Prevention',
        'precautions': '⚠️ Patient Precautions',
        'medicines': '🌿 Ayurvedic Medicine',
        'diet': '🍽️ Food Recommendations',
        'other': '📋 Additional Information'
    };
    return names[key] || key.replace('_', ' ').toUpperCase();
}

// Format key for display
function formatKey(key) {
    return key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, char => char.toUpperCase());
}

// Format value for display
function formatValue(value) {
    if (typeof value === 'object') {
        return JSON.stringify(value, null, 2);
    }
    return String(value);
}

// Clear chat
function handleClearChat() {
    if (confirm('Are you sure you want to clear the conversation?')) {
        chatMessages.innerHTML = `
            <div class="welcome-message">
                <div class="welcome-icon">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
                    </svg>
                </div>
                <h2>Welcome to Medical AI Assistant</h2>
                <p>Ask me anything about diseases, symptoms, treatments, and more. I'll provide detailed information in an organized format.</p>
                <div class="example-queries">
                    <p class="example-title">Try asking:</p>
                    <button class="example-btn" onclick="sendExample('Tell me about Influenza')">
                        Tell me about Influenza
                    </button>
                    <button class="example-btn" onclick="sendExample('What are the symptoms of diabetes?')">
                        What are the symptoms of diabetes?
                    </button>
                    <button class="example-btn" onclick="sendExample('How to prevent common cold?')">
                        How to prevent common cold?
                    </button>
                </div>
            </div>
        `;
    }
}

// Scroll to bottom
function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Add fadeOut animation
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeOut {
        from {
            opacity: 1;
            transform: translateY(0);
        }
        to {
            opacity: 0;
            transform: translateY(-20px);
        }
    }
`;
document.head.appendChild(style);
