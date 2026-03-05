/**
 * Groq AI Integration Service
 * 
 * This module provides AI-powered natural language processing capabilities
 * using the Groq API. It handles task extraction from natural language,
 * message formatting for different platforms, and intelligent content generation.
 * 
 * Features:
 * - Natural language task extraction
 * - Platform-specific message formatting (Slack, Teams)
 * - AI-powered content generation
 * - Structured prompt engineering
 * - Error handling and fallbacks
 * 
 * AI Model: Uses Llama 3.1 8B Instant model for fast responses
 */

/**
 * Generates a professional Slack message for task assignments using AI
 * 
 * This function uses Groq's AI to create well-formatted, professional
 * Slack messages that include all relevant task information while respecting
 * Slack's formatting conventions and character limits.
 * 
 * @param {Object} taskData - Task information object
 * @param {string} taskData.taskId - Unique task identifier
 * @param {string} taskData.title - Task title
 * @param {string} [taskData.description] - Task description
 * @param {string} taskData.status - Current task status
 * @param {string} taskData.priority - Task priority level
 * @param {string} [taskData.dueDate] - Task due date
 * @param {string} taskData.assignedByName - Name of person who assigned the task
 * @param {string} taskData.assigneeName - Name of task assignee
 * @returns {Promise<string>} Formatted Slack message
 */
export async function generateSlackMessage(taskData) {
  try {
    // Create comprehensive prompt for AI to generate professional Slack message
    // The prompt includes specific formatting requirements and examples
    const prompt = `You are a helpful assistant that creates professional, friendly Slack messages for task assignments.

Generate a concise, professional Slack message for the following task:

Task Details:
- Task ID: #${taskData.taskId}
- Title: ${taskData.title}
- Description: ${taskData.description || "No description"}
- Status: ${taskData.status}
- Priority: ${taskData.priority}
- Due Date: ${taskData.dueDate || "No due date"}
- Assigned by: ${taskData.assignedByName}
- Assignee: ${taskData.assigneeName}

Requirements:
- Keep it under 300 characters if possible
- Make it professional but friendly
- Include most important information (Task ID, Title, Priority)
- Format for Slack (using *single asterisks* for bold text, not **double**)
- Use *text* for bold, not **text**

Professional message format:
- Start with "Hi, ${taskData.assigneeName}"
- Include Task ID with # symbol
- Include Priority level
- Include Task title
- Include Description (brief)
- Include Due date if available

Examples of correct Slack formatting:
- Hi, ${taskData.assigneeName} *Task #1234* (High Priority): Fix button - Please review login issue due by Jan 15
- Hi, ${taskData.assigneeName} *Task #5678* (Medium Priority): Update documentation - Add API docs for new endpoints due by Jan 20
- Hi, ${taskData.assigneeName} *Task #9012* (Critical Priority): Database fix - Resolve connection issue immediately due today

Generate only the Slack message, no additional text:`;

    // Make API request to Groq for AI-powered message generation
    // Using Llama 3.1 8B Instant model for fast responses
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.5,
        max_tokens: 150,
      }),
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.statusText}`);
    }

    const data = await response.json();
    let aiMessage = data.choices[0]?.message?.content?.trim();
    
    // Post-process to fix markdown formatting for Slack
    if (aiMessage) {
      // Replace **double asterisks** with *single asterisks* for Slack
      aiMessage = aiMessage.replace(/\*\*(.*?)\*\*/g, '*$1*');
      
      // Remove any extra newlines and clean up
      aiMessage = aiMessage.replace(/\n+/g, ' ').trim();
    }
    
    return aiMessage || `🆕 Task #${taskData.taskId}: ${taskData.title} (${taskData.priority} Priority)`;

  } catch (error) {
    console.error('Error generating AI message:', error);
    // Fallback to template if AI fails
    return `🆕 Task #${taskData.taskId}: ${taskData.title} (${taskData.priority} Priority)`;
  }
}

export async function extractTaskFromText(text) {
    try {
        // First check if this is actually a task creation request
        const intentPrompt = `
Analyze this user message and determine if they want to create a WORK-RELATED task.

User message: "${text}"

Task definition:
A work-related task is an action or responsibility related to software, business, office work, projects, documentation, meetings, reports, or professional activities.

Rules:
- Questions or general information requests → NOT a task
- Personal life activities → NOT a task
- If ANY part contains a work action → IS a task
- If the user asks someone to perform work → IS a task
-If the message is a HOW/WHAT/WHY question → NOT a task (even if it contains work keywords)

Work action indicators:
create, fix, update, build, implement, add, remove, prepare, schedule, review, design, deploy, test

Work context:
code, app, website, database, report, meeting, presentation, documentation, bug, feature, dashboard, analysis, task, project

Personal indicators:
cook, buy groceries, call mom, walk dog, personal errands, home chores

Return ONLY valid JSON:
{
  "isTask": true or false,
  "reason": "short explanation"
}
`;

        const intentResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant',
                messages: [
                    {
                        role: "system",
                        content: "You are a task detection AI. Always respond with valid JSON only."
                    },
                    {
                        role: "user", 
                        content: intentPrompt
                    }
                ],
                temperature: 0.1,
                max_tokens: 100
            })
        });

        const intentData = await intentResponse.json();
        const intentResult = JSON.parse(intentData.choices[0]?.message?.content?.trim());
        
        console.log("🤖 Task Intent Detection:", intentResult);
        
        // If not a task, return null
        if (!intentResult.isTask) {
            console.log("❌ Not a task creation request:", intentResult.reason);
            return null;
        }

        // Proceed with task extraction if it is a task
        const prompt = `
You are an enterprise task management AI assistant.
Analyze the following natural language message and extract structured task information.

User message: "${text}"

Your task is to separate the different components of the task request:

1. **Title**: The main task title - usually the primary action or subject (keep it concise, under 100 characters)
2. **Description**: Task details, requirements, specifications, or context about WHAT needs to be done
3. **Priority**: Look for keywords like "critical", "high", "medium", "low", "urgent"
4. **Due Date**: Any mentioned dates or timeframes (convert to YYYY-MM-DD format)
5. **From Date**: Start dates (convert to YYYY-MM-DD format)
6. **Assignee**: Person mentioned to be assigned the task

Extraction Rules:
- Title should be just the main action/subject, NOT the entire message
- Description should contain task details and requirements, NOT assignment instructions
- Extract "assign to [person]" as the assignee field, NOT description
- Look for explicit priority keywords
- Parse relative dates like "tomorrow", "today", "next week" to actual dates
- Current date is ${new Date().toISOString().split('T')[0]}

Examples:
Input: "Update dashboard with new charts and assign to Khushboo, high priority"
Output: {
  "title": "Update dashboard with new charts",
  "description": "",
  "priority": "High",
  "assignee": "Khushboo"
}

Input: "Fix login bug by tomorrow, critical priority, assign to John. The bug occurs when users enter wrong password"
Output: {
  "title": "Fix login bug",
  "description": "The bug occurs when users enter wrong password",
  "priority": "Critical",
  "dueDate": "${new Date(Date.now() + 86400000).toISOString().split('T')[0]}",
  "assignee": "John"
}

Input: "Create new user registration page with form validation and email confirmation"
Output: {
  "title": "Create new user registration page",
  "description": "with form validation and email confirmation",
  "priority": "Medium"
}

Return ONLY valid JSON format:
{
    "title": "Main task title (concise)",
    "description": "Task details and requirements",
    "priority": "Medium",
    "dueDate": "YYYY-MM-DD or null",
    "fromDate": "YYYY-MM-DD or null", 
    "assignee": "person name or null"
}`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant',
                messages: [
                    {
                        role: "system",
                        content: "You are a task extraction AI. Always respond with valid JSON only. Extract structured task data from natural language."
                    },
                    {
                        role: "user", 
                        content: prompt
                    }
                ],
                temperature: 0.1,
                max_tokens: 300
            })
        });

        if (!response.ok) {
            throw new Error(`Groq API error: ${response.statusText}`);
        }

        const data = await response.json();
        const aiMessage = data.choices[0]?.message?.content?.trim();
        
        console.log("🤖 Groq Task Extraction:", aiMessage);
        
        // Parse JSON response
        const result = JSON.parse(aiMessage);
        
        // Validate and clean the result
        const cleanedResult = {
            title: result.title && result.title.trim() ? result.title.trim() : "Untitled Task",
            description: result.description ? result.description.trim() : "",
            priority: ["Critical", "High", "Medium", "Low"].includes(result.priority) ? result.priority : "Medium",
            dueDate: result.dueDate && result.dueDate.match(/^\d{4}-\d{2}-\d{2}$/) ? result.dueDate : null,
            fromDate: result.fromDate && result.fromDate.match(/^\d{4}-\d{2}-\d{2}$/) ? result.fromDate : null,
            assignee: result.assignee && result.assignee.trim() ? result.assignee.trim() : null
        };
        
        // Ensure title is not too long
        if (cleanedResult.title.length > 100) {
            cleanedResult.title = cleanedResult.title.substring(0, 100) + '...';
        }
        
        console.log("🧹 Cleaned task data:", cleanedResult);
        return cleanedResult;

    } catch (error) {
        console.error("❌ Groq task extraction failed:", error);
        // If extraction fails, don't create a task from non-task text
        console.log("❌ Not a valid task creation request");
        return null;
    }
}

export async function generateIntentWithGroq(text, userContext = {}) {
    try {
        const prompt = `
Analyze this user message and determine their intent for a task management system.

User message: "${text}"

Possible intents:
- list_tasks: User wants to see their tasks (general task listing)
- overdue_tasks: User wants to see overdue/past due tasks
- priority_tasks: User wants to see tasks by priority (high priority, urgent, critical)
- task_status: User wants to check status of a specific task
- help: User needs help or information

Extract entities:
- taskId: Task number/ID (extract numbers after # or in text)
- status: Task status filter (overdue, done, completed, in progress, backlog, todo)
- priority: Priority filter (high, critical, urgent, medium, low)

Rules:
- If message contains "overdue", "late", "past due" -> use "overdue_tasks" intent
- If message contains "priority", "high priority", "urgent", "critical" -> use "priority_tasks" intent  
- If message is just asking for tasks without specific filters -> use "list_tasks" intent

Return ONLY JSON format:
{
    "intent": "intent_name",
    "confidence": 0.9,
    "entities": {
        "taskId": "123",
        "status": "overdue",
        "priority": "high"
    }
}`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant',
                messages: [
                    {
                        role: "system",
                        content: "You are an intent detection AI for a task management system. Always respond with valid JSON only."
                    },
                    {
                        role: "user", 
                        content: prompt
                    }
                ],
                temperature: 0.1,
                max_tokens: 150
            })
        });

        if (!response.ok) {
            throw new Error(`Groq API error: ${response.statusText}`);
        }

        const data = await response.json();
        const aiMessage = data.choices[0]?.message?.content?.trim();
        
        console.log("🤖 Groq Intent Detection:", aiMessage);
        
        // Parse JSON response
        const result = JSON.parse(aiMessage);
        return result;

    } catch (error) {
        console.error("❌ Groq intent detection failed:", error);
        // Fallback response
        return {
            intent: 'help',
            confidence: 0.3,
            entities: {}
        };
    }
}
